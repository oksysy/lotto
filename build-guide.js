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

// 2027년 공휴일, 음력 변환표, 세시풍속 (2026-12-23 추가)
const DAY = 86400000;
const ymd = (t) => { const d = new Date(t); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() }; };
const utc = (y, m, d) => Date.UTC(y, m - 1, d);
const fromLunar = (y, m, d) => { const s = E.lunarToSolar(y, m, d); return utc(s.year || y, s.month, s.day); };
const md = (t, bold) => { const x = ymd(t); const s = x.m + '월 ' + x.d + '일(' + WEEK[x.w] + ')'; return bold && x.w % 6 === 0 ? '**' + s + '**' : s; };

// 공휴일에 관한 법률 기준. 노동절과 제헌절은 2026년부터 공휴일
function holidays2027() {
  const list = [];
  const add = (t, name, sub) => list.push({ t, name, sub });
  add(utc(2027, 1, 1), '신정', '');
  const seol = fromLunar(2027, 1, 1);
  [-1, 0, 1].forEach((k, i) => add(seol + k * DAY, ['설날 연휴', '설날', '설날 연휴'][i], 'lunar'));
  add(utc(2027, 3, 1), '삼일절', 'wk');
  add(utc(2027, 5, 1), '노동절', 'wk');
  add(utc(2027, 5, 5), '어린이날', 'wk');
  add(fromLunar(2027, 4, 8), '부처님오신날', 'wk');
  add(utc(2027, 6, 6), '현충일', '');
  add(utc(2027, 7, 17), '제헌절', 'wk');
  add(utc(2027, 8, 15), '광복절', 'wk');
  const chu = fromLunar(2027, 8, 15);
  [-1, 0, 1].forEach((k, i) => add(chu + k * DAY, ['추석 연휴', '추석', '추석 연휴'][i], 'lunar'));
  add(utc(2027, 10, 3), '개천절', 'wk');
  add(utc(2027, 10, 9), '한글날', 'wk');
  add(utc(2027, 12, 25), '성탄절', 'wk');
  const taken = new Set(list.map((h) => h.t));
  const next = (t) => { do t += DAY; while (taken.has(t) || ymd(t).w % 6 === 0); taken.add(t); return t; };
  const subs = [];
  for (const h of list) {
    const w = ymd(h.t).w;
    if (h.sub === 'wk' && w % 6 === 0) subs.push({ t: next(h.t), name: '대체공휴일 (' + h.name + ')' });
  }
  for (const [start, name] of [[seol - DAY, '설날'], [chu - DAY, '추석']]) {
    const days = [0, 1, 2].map((k) => start + k * DAY);
    const overlap = days.filter((t) => ymd(t).w === 0 || list.filter((h) => h.t === t).length > 1).length;
    let t = start + 2 * DAY;
    for (let i = 0; i < overlap; i++) { t = next(t); subs.push({ t, name: '대체공휴일 (' + name + ')' }); }
  }
  return [...list.map(({ t, name }) => ({ t, name })), ...subs].sort((a, b) => a.t - b.t);
}

Object.assign(AUTO, {
  holidays2027: () => [row('날짜', '공휴일', '쉬는 날'), ...holidays2027().map((h) => {
    const w = ymd(h.t).w;
    return row(md(h.t), h.name.startsWith('대체') ? '**' + h.name + '**' : h.name, w % 6 ? '평일 휴무' : (w ? '토요일과 겹침' : '일요일과 겹침'));
  })],
  holidaycount2027: () => {
    const hs = new Set(holidays2027().map((h) => h.t));
    const rows = [row('월', '공휴일(평일)', '주말', '쉬는 날 합계', '일하는 날')];
    let A = 0, B = 0;
    for (let m = 1; m <= 12; m++) {
      let a = 0, b = 0, n = new Date(Date.UTC(2027, m, 0)).getUTCDate();
      for (let d = 1; d <= n; d++) { const t = utc(2027, m, d); if (ymd(t).w % 6 === 0) b++; else if (hs.has(t)) a++; }
      A += a; B += b;
      rows.push(row(m + '월', a + '일', b + '일', a + b + '일', n - a - b + '일'));
    }
    rows.push(row('**합계**', '**' + A + '일**', '**' + B + '일**', '**' + (A + B) + '일**', '**' + (365 - A - B) + '일**'));
    return rows;
  },
  lunar2027: () => {
    const rows = [row('음력', ...Array.from({ length: 12 }, (_, i) => (i + 1) + '월'))];
    for (let d = 1; d <= 30; d++) {
      rows.push(row('**' + d + '일**', ...Array.from({ length: 12 }, (_, i) => {
        const t = fromLunar(2027, i + 1, 1) + (d - 1) * DAY;
        if (d === 30 && E.solarToLunar(ymd(t).y, ymd(t).m, ymd(t).d).day !== 30) return '-';
        const x = ymd(t); return (x.y !== 2027 ? '(' + x.y + ') ' : '') + x.m + '.' + x.d;
      })));
    }
    return rows;
  },
  lunarfirst2027: () => [row('음력 달', '음력 1일 (양력)', '마지막 날', '날수'), ...Array.from({ length: 12 }, (_, i) => {
    const a = fromLunar(2027, i + 1, 1);
    const b = i < 11 ? fromLunar(2027, i + 2, 1) : fromLunar(2028, 1, 1);
    const len = Math.round((b - a) / DAY);
    return row((i + 1) + '월', md(a), md(b - DAY), len === 30 ? '30일 (큰달)' : '29일 (작은달)');
  })],
  customs2027: () => {
    const term = (lon, y) => { const k = kst(E.termInYear(lon, y)); return utc(k.getUTCFullYear(), k.getUTCMonth() + 1, k.getUTCDate()); };
    const stemOf = (t) => { const x = ymd(t); return dayPillar(x.y, x.m, x.d).stem; };
    const gyeong = (from, nth) => { let t = from, c = 0; for (;;) { if (stemOf(t) === 6 && ++c === nth) return t; t += DAY; } };
    const haji = term(90, 2027), ipchu = term(135, 2027);
    const items = [
      ['설날', '음력 1월 1일', fromLunar(2027, 1, 1), '떡국'],
      ['정월대보름', '음력 1월 15일', fromLunar(2027, 1, 15), '오곡밥, 묵은 나물, 부럼, 귀밝이술'],
      ['한식', '동지에서 105일째', term(270, 2026) + 105 * DAY, '찬 음식, 쑥떡'],
      ['삼짇날', '음력 3월 3일', fromLunar(2027, 3, 3), '진달래 화전'],
      ['단오', '음력 5월 5일', fromLunar(2027, 5, 5), '수리취떡, 앵두화채'],
      ['초복', '하지 뒤 셋째 경일', gyeong(haji, 3), '삼계탕'],
      ['중복', '하지 뒤 넷째 경일', gyeong(haji, 4), '삼계탕, 민어'],
      ['칠석', '음력 7월 7일', fromLunar(2027, 7, 7), '밀전병, 햇과일'],
      ['말복', '입추 뒤 첫 경일', gyeong(ipchu, 1), '팥죽, 수박'],
      ['백중', '음력 7월 15일', fromLunar(2027, 7, 15), '햇과일, 밀개떡'],
      ['추석', '음력 8월 15일', fromLunar(2027, 8, 15), '송편, 토란국'],
      ['중양절', '음력 9월 9일', fromLunar(2027, 9, 9), '국화전, 국화주'],
      ['동지', '24절기', term(270, 2027), '팥죽'],
      ['섣달그믐', '음력 12월 마지막 날', fromLunar(2028, 1, 1) - DAY, '비빔밥(골동반), 수세'],
    ];
    return [row('날', '정하는 기준', '2027년 날짜', '먹는 음식'), ...items.map(([n, rule, t, food]) => {
      const x = ymd(t); return row('**' + n + '**', rule, (x.y !== 2027 ? x.y + '년 ' : '') + md(t), food);
    })];
  },
});

// 2027년 나이표, 49재 날짜표 (2026-12-24 추가)
const ages2027 = (from, to) => () => {
  const rows = [row('출생 연도', '간지와 띠', '만 나이 (생일 전)', '만 나이 (생일 후)', '세는나이')];
  for (let y = from; y >= to; y--) {
    const g = E.ganzhi((y - 4) % 60);
    const a = 2027 - y;
    rows.push(row('**' + y + '년생**', E.pillarName(g) + ' (' + E.ANIMALS[g.branch] + '띠)', a ? a - 1 + '세' : '-', a + '세', a + 1 + '세'));
  }
  return rows;
};
Object.assign(AUTO, {
  age2027a: ages2027(2027, 2000),
  age2027b: ages2027(1999, 1965),
  age2027c: ages2027(1964, 1928),
  jae49: () => {
    const months = [[2026, 11], [2026, 12], ...Array.from({ length: 12 }, (_, i) => [2027, i + 1])];
    const rows = [row('돌아가신 날', ...months.map(([y, m]) => (y === 2026 ? '26년 ' : '27년 ') + m + '월'))];
    for (let d = 1; d <= 31; d++) {
      rows.push(row('**' + d + '일**', ...months.map(([y, m]) => {
        const t = utc(y, m, d);
        if (ymd(t).m !== m) return '-';
        const x = ymd(t + 48 * DAY);
        return x.m + '.' + x.d;
      })));
    }
    return rows;
  },
  jaeexample: () => {
    const t = utc(2027, 3, 3);
    const l = E.solarToLunar(2027, 3, 3);
    const NTH = ['초재', '2재', '3재', '4재', '5재', '6재', '49재 (7재)'];
    const next = fromLunar(2028, l.month, l.day);
    return [row('의례', '날짜', '세는 법'),
      row('돌아가신 날', '2027년 ' + md(t), '음력 ' + l.month + '월 ' + l.day + '일'),
      row('발인 (삼일장)', md(t + 2 * DAY), '3일째'),
      row('**삼우제**', md(t + 4 * DAY), '발인일부터 3일째'),
      ...NTH.map((n, i) => row(i === 6 ? '**' + n + '**' : n, md(t + (7 * i + 6) * DAY), 7 * (i + 1) + '일째')),
      row('**100일 탈상**', md(t + 99 * DAY), '100일째'),
      row('**첫 기일 (양력)**', '2028년 ' + md(utc(2028, 3, 3)), '다음 해 양력 3월 3일'),
      row('**첫 기일 (음력)**', '2028년 ' + md(next), '다음 해 음력 ' + l.month + '월 ' + l.day + '일')];
  },
});

// 일출·일몰 시각, 백일 날짜표 (2026-12-25 추가)
// 해의 윗부분이 해발 0m 지평선에 닿는 때(고도 -50분)를 구해요. 반환값은 0시부터 지난 분(한국 시각)
const RAD = Math.PI / 180;
function sunTime(t, lat, lng, rise, alt = -50 / 60) {
  const jd0 = t / DAY + 2440587.5 - 9 / 24; // 한국 시각 0시
  let min = rise ? 450 : 1080;
  for (let i = 0; i < 6; i++) {
    const jd = jd0 + min / 1440;
    const lon = E.sunLongitude(jd + 70 / 86400) * RAD;
    const eps = 23.436 * RAD;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lon));
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lon), Math.cos(lon)) / RAD;
    const gmst = 280.46061837 + 360.98564736629 * (jd - 2451545);
    const ha = (((gmst + lng - ra) % 360) + 540) % 360 - 180;
    const h0 = Math.acos((Math.sin(alt * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec))) / RAD;
    min += ((rise ? -h0 : h0) - ha) / 360.98564736629 * 1440;
  }
  return min;
}
const hhmm = (min) => { const r = Math.round(min); return Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); };
const span = (min) => { const r = Math.round(min); return Math.floor(r / 60) + '시간 ' + (r % 60) + '분'; };
const CITY = {
  서울: [37.5665, 126.978], 인천: [37.4563, 126.7052], 수원: [37.2636, 127.0286], 춘천: [37.8813, 127.73], 강릉: [37.7519, 128.8761],
  청주: [36.6424, 127.489], 대전: [36.3504, 127.3845], 전주: [35.8242, 127.148], 광주: [35.1595, 126.8526], 목포: [34.8118, 126.3922],
  여수: [34.7604, 127.6622], 대구: [35.8714, 128.6014], 포항: [36.019, 129.3435], 울산: [35.5384, 129.3114], 부산: [35.1796, 129.0756], 제주: [33.4996, 126.5312],
};
const SPOT = [
  ['독도', '경북 울릉', 37.2411, 131.8653], ['간절곶', '울산 울주', 35.3591, 129.3605], ['호미곶', '경북 포항', 36.0766, 129.5668],
  ['해운대', '부산', 35.1587, 129.1604], ['성산일출봉', '제주 서귀포', 33.4581, 126.9425], ['향일암', '전남 여수', 34.5931, 127.804],
  ['정동진', '강원 강릉', 37.6911, 129.0345], ['경포해변', '강원 강릉', 37.8055, 128.9078], ['낙산사', '강원 양양', 38.1247, 128.6281],
  ['왜목마을', '충남 당진', 37.0472, 126.5264],
];
const NEWYEAR = utc(2027, 1, 1);
const babyMonths = [[2026, 9], [2026, 10], [2026, 11], [2026, 12], ...Array.from({ length: 12 }, (_, i) => [2027, i + 1])];
Object.assign(AUTO, {
  sunspots2027: () => [row('장소', '지역', '1월 1일 일출'), ...SPOT.map(([n, r, a, b]) => [n, r, sunTime(NEWYEAR, a, b, true)])
    .sort((x, y) => x[2] - y[2]).map(([n, r, m]) => row('**' + n + '**', r, hhmm(m)))],
  sunset2026: () => [row('장소', '지역', '12월 31일 일몰'), ...[
    ['가거도', '전남 신안', 34.07, 125.12], ['세방낙조 전망대', '전남 진도', 34.42, 126.07], ['채석강', '전북 부안', 35.625, 126.467],
    ['꽃지해변', '충남 태안', 36.5, 126.335], ['정서진', '인천 서구', 37.555, 126.6],
  ].map(([n, r, a, b]) => row('**' + n + '**', r, hhmm(sunTime(NEWYEAR - DAY, a, b, false))))],
  suncities2027: () => [row('도시', '밝아지는 때', '일출', '일몰', '낮의 길이'), ...Object.entries(CITY).map(([n, [a, b]]) => {
    const r = sunTime(NEWYEAR, a, b, true), s = sunTime(NEWYEAR, a, b, false);
    return row('**' + n + '**', hhmm(sunTime(NEWYEAR, a, b, true, -6)), '**' + hhmm(r) + '**', hhmm(s), span(s - r));
  })],
  sunmonths2027: () => {
    const names = ['서울', '부산', '강릉', '제주'];
    const rows = [row('날짜', ...names)];
    for (let m = 1; m <= 12; m++) for (const d of [1, 15]) {
      rows.push(row(m + '월 ' + d + '일', ...names.map((n) => [true, false].map((r) => hhmm(sunTime(utc(2027, m, d), ...CITY[n], r))).join(' / '))));
    }
    return rows;
  },
  baby100: () => {
    const rows = [row('태어난 날', ...babyMonths.map(([y, m]) => (y === 2026 ? '26년 ' : '27년 ') + m + '월'))];
    for (let d = 1; d <= 31; d++) {
      rows.push(row('**' + d + '일**', ...babyMonths.map(([y, m]) => {
        const t = utc(y, m, d);
        if (ymd(t).m !== m) return '-';
        const x = ymd(t + 99 * DAY);
        return x.m + '.' + x.d;
      })));
    }
    return rows;
  },
  babyexample: () => {
    const t = NEWYEAR;
    return [row('기념일', '날짜', '세는 법'), row('태어난 날', '2027년 ' + md(t), '1일째'),
      ...[['삼칠일', 21], ['오십일', 50], ['**백일**', 100], ['이백일', 200], ['삼백일', 300]].map(([n, k]) => row(n, '2027년 ' + md(t + (k - 1) * DAY), '태어난 날 + ' + (k - 1) + '일')),
      row('**첫돌**', '2028년 ' + md(utc(2028, 1, 1)), '다음 해 같은 날짜')];
  },
});

// 2027년 결혼 길일표, 무춘년·쌍춘년 표 (2026-12-26 추가)
// 황도일: 절기 월지마다 청룡이 시작하는 일지가 정해져 있고, 거기서부터 열두 신이 차례로 돌아요.
const HWANGDO = { 0: '청룡', 1: '명당', 4: '금궤', 5: '천덕', 7: '옥당', 10: '사명' };
const CHEONGNYONG = [8, 10, 0, 2, 4, 6, 8, 10, 0, 2, 4, 6]; // 자월부터 해월까지
function weddingDays2027() {
  const list = [];
  for (let t = utc(2027, 1, 1); t < utc(2028, 1, 1); t += DAY) {
    const x = ymd(t);
    if (x.w % 6) continue;
    const s = E.compute({ year: x.y, month: x.m, day: x.d, hour: 12, minute: 0, gender: 'm', correction: false });
    const mb = s.pillars[2].branch, day = s.pillars[1];
    const god = HWANGDO[(day.branch - CHEONGNYONG[mb] + 12) % 12];
    const gun = (day.branch - mb + 12) % 12; // 건제 12신: 6 = 파, 11 = 폐
    const l = s.lunar;
    if (!god || gun === 6 || gun === 11 || [5, 14, 23].includes(l.day)) continue;
    list.push({ t, m: x.m, day, god, lunar: l, sonless: [9, 0].includes(l.day % 10), bad: (day.branch + 6) % 12 });
  }
  return list;
}
const wedRow = (from, to) => () => [row('날짜', '음력', '일진', '황도', '피할 띠·일지'), ...weddingDays2027().filter((d) => d.m >= from && d.m <= to)
  .map((d) => row('**' + md(d.t) + '**' + (d.sonless ? ' ★' : ''), d.lunar.month + '.' + d.lunar.day, E.pillarName(d.day), d.god, E.ANIMALS[d.bad] + '띠, 일지 ' + E.BRANCHES[d.bad]))];
Object.assign(AUTO, {
  wed2027a: wedRow(1, 3), wed2027b: wedRow(4, 6), wed2027c: wedRow(7, 9), wed2027d: wedRow(10, 12),
  wedexample: () => {
    const NO = { 3: '신랑의 띠(닭)와 충', 2: '신랑의 일지(신)와 충', 5: '신부의 띠(돼지)와 충', 10: '신부의 일지(진)와 충' };
    return [row('날짜', '일진', '판단'), ...weddingDays2027().filter((d) => d.m >= 9 && d.m <= 11)
      .map((d) => row(md(d.t) + (d.sonless ? ' ★' : ''), E.pillarName(d.day), NO[d.day.branch] ? '제외: ' + NO[d.day.branch] : '**가능**' + (d.lunar.month === 9 ? ' (대리월)' : '')))];
  },
  daeri2027: () => [row('신부의 띠', '대리월 (음력)', '2027년 양력으로'), ...[
    ['쥐띠, 말띠', 6, 12], ['소띠, 양띠', 5, 11], ['호랑이띠, 원숭이띠', 2, 8], ['토끼띠, 닭띠', 1, 7], ['용띠, 개띠', 4, 10], ['뱀띠, 돼지띠', 3, 9],
  ].map(([n, a, b]) => {
    const range = (m) => {
      const e = m === 12 ? fromLunar(2028, 1, 1) : fromLunar(2027, m + 1, 1);
      const p = ymd(fromLunar(2027, m, 1)), q = ymd(e - DAY);
      return p.m + '.' + p.d + ' ~ ' + (q.y > 2027 && p.y === 2027 ? '2028.' : '') + q.m + '.' + q.d;
    };
    return row('**' + n + '**', a + '월, ' + b + '월', range(a) + ' / ' + range(b));
  })],
  springs: () => {
    const rows = [row('음력 해', '들어 있는 입춘', '부르는 이름')];
    for (let y = 2023; y <= 2034; y++) {
      const a = fromLunar(y, 1, 1), b = fromLunar(y + 1, 1, 1);
      const got = [y, y + 1].map((k) => { const d = kst(E.termInYear(315, k)); return utc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }).filter((t) => t >= a && t < b);
      const g = E.ganzhi((y - 4) % 60);
      rows.push(row('**' + y + '년 ' + E.pillarName(g) + '년**', got.map((t) => { const x = ymd(t); return x.y + '.' + x.m + '.' + x.d; }).join(', ') || '없음', ['무춘년', '보통 해', '쌍춘년'][got.length]));
    }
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
<meta property="og:site_name" content="복도령의 사주카페">
<meta property="og:image" content="${SITE_URL}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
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
  <p>사이트의 사주 풀이는 명리학 이론을 바탕으로 운영자가 직접 쓴 주관적인 해석이에요. 재미와 참고로만 봐 주시고, 중요한 결정은 스스로 판단해 주세요.</p>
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
    desc: `만세력 읽는 법, 일간, 오행, 십성, 격국, 용신, 대운, 60일주, 궁합, 신살, 2027년 삼재와 생활 속 날짜 정보까지 사주 명리의 기초와 풀이를 예시와 조견표로 설명하는 글 ${posts.length}편입니다.`,
    url: `${SITE_URL}/guide/`, type: 'website',
    body: `<section class="guide-head"><h1>사주 공부</h1>
<p class="lede">사주 풀이에 나오는 용어와 원리를 예시와 조견표로 설명합니다. 처음이라면 '사주 기초'부터 차례로 읽으시면 됩니다.</p></section>
${CATS.map((c) => `<h2 class="section-title">${c}</h2>\n${cards(posts.filter((p) => p.cat === c))}`).join('\n')}`,
  }), 'utf8');

  return posts;
};

if (require.main === module) console.log(module.exports('https://bokdoryeong.com').map((p) => p.slug).join('\n'));
