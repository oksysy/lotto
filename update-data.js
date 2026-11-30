// 로또 당첨번호 업데이트 프로그램
// 실행: node update-data.js
// 동행복권에서 아직 저장하지 않은 회차만 받아서 lotto-data.js 에 추가해요.

const fs = require('fs');
const path = require('path');

const API = 'https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do';
const FILE = path.join(__dirname, 'lotto-data.js');
const FIELDS = 19; // 회차, 추첨일, 번호 6개, 보너스, 1~5등 (당첨자 수, 1인당 당첨금)

function loadDraws() {
  if (!fs.existsSync(FILE)) return [];
  const text = fs.readFileSync(FILE, 'utf8');
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return JSON.parse(json).draws;
}

function saveDraws(draws) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const lines = draws.map((d) => '    ' + JSON.stringify(d)).join(',\n');
  const text =
    '// 자동으로 만들어지는 파일이에요. 직접 고치지 말고 node update-data.js 로 업데이트하세요.\n' +
    '// 형식: [회차, "추첨일", 번호1~6, 보너스, 1등 당첨자 수, 1등 1인당 당첨금, 2등 당첨자 수, 2등 당첨금, ... 5등 당첨금]\n' +
    'window.LOTTO_DATA = {\n' +
    `  "updated": "${today}",\n` +
    '  "draws": [\n' + lines + '\n  ]\n};\n';
  fs.writeFileSync(FILE, text, 'utf8');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchRange(from, to) {
  const url = `${API}?srchStrLtEpsd=${from}&srchEndLtEpsd=${to}`;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);
      const text = await res.text();
      if (!text.trim().startsWith('{')) throw new Error('JSON이 아닌 응답이 왔어요. 주소가 바뀌었을 수 있어요.');
      return JSON.parse(text).data.list || [];
    } catch (e) {
      lastError = e;
      if (attempt < 3) await sleep(3000 * attempt);
    }
  }
  throw lastError;
}

function toDraw(item) {
  const nums = [item.tm1WnNo, item.tm2WnNo, item.tm3WnNo, item.tm4WnNo, item.tm5WnNo, item.tm6WnNo].map(Number);
  const bonus = Number(item.bnsWnNo);
  const all = [...nums, bonus];
  const valid = all.every((n) => Number.isInteger(n) && n >= 1 && n <= 45) && new Set(all).size === 7;
  if (!valid) throw new Error(`${item.ltEpsd}회 데이터가 이상해요: ${all.join(', ')}`);
  const prizes = [];
  for (let rank = 1; rank <= 5; rank++) {
    prizes.push(Number(item[`rnk${rank}WnNope`]) || 0, Number(item[`rnk${rank}WnAmt`]) || 0);
  }
  return [Number(item.ltEpsd), String(item.ltRflYmd), ...nums.sort((a, b) => a - b), bonus, ...prizes];
}

(async () => {
  let draws = loadDraws();
  if (draws.some((d) => d.length < FIELDS)) {
    console.log('당첨금 정보를 넣기 위해 전체 회차를 다시 받아요.');
    draws = [];
  }
  const last = draws.length ? draws[draws.length - 1][0] : 0;
  console.log(`저장된 마지막 회차: ${last || '없음'}`);

  const added = (await fetchRange(last + 1, last + 10000))
    .map(toDraw)
    .filter((d) => d[0] > last)
    .sort((a, b) => a[0] - b[0]);

  if (!added.length) {
    console.log('새로 추가할 회차가 없어요.');
    return;
  }

  const all = draws.concat(added);
  // 회차가 1부터 빠짐없이 이어지는지 확인
  all.forEach((d, i) => {
    if (d[0] !== i + 1) throw new Error(`${i + 1}회가 빠져 있어요. 저장하지 않았어요.`);
  });

  saveDraws(all);
  const first = added[0][0], end = added[added.length - 1][0];
  console.log(`${first === end ? first : first + '~' + end}회를 추가했어요. (총 ${all.length}회)`);
})().catch((e) => {
  console.error('업데이트 실패:', e.message);
  process.exit(1);
});
