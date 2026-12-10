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
    return { slug: f.replace(/^\d+-|\.md$/g, ''), date: '2026-12-11', ...meta, ...markdown(raw.slice(cut)) };
  });
}

module.exports = function buildGuide(SITE_URL) {
  const posts = load();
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
    desc: '만세력 읽는 법, 일간, 오행, 십성, 용신, 대운, 궁합, 신살까지 사주 명리의 기초를 예시와 조견표로 설명하는 글 모음입니다.',
    url: `${SITE_URL}/guide/`, type: 'website',
    body: `<section class="guide-head"><h1>사주 공부</h1>
<p class="lede">사주 풀이에 나오는 용어와 원리를 예시와 조견표로 설명합니다. 처음이라면 위에서부터 차례로 읽으시면 됩니다.</p></section>
${cards(posts)}`,
  }), 'utf8');

  return posts;
};

if (require.main === module) console.log(module.exports('https://bokdoryeong.com').map((p) => p.slug).join('\n'));
