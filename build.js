// 회차별 당첨번호 페이지 만들기
// 실행: node build.js
// lotto-data.js 를 읽어서 round 폴더(회차별 페이지, 전체 목록)와 sitemap.xml, robots.txt 를 만들어요.

const fs = require('fs');
const path = require('path');

// 도메인을 사면 이 주소만 바꾸면 돼요.
const SITE_URL = 'https://bokdoryeong.com';

const ROOT = __dirname;
const OUT = path.join(ROOT, 'round');

global.window = {};
require(path.join(ROOT, 'lotto-data.js'));
const draws = window.LOTTO_DATA.draws;
const latest = draws[draws.length - 1];
// 검색엔진에는 최근 회차만 보여요 (옛 회차 페이지는 그대로 열리지만 검색에서는 빠져요)
const INDEXED_ROUNDS = 10;
const isIndexed = (round) => round > latest[0] - INDEXED_ROUNDS;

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
// 사이트에 공개되는 연락용 이메일 (소개, 개인정보처리방침, 문의 페이지에 들어가요)
const CONTACT_EMAIL = 'bokdoryeong@gmail.com';
// 개인정보처리방침 시행일
const PRIVACY_DATE = '2026년 12월 1일';

// base: 이 페이지에서 사이트 맨 위 폴더까지의 경로 (회차별 페이지는 '../', 맨 위 폴더의 페이지는 '')
function head({ title, description, url, base = '../', robots = '' }) {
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
<meta name="theme-color" content="#1C2142">${robots ? `\n<meta name="robots" content="${robots}">` : ''}
${FONTS}
<link rel="stylesheet" href="${base}assets/round.css">${robots ? '' : '\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3987267142406158" crossorigin="anonymous"></script>'}
</head>
<body>
<header class="top">
  <a class="home" href="${base}index.html"><span class="seal" aria-hidden="true">福</span>${SITE_NAME}</a>
  <nav><a href="${base}index.html">사주 풀이</a><a href="${base}saju/today.html">오늘의 운세</a><a href="${base}guide/">사주 공부</a><a href="${base}lotto/index.html">로또 점지</a><a href="${base}round/index.html">회차별 당첨번호</a></nav>
</header>`;
}

function foot(base = '../') {
  return `<footer>
  <nav class="foot-links" aria-label="사이트 정보">
    <a href="${base}about.html">사이트 소개</a>
    <a href="${base}privacy.html">개인정보처리방침</a>
    <a href="${base}contact.html">문의</a>
  </nav>
  <p>당첨번호와 당첨금 정보는 동행복권 발표 자료를 바탕으로 해요. 정확한 내용은 동행복권 공식 사이트에서 확인하세요.</p>
  <p>로또는 만 19세 이상만 구매할 수 있어요.</p>
</footer>
</body>
</html>
`;
}
const FOOT = foot('../');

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
    robots: isIndexed(round) ? '' : 'noindex,follow',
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

  <a class="cta" href="../lotto/index.html">복도령에게 내 번호 점지받기</a>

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

/* ---------- 사이트 소개, 개인정보처리방침, 문의 ---------- */
const mail = () => `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`;

function docPage({ slug, title, description, body }) {
  return `${head({ title: `${title} | ${SITE_NAME}`, description, url: `${SITE_URL}/${slug}`, base: '' })}
<main class="wrap doc">
  <h1>${title}</h1>
${body}
</main>
${foot('')}`;
}

const DOCS = [
  {
    slug: 'about',
    title: '사이트 소개',
    description: `${SITE_NAME}는 복도령이 풀어 주는 무료 사주팔자 풀이와 로또 번호 점지, 당첨번호 통계를 제공하는 사이트예요.`,
    body: `
  <p class="intro">${SITE_NAME}는 조선의 젊은 선비 복도령이 사주팔자를 풀어 주고, 산통을 흔들어 로또 번호를 점지해 주는 사이트예요. 1회부터 최신 회차까지의 로또 당첨번호와 통계도 함께 볼 수 있어요.</p>

  <h2>제공하는 것</h2>
  <ul>
    <li><strong>사주 풀이</strong>: 생년월일과 태어난 시간으로 사주팔자를 뽑고, 성격, 재물운, 직업, 연애, 건강, 올해 운세, 대운을 풀어 드려요.</li>
    <li><strong>궁합</strong>: 두 사람의 사주로 마음, 생활, 띠, 오행 궁합을 점수와 함께 풀어 드려요.</li>
    <li><strong>오늘의 운세</strong>: 그날의 일진과 내 사주로 총운, 재물, 연애, 일, 건강을 별점으로 알려 드려요.</li>
    <li><strong>로또 번호 점지</strong>: 1부터 45까지 숫자 중 6개를 무작위로 뽑아 드려요. 한 번에 5게임을 받을 수도 있어요.</li>
    <li><strong>번호별 당첨 통계</strong>: 각 번호가 지금까지 당첨번호로 몇 번 나왔는지 기간별로 볼 수 있어요.</li>
    <li><strong>회차별 당첨번호</strong>: 모든 회차의 당첨번호, 등수별 당첨금, 번호 분석을 볼 수 있어요.</li>
  </ul>

  <h2>번호는 어떻게 뽑나요</h2>
  <p>번호는 브라우저에 들어 있는 암호용 난수 생성기로 뽑아요. 특정 번호가 더 잘 나오도록 조작하지 않으며, 매번 모든 번호가 뽑힐 확률은 같아요. 복도령의 연출은 재미를 위한 것이고, 당첨을 보장하거나 확률을 높여 주지 않아요.</p>

  <h2>사주는 어떻게 계산하나요</h2>
  <p>1900년부터 2100년까지의 24절기 시각을 분 단위로 계산해 해와 달의 기둥을 정하고, 태어난 곳의 경도와 과거 서머타임, 표준시 변경을 반영해 시간을 보정해요. 풀이는 자평명리의 일간론, 십성론, 강약론, 조후론을 바탕으로 직접 쓴 해석이며, 재미와 참고를 위한 것이에요. 입력한 생년월일은 서버로 보내지 않고 이용자의 브라우저 안에서만 계산해요.</p>

  <h2>당첨번호 정보의 출처</h2>
  <p>당첨번호와 당첨금 정보는 동행복권이 발표한 자료를 바탕으로 해요. 매주 토요일 추첨이 끝나면 자동으로 새 회차가 더해져요. 드물게 반영이 늦거나 오류가 있을 수 있으니, 정확한 내용은 동행복권 공식 사이트에서 확인해 주세요.</p>

  <h2>운영자</h2>
  <p>${SITE_NAME}는 개인이 운영해요. 오류 제보나 문의는 ${mail()}로 보내 주세요.</p>
  <p class="note">로또는 만 19세 이상만 구매할 수 있어요. 무리한 구매는 삼가 주세요.</p>`,
  },
  {
    slug: 'privacy',
    title: '개인정보처리방침',
    description: `${SITE_NAME}의 개인정보처리방침이에요. 쿠키와 광고, 방문 통계에 대한 안내를 담고 있어요.`,
    body: `
  <p class="intro">${SITE_NAME}(이하 "사이트")는 이용자의 개인정보를 소중히 여기며, 「개인정보 보호법」 등 관련 법령을 지켜요. 이 방침은 사이트가 어떤 정보를 어떻게 다루는지 알려 드려요.</p>

  <h2>1. 수집하는 개인정보</h2>
  <p>사이트는 회원가입 없이 이용할 수 있으며, 이름, 연락처, 이메일 같은 개인정보를 직접 수집하거나 서버에 저장하지 않아요.</p>
  <p>사주 풀이에 입력하는 이름, 성별, 생년월일, 태어난 시간과 장소는 이용자의 브라우저 안에서만 계산에 쓰여요. 이 정보는 페이지 주소의 # 뒷부분에 담기는데, 이 부분은 브라우저가 서버로 보내지 않으므로 사이트 서버에 전송되거나 저장되지 않아요. 다만 결과 링크를 복사해 다른 사람에게 보내면, 받는 사람도 그 정보를 볼 수 있으니 공유할 때 주의해 주세요.</p>

  <h2>2. 이용자의 기기에 저장되는 정보</h2>
  <p>"내 번호"에 보이는 최근 5게임의 번호는 이용자의 브라우저 저장공간(로컬 스토리지)에만 저장돼요. 이 정보는 사이트 서버로 전송되지 않으며, "지우기" 버튼을 누르거나 브라우저의 사이트 데이터를 삭제하면 지워져요.</p>
  <p>오늘의 운세에서 "다음에도 바로 보기"를 고르면, 입력한 이름과 생년월일시가 같은 방식으로 이용자의 브라우저 저장공간에만 저장돼요. 이 정보도 서버로 전송되지 않으며, "저장한 생일 지우기" 버튼이나 브라우저의 사이트 데이터 삭제로 언제든 지울 수 있어요.</p>

  <h2>3. 쿠키와 광고</h2>
  <p>사이트는 Google 애드센스 등 제3자 광고 서비스를 이용할 수 있어요. Google을 포함한 제3자 광고 업체는 쿠키를 사용해 이용자가 이 사이트나 다른 사이트를 방문한 기록을 바탕으로 광고를 보여 줄 수 있어요.</p>
  <ul>
    <li>Google은 광고 쿠키를 사용해 이용자의 방문 기록에 맞는 광고를 제공해요.</li>
    <li>이용자는 <a href="https://adssettings.google.com" rel="noopener">Google 광고 설정</a>에서 맞춤 광고를 끌 수 있어요.</li>
    <li>Google이 정보를 사용하는 방법은 <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">Google 파트너 사이트 정보 사용 안내</a>에서 확인할 수 있어요.</li>
    <li>브라우저 설정에서 쿠키 저장을 거부할 수 있어요. 다만 일부 기능이 제대로 동작하지 않을 수 있어요.</li>
  </ul>

  <h2>4. 방문 통계</h2>
  <p>사이트는 서비스 개선을 위해 Cloudflare가 제공하는 방문 통계 도구를 사용할 수 있어요. 이 도구는 쿠키를 사용하지 않으며, 방문 수와 많이 본 페이지 같은 전체 통계만 보여 주고 개인을 식별하지 않아요.</p>

  <h2>5. 외부 서비스</h2>
  <p>사이트를 제공하기 위해 아래 외부 서비스를 이용해요. 사이트에 접속하면 이용자의 IP 주소, 브라우저 종류 같은 기술 정보가 각 서비스에 전달될 수 있어요.</p>
  <ul>
    <li>Cloudflare: 사이트 호스팅과 보안</li>
    <li>Google Fonts: 글꼴 제공</li>
    <li>Google 애드센스: 광고 제공</li>
  </ul>

  <h2>6. 개인정보의 제3자 제공</h2>
  <p>사이트는 이용자의 개인정보를 직접 수집하지 않으므로 제3자에게 제공하지 않아요. 위 외부 서비스가 처리하는 정보는 각 서비스의 개인정보처리방침을 따라요.</p>

  <h2>7. 개인정보 보호책임자</h2>
  <p>개인정보와 관련한 문의는 아래로 연락해 주세요.</p>
  <ul>
    <li>책임자: ${SITE_NAME} 운영자</li>
    <li>이메일: ${mail()}</li>
  </ul>

  <h2>8. 방침의 변경</h2>
  <p>이 방침이 바뀌면 이 페이지를 통해 알려 드려요.</p>
  <p class="note">시행일: ${PRIVACY_DATE}</p>`,
  },
  {
    slug: 'contact',
    title: '문의',
    description: `${SITE_NAME}에 오류 제보, 데이터 정정, 제휴 문의를 보내는 방법이에요.`,
    body: `
  <p class="intro">사이트를 이용하다 궁금한 점이나 불편한 점이 있으면 이메일로 알려 주세요.</p>

  <h2>이메일</h2>
  <p class="contact-mail">${mail()}</p>

  <h2>이런 내용을 보내 주세요</h2>
  <ul>
    <li>당첨번호나 당첨금 정보가 틀렸을 때 (회차를 함께 적어 주세요)</li>
    <li>화면이 깨지거나 기능이 동작하지 않을 때 (사용하는 기기와 브라우저를 함께 적어 주세요)</li>
    <li>제휴나 광고 관련 문의</li>
  </ul>
  <p>보내 주신 메일은 확인하는 대로 답장드려요.</p>`,
  },
];

/* ---------- 만들기 ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const cumulative = Array(46).fill(0);
for (const d of draws) {
  for (const x of nums(d)) cumulative[x]++;
  fs.writeFileSync(path.join(OUT, `${d[0]}.html`), roundPage(d, cumulative), 'utf8');
}
fs.writeFileSync(path.join(OUT, 'index.html'), listPage(), 'utf8');

if (CONTACT_EMAIL) {
  for (const doc of DOCS) fs.writeFileSync(path.join(ROOT, `${doc.slug}.html`), docPage(doc), 'utf8');
} else {
  console.warn('CONTACT_EMAIL 이 비어 있어서 사이트 소개, 개인정보처리방침, 문의 페이지를 만들지 않았어요.');
}

// 사주 공부 글
const guides = require('./build-guide.js')(SITE_URL);

// 검색엔진용 사이트맵 (날짜는 최신 회차 기준이라 새 회차가 없으면 파일이 바뀌지 않아요)
const lastmod = isoDate(latest[1]);
const urls = [
  `  <url><loc>${SITE_URL}/</loc><lastmod>${lastmod}</lastmod></url>`,
  `  <url><loc>${SITE_URL}/lotto/</loc><lastmod>${lastmod}</lastmod></url>`,
  `  <url><loc>${SITE_URL}/saju/gunghap</loc></url>`,
  `  <url><loc>${SITE_URL}/saju/today</loc></url>`,
  `  <url><loc>${SITE_URL}/guide/</loc></url>`,
  ...guides.map((p) => `  <url><loc>${SITE_URL}/guide/${p.slug}</loc><lastmod>${p.updated || p.date}</lastmod></url>`),
  `  <url><loc>${SITE_URL}/round/</loc><lastmod>${lastmod}</lastmod></url>`,
  ...(CONTACT_EMAIL ? DOCS.map((doc) => `  <url><loc>${SITE_URL}/${doc.slug}</loc></url>`) : []),
  ...draws.filter((d) => isIndexed(d[0])).map((d) => `  <url><loc>${SITE_URL}/round/${d[0]}</loc><lastmod>${isoDate(d[0] === latest[0] ? d[1] : draws[d[0]][1])}</lastmod></url>`),
];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, 'utf8');
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, 'utf8');

console.log(`회차별 페이지 ${draws.length}개와 전체 목록, sitemap.xml, robots.txt 를 만들었어요.`);
