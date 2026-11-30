// 회차별 당첨번호 페이지 만들기
// 실행: node build.js
// lotto-data.js 를 읽어서 round 폴더(회차별 페이지, 전체 목록)와 sitemap.xml, robots.txt 를 만들어요.

const fs = require('fs');
const path = require('path');

// 도메인을 사면 이 주소만 바꾸면 돼요.
const SITE_URL = 'https://lotto-3uf.pages.dev';

const ROOT = __dirname;
const OUT = path.join(ROOT, 'round');

global.window = {};
require(path.join(ROOT, 'lotto-data.js'));
const draws = window.LOTTO_DATA.draws;
const latest = draws[draws.length - 1];

/* ---------- 도우미 ---------- */
const ymd = (s) => ({ y: s.slice(0, 4), m: Number(s.slice(4, 6)), d: Number(s.slice(6, 8)) });
const korDate = (s) => { const t = ymd(s); return `${t.y}년 ${t.m}월 ${t.d}일`; };
const isoDate = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
const comma = (n) => n.toLocaleString('ko-KR');

// 1759099758 -> "17억 5,910만 원"
function korMoney(n) {
  const eok = Math.floor(n / 1e8);
  const man = Math.round((n % 1e8) / 1e4);
  if (eok && man) return `${eok}억 ${comma(man)}만 원`;
  if (eok) return `${eok}억 원`;
  return `${comma(man)}만 원`;
}

const ball = (n) => `<span class="ball c${Math.ceil(n / 10)}"><span>${n}</span></span>`;
const nums = (d) => d.slice(2, 8);
const prize = (d, rank) => ({ count: d[7 + rank * 2], amount: d[8 + rank * 2] });

const RANKS = [
  [1, '6개 일치'],
  [2, '5개 + 보너스 일치'],
  [3, '5개 일치'],
  [4, '4개 일치'],
  [5, '3개 일치'],
];

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Song+Myung&family=IBM+Plex+Sans+KR:wght@400;600&display=swap" rel="stylesheet">`;
const SITE_NAME = '복도령의 사주카페';

function head({ title, description, url }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta name="theme-color" content="#1C2142">
${FONTS}
<link rel="stylesheet" href="../assets/round.css">
</head>
<body>
<header class="top">
  <a class="home" href="../index.html"><span class="seal" aria-hidden="true">福</span>${SITE_NAME}</a>
  <nav><a href="../index.html">로또 점지</a><a href="index.html">회차별 당첨번호</a></nav>
</header>`;
}

const FOOT = `<footer>
  <p>당첨번호와 당첨금 정보는 동행복권 발표 자료를 바탕으로 해요. 정확한 내용은 동행복권 공식 사이트에서 확인하세요.</p>
  <p>로또는 만 19세 이상만 구매할 수 있어요.</p>
</footer>
</body>
</html>
`;

/* ---------- 회차별 페이지 ---------- */
function roundPage(d, cumulative) {
  const [round, date] = d;
  const n = nums(d);
  const bonus = d[8];
  const first = prize(d, 1);
  const firstText = first.count
    ? `1등 당첨자는 ${first.count}명, 1인당 당첨금은 ${korMoney(first.amount)}이에요.`
    : '1등 당첨자는 없었어요.';

  const sum = n.reduce((a, b) => a + b, 0);
  const odd = n.filter((x) => x % 2).length;
  const low = n.filter((x) => x <= 22).length;
  const pairs = [];
  for (let i = 1; i < 6; i++) if (n[i] - n[i - 1] === 1) pairs.push(`${n[i - 1]}, ${n[i]}`);

  const prev = round > 1 ? `<a href="${round - 1}.html">이전 회차 (${round - 1}회)</a>` : '<span></span>';
  const next = round < latest[0] ? `<a href="${round + 1}.html">다음 회차 (${round + 1}회)</a>` : '<span></span>';

  const rows = RANKS.map(([rank, rule]) => {
    const p = prize(d, rank);
    const amount = p.count
      ? `${comma(p.amount)}원${rank <= 2 ? `<small>약 ${korMoney(p.amount)}</small>` : ''}`
      : '당첨자 없음';
    return `<tr><td>${rank}등<small>${rule}</small></td><td class="num">${comma(p.count)}명</td><td class="num">${amount}</td></tr>`;
  }).join('\n          ');

  return `${head({
    title: `로또 ${round}회 당첨번호 (${korDate(date)}) | ${SITE_NAME}`,
    description: `로또 6/45 ${round}회(${korDate(date)} 추첨) 당첨번호는 ${n.join(', ')}, 보너스 번호는 ${bonus}이에요. ${firstText}`,
    url: `${SITE_URL}/round/${round}`,
  })}
<main class="wrap">
  <h1>로또 ${round}회 당첨번호</h1>
  <p class="date">${korDate(date)} 추첨</p>

  <div class="result">
    ${n.map(ball).join('\n    ')}
    <span class="plus" aria-hidden="true">+</span>
    <span class="bonus-wrap">${ball(bonus)}<small>보너스</small></span>
  </div>
  <p class="intro">${round}회 당첨번호는 ${n.join(', ')}이고 보너스 번호는 ${bonus}이에요. ${firstText}</p>

  <h2>등수별 당첨금</h2>
  <div class="table-wrap">
    <table>
      <thead><tr><th>등수</th><th class="num">당첨자 수</th><th class="num">1인당 당첨금</th></tr></thead>
      <tbody>
          ${rows}
      </tbody>
    </table>
  </div>

  <h2>번호 분석</h2>
  <dl class="facts">
    <div><dt>번호 합계</dt><dd>${sum}</dd></div>
    <div><dt>홀수 : 짝수</dt><dd>${odd} : ${6 - odd}</dd></div>
    <div><dt>1~22 : 23~45</dt><dd>${low} : ${6 - low}</dd></div>
    <div><dt>연속 번호</dt><dd>${pairs.length ? pairs.join(' / ') : '없음'}</dd></div>
  </dl>

  <h2>1회부터 ${round}회까지 나온 횟수</h2>
  <ul class="counts">
    ${n.map((x) => `<li>${ball(x)} ${cumulative[x]}회</li>`).join('\n    ')}
  </ul>
  <p class="note">보너스 번호는 빼고 셌어요. 과거에 많이 나온 번호라고 다음에 더 잘 나오는 건 아니에요.</p>

  <a class="cta" href="../index.html">복도령에게 내 번호 점지받기</a>

  <nav class="pager" aria-label="회차 이동">${prev}${next}</nav>
</main>
${FOOT}`;
}

/* ---------- 전체 목록 ---------- */
function listPage() {
  const byYear = new Map();
  for (const d of [...draws].reverse()) {
    const y = d[1].slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(d);
  }
  const years = [...byYear.keys()];

  const sections = years.map((y) => {
    const rows = byYear.get(y).map((d) => {
      const first = prize(d, 1);
      return `<tr><td><a href="${d[0]}.html">${d[0]}회</a><small>${isoDate(d[1])}</small></td>` +
        `<td><span class="list-balls">${nums(d).map(ball).join('')}<span class="plus" aria-hidden="true">+</span>${ball(d[8])}</span></td>` +
        `<td class="num wide">${first.count ? korMoney(first.amount) : '당첨자 없음'}</td></tr>`;
    }).join('\n');
    return `<h2 id="y${y}">${y}년</h2>
  <div class="table-wrap">
    <table class="list">
      <thead><tr><th>회차</th><th>당첨번호 + 보너스</th><th class="num wide">1등 1인당 당첨금</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>`;
  }).join('\n\n  ');

  return `${head({
    title: `로또 회차별 당첨번호 전체 목록 (1~${latest[0]}회) | ${SITE_NAME}`,
    description: `로또 6/45 1회부터 최신 ${latest[0]}회까지 모든 회차의 당첨번호, 보너스 번호, 1등 당첨금을 한눈에 볼 수 있어요.`,
    url: `${SITE_URL}/round/`,
  })}
<main class="wrap">
  <h1>회차별 당첨번호</h1>
  <p class="intro">1회(2002년 12월 7일)부터 ${latest[0]}회(${korDate(latest[1])})까지 모든 회차의 당첨번호예요. 회차를 누르면 등수별 당첨금과 번호 분석을 볼 수 있어요.</p>
  <nav class="years" aria-label="연도로 이동">
    ${years.map((y) => `<a href="#y${y}">${y}</a>`).join('')}
  </nav>

  ${sections}
</main>
${FOOT}`;
}

/* ---------- 만들기 ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const cumulative = Array(46).fill(0);
for (const d of draws) {
  for (const x of nums(d)) cumulative[x]++;
  fs.writeFileSync(path.join(OUT, `${d[0]}.html`), roundPage(d, cumulative), 'utf8');
}
fs.writeFileSync(path.join(OUT, 'index.html'), listPage(), 'utf8');

// 검색엔진용 사이트맵 (날짜는 최신 회차 기준이라 새 회차가 없으면 파일이 바뀌지 않아요)
const lastmod = isoDate(latest[1]);
const urls = [
  `  <url><loc>${SITE_URL}/</loc><lastmod>${lastmod}</lastmod></url>`,
  `  <url><loc>${SITE_URL}/round/</loc><lastmod>${lastmod}</lastmod></url>`,
  ...draws.map((d) => `  <url><loc>${SITE_URL}/round/${d[0]}</loc><lastmod>${isoDate(d[0] === latest[0] ? d[1] : draws[d[0]][1])}</lastmod></url>`),
];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, 'utf8');
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, 'utf8');

console.log(`회차별 페이지 ${draws.length}개와 전체 목록, sitemap.xml, robots.txt 를 만들었어요.`);
