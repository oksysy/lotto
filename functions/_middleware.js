// 옛 주소(lotto-3uf.pages.dev)와 www 주소로 들어오면 bokdoryeong.com 으로 보내요.
// 예전 첫 화면(로또)은 /lotto/ 로, 예전 사주 첫 화면(/saju/)은 새 첫 화면(/)으로 보내요.
const DOMAIN = 'bokdoryeong.com';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname;
  const fromPagesDev = host === 'lotto-3uf.pages.dev';
  if (fromPagesDev || host === `www.${DOMAIN}`) {
    let path = url.pathname;
    if (fromPagesDev) {
      if (path === '/' || path === '/index.html' || path === '/index') path = '/lotto/';
      else if (path === '/saju' || path === '/saju/' || path === '/saju/index.html' || path === '/saju/index') path = '/';
    }
    return Response.redirect(`https://${DOMAIN}${path}${url.search}`, 301);
  }
  // 없앤 로또 회차 페이지는 410(완전히 삭제됨)으로 답해서 검색 결과에서 빠지게 해요. 화면은 404.html 이에요.
  if (/^\/round(\/|$)/.test(url.pathname)) {
    const page = await context.next();
    return new Response(page.body, { status: 410, headers: page.headers });
  }
  return context.next();
}
