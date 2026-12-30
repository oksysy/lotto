// 사이트 만들기
// 실행: node build.js
// 사이트 소개, 개인정보처리방침, 문의 페이지와 사주 공부 글(guide), sitemap.xml, robots.txt 를 만들어요.
// (회차별 당첨번호 페이지는 2026-12-23에 없앴어요. 옛 주소는 functions/_middleware.js 가 410 으로 답해요.)

const fs = require('fs');
const path = require('path');

// 도메인을 사면 이 주소만 바꾸면 돼요.
const SITE_URL = 'https://bokdoryeong.com';

const ROOT = __dirname;

global.window = {};
require(path.join(ROOT, 'lotto-data.js'));
const draws = window.LOTTO_DATA.draws;
const latest = draws[draws.length - 1];

/* ---------- 도우미 ---------- */
const isoDate = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Song+Myung&family=IBM+Plex+Sans+KR:wght@400;600&display=swap" rel="stylesheet">`;
const SITE_NAME = '복도령의 사주카페';
// 사이트에 공개되는 연락용 이메일 (소개, 개인정보처리방침, 문의 페이지에 들어가요)
const CONTACT_EMAIL = 'bokdoryeong@gmail.com';
// 개인정보처리방침 시행일
const PRIVACY_DATE = '2026년 12월 1일';

// 모든 페이지에 들어가는 안내 문구 (사주 페이지와 사주 공부 글의 맨 아래)
const DISCLAIMER = '사이트의 사주 풀이는 명리학 이론을 바탕으로 운영자가 직접 쓴 주관적인 해석이에요. 재미와 참고로만 봐 주시고, 중요한 결정은 스스로 판단해 주세요.';
const OG_IMAGE = `${SITE_URL}/assets/og.png`;

// 사이트 소개, 개인정보처리방침, 문의 페이지의 틀 (사주 공부 글과 같은 모양)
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
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1C2142">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
${FONTS}
<link rel="stylesheet" href="/saju/saju.css">
<link rel="stylesheet" href="/assets/guide.css">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3987267142406158" crossorigin="anonymous"></script>
</head>
<body>
<header class="site-top">
  <a class="brand" href="/"><span class="brand-seal" aria-hidden="true">福</span><span class="brand-name">${SITE_NAME}</span></a>
  <nav class="site-nav" aria-label="메뉴">
    <a href="/">사주 풀이</a>
    <a href="/saju/gunghap">궁합</a>
    <a href="/saju/today">오늘의 운세</a>
    <a href="/guide/">사주 공부</a>
    <a href="/lotto/">로또 점지</a>
  </nav>
</header>`;
}

function foot() {
  return `<footer>
  <nav class="foot-links" aria-label="사이트 정보">
    <a href="/about">사이트 소개</a>
    <a href="/privacy">개인정보처리방침</a>
    <a href="/contact">문의</a>
  </nav>
  <p>${DISCLAIMER}</p>
</footer>
</body>
</html>
`;
}

/* ---------- 사이트 소개, 개인정보처리방침, 문의 ---------- */
const mail = () => `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`;

function docPage({ slug, title, description, body, ld }) {
  return `${head({ title: `${title} | ${SITE_NAME}`, description, url: `${SITE_URL}/${slug}` })}${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
<main class="wrap">
<article class="card article">
  <h1>${title}</h1>
${body.replace(/class="intro"/g, 'class="tip"').replace(/class="note"/g, 'class="note end"')}
</article>
</main>
${foot()}`;
}

const DOCS = [
  {
    slug: 'about',
    title: '사이트 소개',
    description: `${SITE_NAME}는 사주와 관상을 좋아해 오래 공부해 온 운영자가, 누구나 재미로 쉽게 사주를 알아볼 수 있도록 만든 무료 사주 풀이 사이트예요.`,
    ld: {
      '@context': 'https://schema.org', '@type': 'AboutPage', url: `${SITE_URL}/about`, inLanguage: 'ko',
      mainEntity: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL, email: CONTACT_EMAIL, logo: `${SITE_URL}/assets/favicon.svg` },
    },
    body: `
  <p class="intro">${SITE_NAME}는 사주팔자 풀이와 궁합, 오늘의 운세를 무료로 볼 수 있는 사주 사이트예요. 사주 명리의 원리를 차근차근 설명하는 사주 공부 글도 함께 쓰고 있어요.</p>

  <h2>운영자 이야기</h2>
  <p>안녕하세요, ${SITE_NAME}를 만든 운영자예요. 저는 오래전부터 사주와 관상을 좋아해서 틈틈이 책을 찾아 읽으며 공부해 왔어요. 처음에는 제 사주가 궁금해서 시작했는데, 공부할수록 사람의 타고난 성향과 삶의 흐름을 여덟 글자로 읽어 내는 옛사람들의 생각이 무척 흥미로웠어요.</p>
  <p>그런데 주변 사람들에게 사주 이야기를 하면 "보고 싶은데 어디서 봐야 할지 모르겠다", "용어가 너무 어렵다"는 말을 자주 들었어요. 그래서 누구나 생년월일만 넣으면 재미로 쉽게 사주를 알아볼 수 있도록, 만세력 계산부터 풀이 문장까지 직접 만들어 이 사이트로 공유하게 되었어요.</p>
  <p>사이트의 안내자인 <strong>복도령</strong>은 조선의 젊은 선비를 떠올리며 만든 캐릭터예요. 어려운 사주 이야기를 친근한 말투로 풀어 드리는 역할을 맡고 있어요.</p>

  <h2>풀이는 이렇게 읽어 주세요</h2>
  <p>사주 명리는 과학적으로 검증된 이론이 아니고, 같은 사주도 학파와 풀이하는 사람에 따라 해석이 달라요. 이 사이트의 풀이 문장은 자평명리의 이론(일간론, 십성론, 강약론, 조후론)을 바탕으로 <strong>운영자가 직접 쓴 주관적인 해석</strong>이에요.</p>
  <ul>
    <li>풀이는 재미와 참고를 위한 것이며, 미래를 예언하거나 보장하지 않아요.</li>
    <li>건강, 돈, 진로, 결혼 같은 중요한 결정은 풀이에 기대지 말고 스스로 판단하시고, 필요하면 해당 분야의 전문가와 상담해 주세요.</li>
    <li>좋지 않은 풀이가 나와도 너무 마음에 담아 두지 마세요. 사주는 나를 돌아보는 하나의 거울일 뿐이에요.</li>
  </ul>

  <h2>제공하는 것</h2>
  <ul>
    <li><strong><a href="/">사주 풀이</a></strong>: 생년월일과 태어난 시간으로 사주팔자 여덟 글자를 뽑고, 성격, 재물운, 직업, 연애, 건강, 올해 운세, 대운을 풀어 드려요.</li>
    <li><strong><a href="/saju/gunghap">궁합</a></strong>: 두 사람의 일간, 일지, 띠, 오행을 비교해 마음과 생활의 궁합을 점수와 함께 풀어 드려요.</li>
    <li><strong><a href="/saju/today">오늘의 운세</a></strong>: 그날의 일진과 내 사주로 총운, 재물, 연애, 일, 건강을 별점으로 알려 드려요.</li>
    <li><strong><a href="/guide/">사주 공부</a></strong>: 만세력 읽는 법, 오행, 십성, 용신, 대운부터 2027년 운세와 생활 속 날짜 정보까지 예시와 조견표로 설명해요.</li>
    <li><strong><a href="/lotto/">로또 점지</a></strong>: 복도령이 산통을 흔들어 행운의 번호 6개를 재미로 뽑아 드려요.</li>
  </ul>

  <h2>사주는 어떻게 계산하나요</h2>
  <p>1900년부터 2100년까지의 24절기 시각을 분 단위로 계산해 해와 달의 기둥을 정하고, 태어난 곳의 경도와 과거 서머타임, 표준시 변경을 반영해 시간을 보정해요. 음력과 윤달 생일도 양력으로 바꾸어 계산해요. 계산 방법은 <a href="/guide/manseryeok">만세력마다 사주가 다른 이유</a>에서 자세히 설명했어요.</p>
  <p>입력한 생년월일은 서버로 보내지 않고 이용자의 브라우저 안에서만 계산해요. 그래서 운영자도 누가 어떤 생일을 입력했는지 알 수 없어요.</p>

  <h2>로또 점지에 대해</h2>
  <p>로또 번호는 브라우저에 들어 있는 암호용 난수 생성기로 뽑아요. 복도령의 연출은 재미를 위한 것이고, 당첨을 보장하거나 확률을 높여 주지 않아요. 로또는 만 19세 이상만 구매할 수 있으며, 무리한 구매는 삼가 주세요.</p>

  <h2>연락처</h2>
  <p>${SITE_NAME}는 개인이 운영해요. 풀이나 글의 오류, 기능 제안, 제휴 문의는 ${mail()}로 보내 주세요.</p>`,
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
    description: `${SITE_NAME}에 사주 풀이와 글의 오류 제보, 기능 제안, 제휴 문의를 보내는 방법이에요.`,
    body: `
  <p class="intro">사이트를 이용하다 궁금한 점이나 불편한 점이 있으면 이메일로 알려 주세요.</p>

  <h2>이메일</h2>
  <p class="contact-mail">${mail()}</p>

  <h2>이런 내용을 보내 주세요</h2>
  <ul>
    <li>사주 계산이 다른 만세력과 다를 때 (생년월일시, 태어난 곳, 양력과 음력 여부를 함께 적어 주세요)</li>
    <li>사주 공부 글에서 틀린 내용이나 오타를 발견했을 때 (글 제목을 함께 적어 주세요)</li>
    <li>화면이 깨지거나 기능이 동작하지 않을 때 (사용하는 기기와 브라우저를 함께 적어 주세요)</li>
    <li>있었으면 하는 기능이나 글 주제</li>
    <li>제휴나 광고 관련 문의</li>
  </ul>
  <p>보내 주신 메일은 확인하는 대로 답장드려요. 개인 사주에 대한 유료 상담이나 개별 풀이는 하지 않아요.</p>`,
  },
];

/* ---------- 만들기 ---------- */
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
  ...(CONTACT_EMAIL ? DOCS.map((doc) => `  <url><loc>${SITE_URL}/${doc.slug}</loc></url>`) : []),
];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`, 'utf8');
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, 'utf8');

// 네이버 서치어드바이저에 제출하는 RSS (최근 글 50편, 본문 포함)
const xml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
const items = guides.map((p, i) => [p, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1]).slice(0, 50).map(([p]) => {
  const url = `${SITE_URL}/guide/${p.slug}`;
  const body = p.html.replaceAll("href=\"/", `href="${SITE_URL}/`).replaceAll("]]>", "]]&gt;");
  return `<item><title>${xml(p.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><category>${xml(p.cat)}</category><pubDate>${new Date(`${p.date}T09:00:00+09:00`).toUTCString()}</pubDate><description><![CDATA[${body}]]></description></item>`;
});
fs.writeFileSync(path.join(ROOT, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>복도령의 사주카페</title><link>${SITE_URL}/</link><description>사주 명리 기초와 풀이, 생활 속 날짜 정보</description><language>ko</language>\n${items.join("\n")}\n</channel></rss>\n`, "utf8");

console.log(`사이트 소개 페이지, 사주 공부 글 ${guides.length}편, sitemap.xml, rss.xml, robots.txt 를 만들었어요.`);
