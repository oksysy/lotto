// 사주 공부 글 만들기 (build.js 가 불러서 실행해요)
// guide-src 폴더의 .md 글을 읽어서 guide 폴더에 페이지를 만들어요.
const fs = require('fs');
const path = require('path');
const E = require('./saju/engine.js');

const SRC = path.join(__dirname, 'guide-src');
const OUT = path.join(__dirname, 'guide');
const AUTHOR = '복도령의 사주카페';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');

function table(rows) {
  const cells = rows.map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const tr = (c, tag) => `<tr>${c.map((x) => `<${tag}>${inline(x)}</${tag}>`).join('')}</tr>`;
  const bad = cells.find((c) => c.length !== cells[0].length);
  if (bad) throw new Error(`표의 칸 수가 달라요: ${bad.join(' | ')}`);
  return `<div class="table-wrap" tabindex="0"><table><thead>${tr(cells[0], 'th')}</thead><tbody>${cells.slice(1).map((c) => tr(c, 'td')).join('\n')}</tbody></table></div>`;
}

// 계산해서 채우는 표
const AUTO = {
  tengods: () => [
    `| 일간 | ${E.STEMS.join(' | ')} |`,
    ...E.STEMS.map((s, a) => `| **${s}** | ${E.STEMS.map((_, b) => E.tenGod(a, b)).join(' | ')} |`),
  ],
  ipchun: () => {
    const rows = ['| 연도 | 간지와 띠 | 입춘 시각 | 설날 |'];
    for (let y = 2020; y <= 2035; y++) {
      const g = E.ganzhi((y - 4) % 60);
      const t = new Date(Math.round((E.termInYear(315, y) - 2440587.5) * 1440 + 540) * 60000);
      const hm = t.toISOString().slice(11, 16);
      const s = E.lunarToSolar(y, 1, 1);
      rows.push(`| ${y}년 | ${E.pillarName(g)} (${E.ANIMALS[g.branch]}) | ${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${hm} | ${s.month}월 ${s.day}일 |`);
    }
    return rows;
  },
};

// 한국 시각으로 바꾼 Date (getUTC... 로 읽어요)
const kst = (jd) => new Date(Math.round((jd - 2440587.5) * 1440 + 540) * 60000);
const when = (t) => `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${t.toISOString().slice(11, 16)}`;
const WEEK = '일월화수목금토';
const dayPillar = (y, m, d) => E.ganzhi((E.jdnOf(y, m, d) + 49) % 60);
const NAPEUM = '해중금 노중화 대림목 노방토 검봉금 산두화 간하수 성두토 백랍금 양류목 천중수 옥상토 벽력화 송백목 장류수 사중금 산하화 평지목 벽상토 금박금 복등화 천하수 대역토 차천금 상자목 대계수 사중토 천상화 석류목 대해수'.split(' ');
const row = (...c) => '| ' + c.join(' | ') + ' |';

Object.assign(AUTO, {
  saewoon2027: () => [row('일간', '천간 정(丁)', '지지 미(未)', '십이운성'),
    ...E.STEMS.map((n, s) => row('**' + n + '**', E.tenGod(s, 3), E.tenGod(s, 5), E.stage(s, 7)))],
  months2027: () => {
    const rows = [row('월', '간지', '시작하는 시각'), row('1월 무렵', '신축 (병오년)', '2027년 ' + when(kst(E.termInYear(285, 2027))) + ' (소한)')];
    for (let i = 0; i < 12; i++) {
      const lon = (315 + 30 * i) % 360;
      const y = i === 11 ? 2028 : 2027;
      rows.push(row((i === 11 ? 1 : i + 2) + '월 무렵', '**' + E.STEMS[(8 + i) % 10] + E.BRANCHES[(2 + i) % 12] + '**', y + '년 ' + when(kst(E.termInYear(lon, y))) + ' (' + E.SOLAR_TERMS[lon / 15] + ')'));
    }
    return rows;
  },
  terms2027: () => {
    const c = [];
    for (let i = 0; i < 24; i++) {
      const lon = (285 + 15 * i) % 360;
      const n = E.SOLAR_TERMS[lon / 15];
      c.push([i % 2 ? n : '**' + n + '**', when(kst(E.termInYear(lon, 2027)))]);
    }
    const rows = [row('절기', '시각', '절기', '시각')];
    for (let i = 0; i < 24; i += 2) rows.push(row(...c[i], ...c[i + 1]));
    return rows;
  },
  gapja: () => {
    const rows = [row('순서', '간지', '납음오행')];
    const name = (i) => E.pillarName(E.ganzhi(i)) + '(' + E.pillarHanja(E.ganzhi(i)) + ')';
    for (let i = 0; i < 60; i += 2) rows.push(row((i + 1) + ', ' + (i + 2), name(i) + ', ' + name(i + 1), NAPEUM[i / 2]));
    return rows;
  },
  jijanggan: () => [row('지지', '여기', '중기', '정기'), ...E.BRANCHES.map((n, b) => {
    const h = E.HIDDEN[b].map((x) => E.STEMS[x] + '(' + E.ELEMENTS[E.STEM_EL[x]] + ')');
    return row('**' + n + '(' + E.BRANCHES_H[b] + ')**', h[0], h.length === 3 ? h[1] : '-', h[h.length - 1]);
  })],
  stages: () => [row('일간', ...E.BRANCHES), ...E.STEMS.map((n, s) => row('**' + n + '**', ...E.BRANCHES.map((_, b) => E.stage(s, b))))],
  sonless: () => {
    const rows = [row('월', '손 없는 날')];
    for (let m = 1; m <= 12; m++) {
      const out = [];
      for (let d = 1; d <= new Date(Date.UTC(2027, m, 0)).getUTCDate(); d++) {
        if (![9, 0].includes(E.solarToLunar(2027, m, d).day % 10)) continue;
        const w = new Date(Date.UTC(2027, m - 1, d)).getUTCDay();
        const t = d + '일(' + WEEK[w] + ')';
        out.push(w % 6 ? t : '**' + t + '**');
      }
      rows.push(row(m + '월', out.join(', ')));
    }
    return rows;
  },
  may2027: () => {
    const CHUNG = { 0: '신랑의 띠와 충', 10: '신랑의 일지와 충', 2: '신부의 띠와 충', 1: '신부의 일지와 충' };
    const rows = [row('날짜', '일진', '판단')];
    for (let d = 1; d <= 31; d++) {
      const w = new Date(Date.UTC(2027, 4, d)).getUTCDay();
      if (w % 6) continue;
      const p = dayPillar(2027, 5, d);
      rows.push(row('5월 ' + d + '일 (' + WEEK[w] + ')', E.pillarName(p), CHUNG[p.branch] ? '제외: ' + CHUNG[p.branch] : '**가능**'));
    }
    return rows;
  },
  leap: () => {
    const c = [];
    for (let y = 2001; y <= 2050; y++) { const m = E.leapMonthOf(y); if (m) c.push([y + '년', '윤' + m + '월']); }
    while (c.length % 3) c.push(['-', '-']);
    const rows = [row('연도', '윤달', '연도', '윤달', '연도', '윤달')];
    for (let i = 0; i < c.length; i += 3) rows.push(row(...c[i], ...c[i + 1], ...c[i + 2]));
    return rows;
  },
  twelvesinsal: () => {
    const NAMES = ['겁살', '재살', '천살', '지살', '연살(도화)', '월살', '망신살', '장성살', '반안살', '역마살', '육해살', '화개살'];
    const GROUPS = [[8, 0, 4], [5, 9, 1], [2, 6, 10], [11, 3, 7]];
    const head = GROUPS.map((g) => g.map((b) => E.BRANCHES[b]).join('') + ' (' + g.map((b) => E.ANIMALS[b]).join(', ') + ')');
    return [row('신살', ...head), ...NAMES.map((n, k) => row('**' + n + '**',
      ...GROUPS.map((_, g) => E.BRANCHES[(((8 - 3 * g) - 3 + k) % 12 + 12) % 12])))];
  },
  zodiacmatch: () => {
    const rows = [row('띠', '삼합', '육합', '충', '원진', '형')];
    const name = (b) => E.ANIMALS[b] + '(' + E.BRANCHES[b] + ')';
    for (let a = 0; a < 12; a++) {
      const pick = (t) => {
        const list = [];
        for (let b = 0; b < 12; b++) if (b !== a && E.branchRelations(a, b).includes(t)) list.push(name(b));
        if (t === '형' && E.branchRelations(a, a).includes('형')) list.push('같은 띠(자형)');
        return list.join(', ') || '-';
      };
      rows.push(row('**' + E.ANIMALS[a] + '띠(' + E.BRANCHES[a] + ')**', pick('삼합'), pick('육합'), pick('충'), pick('원진'), pick('형')));
    }
    return rows;
  },
  lunarbirthday: () => {
    const rows = [row('연도', '음력 4월 21일의 양력 날짜')];
    for (let y = 2026; y <= 2032; y++) { const x = E.lunarToSolar(y, 4, 21); rows.push(row(y + '년', x.month + '월 ' + x.day + '일')); }
    return rows;
  },
});

function markdown(text) {
  const out = [];
  const toc = [];
  const lines = text.replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    const take = (re) => { const a = []; while (i < lines.length && re.test(lines[i])) a.push(lines[i++]); return a; };
    if (!l.trim()) i++;
    else if (l.startsWith('### ')) { out.push(`<h3>${inline(l.slice(4))}</h3>`); i++; }
    else if (l.startsWith('## ')) { toc.push(l.slice(3)); out.push(`<h2 id="s${toc.length}">${inline(l.slice(3))}</h2>`); i++; }
    else if (/^\{\{\w+\}\}$/.test(l)) { out.push(table(AUTO[l.slice(2, -2)]())); i++; }
    else if (l.startsWith('|')) out.push(table(take(/^\|/)));
    else if (l.startsWith('- ')) out.push(`<ul>${take(/^- /).map((x) => `<li>${inline(x.slice(2))}</li>`).join('')}</ul>`);
    else if (/^\d+\. /.test(l)) out.push(`<ol>${take(/^\d+\. /).map((x) => `<li>${inline(x.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`);
    else if (l.startsWith('> ')) out.push(`<p class="tip">${take(/^> /).map((x) => inline(x.slice(2))).join(' ')}</p>`);
    else { out.push(`<p>${inline(l)}</p>`); i++; }
  }
  return { html: out.join('\n'), toc };
}

function load() {
  return fs.readdirSync(SRC).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const raw = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\r/g, '');
    const cut = raw.indexOf('\n\n');
    const meta = Object.fromEntries(raw.slice(0, cut).split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
    return { slug: f.replace(/^\d+-|\.md$/g, ''), date: '2026-12-11', cat: '사주 기초', ...meta, ...markdown(raw.slice(cut)) };
  });
}

module.exports = function buildGuide(SITE_URL) {
  const posts = load();
  const CATS = ['2027년 운세', '사주 기초', '사주 풀이', '생활 속 사주'];
  for (const p of posts) if (!CATS.includes(p.cat)) throw new Error(`${p.slug}: 분류 ${p.cat} 이 없어요.`);
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const korDate = (s) => { const [y, m, d] = s.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

  const page = ({ title, desc, url, type, extra = '', body }) => `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | 복도령의 사주카페</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="theme-color" content="#1C2142">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Song+Myung&family=IBM+Plex+Sans+KR:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/saju/saju.css">
<link rel="stylesheet" href="/assets/guide.css">
${extra}<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3987267142406158" crossorigin="anonymous"></script>
</head>
<body>
<header class="site-top">
  <a class="brand" href="/"><span class="brand-seal" aria-hidden="true">福</span><span class="brand-name">복도령의 사주카페</span></a>
  <nav class="site-nav" aria-label="메뉴">
    <a href="/">사주 풀이</a>
    <a href="/saju/gunghap">궁합</a>
    <a href="/saju/today">오늘의 운세</a>
    <a href="/guide/" aria-current="page">사주 공부</a>
    <a href="/lotto/">로또 점지</a>
  </nav>
</header>
<main class="wrap">
${body}
</main>
<footer>
  <nav class="foot-links" aria-label="사이트 정보">
    <a href="/about">사이트 소개</a>
    <a href="/privacy">개인정보처리방침</a>
    <a href="/contact">문의</a>
  </nav>
  <p>사주풀이는 재미와 참고를 위한 것이며, 미래를 보장하지 않아요.</p>
</footer>
</body>
</html>
`;

  const cards = (list) => `<ul class="topics">${list.map((p) => `<li><a href="/guide/${p.slug}"><b>${esc(p.title)}</b><span>${esc(p.short)}</span></a></li>`).join('\n')}</ul>`;

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  for (const p of posts) {
    const url = `${SITE_URL}/guide/${p.slug}`;
    const related = p.related.split(',').map((s) => {
      const r = bySlug.get(s.trim());
      if (!r) throw new Error(`${p.slug}: 관련 글 ${s} 이 없어요.`);
      return r;
    });
    const ld = {
      '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.desc, inLanguage: 'ko',
      datePublished: p.date, dateModified: p.updated || p.date, mainEntityOfPage: url,
      author: { '@type': 'Organization', name: AUTHOR, url: `${SITE_URL}/about` },
      publisher: { '@type': 'Organization', name: AUTHOR, url: SITE_URL },
    };
    fs.writeFileSync(path.join(OUT, `${p.slug}.html`), page({
      title: p.title, desc: p.desc, url, type: 'article',
      extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n`,
      body: `<nav class="crumb" aria-label="현재 위치"><a href="/guide/">사주 공부</a></nav>
<article class="card article">
<h1>${esc(p.title)}</h1>
<p class="byline"><a href="/about">${AUTHOR}</a> · <time datetime="${p.date}">${korDate(p.date)}</time></p>
<nav class="toc" aria-label="목차"><b>목차</b><ol>${p.toc.map((t, i) => `<li><a href="#s${i + 1}">${inline(t)}</a></li>`).join('')}</ol></nav>
${p.html}
<p class="note end">사주 명리는 과학적으로 검증된 이론이 아니며, 학파에 따라 해석이 다를 수 있습니다. 이 글은 전통 이론을 설명하는 참고 자료입니다. 내용의 오류는 <a href="/contact">문의</a>로 알려 주시기 바랍니다.</p>
</article>
<div class="actions"><a class="btn primary" href="/">내 사주 풀어 보기</a></div>
<h2 class="section-title">함께 읽으면 좋은 글</h2>
${cards(related)}`,
    }), 'utf8');
  }

  fs.writeFileSync(path.join(OUT, 'index.html'), page({
    title: '사주 공부: 사주 명리 기초부터 풀이까지',
    desc: '만세력 읽는 법, 일간, 오행, 십성, 격국, 용신, 대운, 60일주, 궁합, 신살, 2027년 삼재까지 사주 명리의 기초와 풀이를 예시와 조견표로 설명하는 글 60편입니다.',
    url: `${SITE_URL}/guide/`, type: 'website',
    body: `<section class="guide-head"><h1>사주 공부</h1>
<p class="lede">사주 풀이에 나오는 용어와 원리를 예시와 조견표로 설명합니다. 처음이라면 '사주 기초'부터 차례로 읽으시면 됩니다.</p></section>
${CATS.map((c) => `<h2 class="section-title">${c}</h2>\n${cards(posts.filter((p) => p.cat === c))}`).join('\n')}`,
  }), 'utf8');

  return posts;
};

if (require.main === module) console.log(module.exports('https://bokdoryeong.com').map((p) => p.slug).join('\n'));
