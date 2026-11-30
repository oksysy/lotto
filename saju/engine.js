/*
 * 복도령 만세력 엔진
 * - 절기: 태양 겉보기 황경 계산 (Meeus, Astronomical Algorithms)
 * - 음력: 합삭 계산 + 한국 표준시 기준 날짜 + 중기 규칙(윤달)
 * - 사주: 입춘 기준 연주, 절기 기준 월주, 일주(율리우스일), 시주
 * 브라우저와 Node 양쪽에서 쓸 수 있어요.
 */
(function (root) {
  'use strict';

  const STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  const STEMS_H = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  const BRANCHES_H = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  const ELEMENTS = ['목', '화', '토', '금', '수'];
  const ELEMENTS_H = ['木', '火', '土', '金', '水'];
  const STEM_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  // 지장간 (여기, 중기, 정기 순서. 마지막이 정기)
  const HIDDEN = [[8, 9], [9, 7, 5], [4, 2, 0], [0, 1], [1, 9, 4], [4, 6, 2], [2, 5, 3], [3, 1, 5], [4, 8, 6], [6, 7], [7, 3, 4], [4, 0, 8]];
  const TEN_GODS = [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']];
  const GOD_GROUPS = ['비겁', '식상', '재성', '관성', '인성'];
  const STAGES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  const STAGE_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
  const SOLAR_TERMS = ['춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로',
    '추분', '한로', '상강', '입동', '소설', '대설', '동지', '소한', '대한', '입춘', '우수', '경칩'];

  const D2R = Math.PI / 180;
  const mod = (a, n) => ((a % n) + n) % n;
  const sin = (deg) => Math.sin(deg * D2R);
  const cos = (deg) => Math.cos(deg * D2R);

  /* ---------- 날짜 계산 ---------- */
  function toJD(y, m, d, h = 0, mi = 0) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5 + (h + mi / 60) / 24;
  }
  // 율리우스 적일(정수) -> 그레고리력
  function fromJDN(jdn) {
    const a = jdn + 32044;
    const b = Math.floor((4 * a + 3) / 146097);
    const c = a - Math.floor(146097 * b / 4);
    const d = Math.floor((4 * c + 3) / 1461);
    const e = c - Math.floor(1461 * d / 4);
    const m = Math.floor((5 * e + 2) / 153);
    return {
      year: 100 * b + d - 4800 + Math.floor(m / 10),
      month: m + 3 - 12 * Math.floor(m / 10),
      day: e - Math.floor((153 * m + 2) / 5) + 1,
    };
  }
  const jdnOf = (y, m, d) => Math.floor(toJD(y, m, d, 12));

  // 지구 자전 보정(ΔT, 초) - Espenak & Meeus 근사식
  function deltaT(year) {
    let t;
    if (year < 1900) { t = (year - 1820) / 100; return -20 + 32 * t * t; }
    if (year < 1920) { t = year - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
    if (year < 1941) { t = year - 1920; return 21.2 + 0.84493 * t - 0.0761 * t ** 2 + 0.0020936 * t ** 3; }
    if (year < 1961) { t = year - 1950; return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547; }
    if (year < 1986) { t = year - 1975; return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718; }
    if (year < 2005) { t = year - 2000; return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
    if (year < 2050) { t = year - 2000; return 62.92 + 0.32217 * t + 0.005589 * t ** 2; }
    return -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
  }
  const yearOfJD = (jd) => 2000 + (jd - 2451545) / 365.25;
  const ttToUt = (jde) => jde - deltaT(yearOfJD(jde)) / 86400;
  const utToTt = (jd) => jd + deltaT(yearOfJD(jd)) / 86400;

  /* ---------- 태양 황경 ---------- */
  function sunLongitude(jde) {
    const T = (jde - 2451545) / 36525;
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M)
      + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
    const omega = 125.04 - 1934.136 * T;
    // 장동과 광행차 보정을 더한 겉보기 황경
    const e = 0.016708634 - 0.000042037 * T;
    const v = M + C;
    const R = (1.000001018 * (1 - e * e)) / (1 + e * cos(v));
    const dPsi = -17.2 * sin(omega) - 1.32 * sin(2 * L0) - 0.23 * sin(2 * (218.3165 + 481267.8813 * T)) + 0.21 * sin(2 * omega);
    const aberration = -20.4898 / R;
    return mod(L0 + C + (dPsi + aberration) / 3600, 360);
  }
  // 황경이 target 도가 되는 순간 (UT 율리우스일). 기준 시각 근처에서 찾아요.
  function solarTermJD(target, nearJD) {
    let jde = utToTt(nearJD);
    for (let i = 0; i < 12; i++) {
      const diff = mod(target - sunLongitude(jde) + 180, 360) - 180;
      jde += diff * 365.2422 / 360;
      if (Math.abs(diff) < 1e-7) break;
    }
    return ttToUt(jde);
  }
  // 정밀 절기 표 (1900~2100년). 범위 밖은 위 공식으로 계산해요.
  const TERMS = typeof module !== 'undefined' && module.exports ? require('./terms.js') : root.SajuTerms;
  let termRows = null;
  function tableTerm(target, year) {
    if (!TERMS || year < TERMS.start) return null;
    if (!termRows) termRows = TERMS.rows.split('|').map((r) => r.split(',').map((v) => parseInt(v, 36)));
    const row = termRows[year - TERMS.start];
    const t = mod(target, 360);
    if (!row || t % 15 !== 0) return null;
    return toJD(year, 1, 1) + row[mod(t - 285, 360) / 15] / 1440;
  }
  // 그 해(양력) 안에 있는 절기 순간
  function termInYear(target, year) {
    const exact = tableTerm(target, year);
    if (exact !== null) return exact;
    // 춘분(0도)이 3월 20일 무렵이므로 대략적인 날짜를 먼저 잡아요
    const approxDays = mod(target, 360) / 360 * 365.2422;
    let near = toJD(year, 3, 20) + approxDays;
    if (near > toJD(year + 1, 1, 1)) near -= 365.2422;
    return solarTermJD(target, near);
  }
  // 어떤 순간과 가장 가까운 해당 절기
  function termNear(target, nearJD) {
    const y = Math.round(yearOfJD(nearJD));
    let best = null;
    for (const yy of [y - 1, y, y + 1]) {
      const t = termInYear(target, yy);
      if (best === null || Math.abs(t - nearJD) < Math.abs(best - nearJD)) best = t;
    }
    return best;
  }
  // 태어난 순간이 속한 절기 달: 0 = 인월(입춘~경칩), 1 = 묘월 ...
  function monthIndexAt(jdUT) {
    let mi = Math.floor(mod(sunLongitude(utToTt(jdUT)) - 315, 360) / 30);
    const start = (i) => termNear(315 + 30 * i, jdUT + (i - mi) * 30.4);
    if (jdUT < start(mi)) mi -= 1;
    else if (jdUT >= start(mi + 1)) mi += 1;
    return { mi: mod(mi, 12), start: start(mi), next: start(mi + 1) };
  }

  /* ---------- 합삭(초하루) ---------- */
  function newMoonJDE(k) {
    const T = k / 1236.85;
    const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    const M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3;
    const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4;
    const F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4;
    const Om = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;
    jde += -0.4072 * sin(Mp) + 0.17241 * E * sin(M) + 0.01608 * sin(2 * Mp) + 0.01039 * sin(2 * F)
      + 0.00739 * E * sin(Mp - M) - 0.00514 * E * sin(Mp + M) + 0.00208 * E * E * sin(2 * M)
      - 0.00111 * sin(Mp - 2 * F) - 0.00057 * sin(Mp + 2 * F) + 0.00056 * E * sin(2 * Mp + M)
      - 0.00042 * sin(3 * Mp) + 0.00042 * E * sin(M + 2 * F) + 0.00038 * E * sin(M - 2 * F)
      - 0.00024 * E * sin(2 * Mp - M) - 0.00017 * sin(Om) - 0.00007 * sin(Mp + 2 * M)
      + 0.00004 * sin(2 * Mp - 2 * F) + 0.00004 * sin(3 * M) + 0.00003 * sin(Mp + M - 2 * F)
      + 0.00003 * sin(2 * Mp + 2 * F) - 0.00003 * sin(Mp + M + 2 * F) + 0.00003 * sin(Mp - M + 2 * F)
      - 0.00002 * sin(Mp - M - 2 * F) - 0.00002 * sin(3 * Mp + M) + 0.00002 * sin(4 * Mp);
    const A = [
      [299.77 + 0.107408 * k - 0.009173 * T2, 0.000325], [251.88 + 0.016321 * k, 0.000165],
      [251.83 + 26.651886 * k, 0.000164], [349.42 + 36.412478 * k, 0.000126], [84.66 + 18.206239 * k, 0.00011],
      [141.74 + 53.303771 * k, 0.000062], [207.14 + 2.453732 * k, 0.00006], [154.84 + 7.30686 * k, 0.000056],
      [34.52 + 27.261239 * k, 0.000047], [207.19 + 0.121824 * k, 0.000042], [291.34 + 1.844379 * k, 0.00004],
      [161.72 + 24.198154 * k, 0.000037], [239.56 + 25.513099 * k, 0.000035], [331.55 + 3.592518 * k, 0.000023],
    ];
    for (const [arg, c] of A) jde += c * sin(arg);
    return jde;
  }
  const newMoonJD = (k) => ttToUt(newMoonJDE(k));

  /* ---------- 한국 시간 ---------- */
  // 한국 표준시 (분). 서머타임은 뺀 값이에요.
  function koreaStdOffset(y, m, d) {
    const n = y * 10000 + m * 100 + d;
    if (n < 19080401) return 508; // 서울 지방평균시 (약 8시간 28분)
    if (n < 19120101) return 510;
    if (n < 19540321) return 540;
    if (n < 19610810) return 510;
    return 540;
  }
  // 과거 한국 서머타임 기간 (시계를 1시간 앞당긴 기간)
  const DST = [
    [19480601, 19480913], [19490403, 19490911], [19500401, 19500910], [19510506, 19510909],
    [19550505, 19550909], [19560520, 19560930], [19570505, 19570922], [19580504, 19580921],
    [19590503, 19590920], [19600501, 19600918], [19870510, 19871011], [19880508, 19881009],
  ];
  function isKoreaDST(y, m, d) {
    const n = y * 10000 + m * 100 + d;
    return DST.some(([a, b]) => n >= a && n < b);
  }
  // 어떤 순간(UT)이 한국 날짜로 며칠인지 (율리우스 적일)
  function koreaDayOf(jdUT) {
    const g = fromJDN(Math.floor(jdUT + 0.5));
    const off = koreaStdOffset(g.year, g.month, g.day);
    return Math.floor(jdUT + off / 1440 + 0.5);
  }

  /* ---------- 음력 ---------- */
  function newMoonOnOrBefore(day) {
    let k = Math.floor((day - 2451550.1) / 29.530588861);
    while (koreaDayOf(newMoonJD(k)) > day) k--;
    while (koreaDayOf(newMoonJD(k + 1)) <= day) k++;
    return k;
  }
  const cycleCache = new Map();
  // year: 동짓달(11월)부터 다음 동짓달 전까지의 음력 달 목록. 앞쪽 11, 12월은 전년도 음력이에요.
  function lunarCycle(year) {
    if (cycleCache.has(year)) return cycleCache.get(year);
    const ws1 = koreaDayOf(termInYear(270, year - 1));
    const ws2 = koreaDayOf(termInYear(270, year));
    const k0 = newMoonOnOrBefore(ws1);
    const k1 = newMoonOnOrBefore(ws2);
    const starts = [];
    for (let k = k0; k <= k1 + 1; k++) starts.push(koreaDayOf(newMoonJD(k)));
    const count = k1 - k0; // 동짓달부터 다음 동짓달 전까지 달 수
    const zhongqi = [];
    // 중기: 동지(전년 12월)부터 다음 동지까지 13개
    for (let i = 0; i <= 12; i++) zhongqi.push(koreaDayOf(termInYear(mod(270 + 30 * i, 360), i === 0 ? year - 1 : year)));
    const hasZhongqi = (i) => zhongqi.some((z) => z >= starts[i] && z < starts[i + 1]);
    const months = [];
    let num = 11, leapUsed = false, reachedFirst = false;
    for (let i = 0; i < count; i++) {
      let leap = false;
      if (i > 0) {
        if (count === 13 && !leapUsed && !hasZhongqi(i)) { leap = true; leapUsed = true; }
        else num = num % 12 + 1;
      }
      if (num === 1 && !leap) reachedFirst = true;
      months.push({ start: starts[i], end: starts[i + 1], num, leap, year: reachedFirst ? year : year - 1 });
    }
    const result = { months, start: starts[0], end: starts[count] };
    cycleCache.set(year, result);
    return result;
  }
  function solarToLunar(y, m, d) {
    const day = jdnOf(y, m, d);
    for (const cy of [y, y + 1, y - 1]) {
      const c = lunarCycle(cy);
      if (day >= c.start && day < c.end) {
        const mo = c.months.find((x) => day >= x.start && day < x.end);
        return { year: mo.year, month: mo.num, day: day - mo.start + 1, leap: mo.leap, monthDays: mo.end - mo.start };
      }
    }
    throw new Error('음력 변환 범위를 벗어났어요.');
  }
  function lunarToSolar(ly, lm, ld, leap = false) {
    for (const cy of [ly, ly + 1]) {
      const mo = lunarCycle(cy).months.find((x) => x.year === ly && x.num === lm && x.leap === !!leap);
      if (mo) {
        if (ld < 1 || ld > mo.end - mo.start) throw new Error(`음력 ${ly}년 ${leap ? '윤' : ''}${lm}월은 ${mo.end - mo.start}일까지 있어요.`);
        return fromJDN(mo.start + ld - 1);
      }
    }
    throw new Error(leap ? `음력 ${ly}년에는 윤${lm}월이 없어요.` : '날짜를 확인해 주세요.');
  }
  function leapMonthOf(ly) {
    for (const cy of [ly, ly + 1]) {
      const mo = lunarCycle(cy).months.find((x) => x.year === ly && x.leap);
      if (mo) return mo.num;
    }
    return 0;
  }

  /* ---------- 간지 ---------- */
  const ganzhi = (idx) => ({ idx, stem: idx % 10, branch: idx % 12 });
  const pillarName = (p) => STEMS[p.stem] + BRANCHES[p.branch];
  const pillarHanja = (p) => STEMS_H[p.stem] + BRANCHES_H[p.branch];
  // 60갑자 번호 (천간, 지지 -> 0~59)
  const sexagenary = (s, b) => mod(6 * s - 5 * b, 60);

  function tenGod(dayStem, stem) {
    const rel = mod(STEM_EL[stem] - STEM_EL[dayStem], 5);
    return TEN_GODS[rel][dayStem % 2 === stem % 2 ? 0 : 1];
  }
  const godGroup = (dayStem, stem) => mod(STEM_EL[stem] - STEM_EL[dayStem], 5);
  function stage(stem, branch) {
    const s = STAGE_START[stem];
    return STAGES[stem % 2 === 0 ? mod(branch - s, 12) : mod(s - branch, 12)];
  }

  /* ---------- 사주 계산 ---------- */
  const CITIES = {
    seoul: ['서울', 126.98], incheon: ['인천', 126.71], suwon: ['수원·경기', 127.03], chuncheon: ['춘천', 127.73],
    gangneung: ['강릉', 128.9], daejeon: ['대전', 127.38], cheongju: ['청주', 127.49], jeonju: ['전주', 127.15],
    gwangju: ['광주', 126.85], daegu: ['대구', 128.6], ulsan: ['울산', 129.31], busan: ['부산', 129.08],
    changwon: ['창원', 128.68], jeju: ['제주', 126.53],
  };

  function compute(input) {
    let { year, month, day } = input;
    const timeKnown = input.timeKnown !== false;
    const hour = timeKnown ? input.hour : 12;
    const minute = timeKnown ? input.minute || 0 : 0;
    let lunar;
    if (input.calendar === 'lunar') {
      lunar = { year, month, day, leap: !!input.leap };
      ({ year, month, day } = lunarToSolar(year, month, day, input.leap));
    } else {
      lunar = solarToLunar(year, month, day);
    }
    const dst = isKoreaDST(year, month, day);
    const clockOffset = koreaStdOffset(year, month, day) + (dst ? 60 : 0);
    const jdUT = toJD(year, month, day, hour, minute) - clockOffset / 1440;
    const city = CITIES[input.city] || CITIES.seoul;
    const correct = input.correction !== false;
    const localJD = correct ? jdUT + (city[1] * 4) / 1440 : jdUT + 540 / 1440;
    const correctionMin = Math.round((localJD - jdUT) * 1440 - clockOffset);

    // 연주: 입춘 기준
    const lichun = termInYear(315, year);
    const pYear = jdUT < lichun ? year - 1 : year;
    const yearP = ganzhi(mod(pYear - 4, 60));

    // 월주: 절기 기준
    const monthInfo = monthIndexAt(jdUT);
    const mi = monthInfo.mi; // 0 = 인월
    const monthP = ganzhi(sexagenary(mod((yearP.stem % 5) * 2 + 2 + mi, 10), mod(mi + 2, 12)));

    // 일주와 시주 (분 단위로 반올림해서 정각 계산 오차를 막아요)
    const localMin = Math.round((localJD + 0.5) * 1440);
    let dayJDN = Math.floor(localMin / 1440);
    const localHour = mod(localMin, 1440) / 60;
    const lateZi = timeKnown && localHour >= 23;
    const yaJasi = !!input.yaJasi;
    if (lateZi && !yaJasi) dayJDN += 1;
    const dayP = ganzhi(mod(dayJDN + 49, 60));
    let hourP = null;
    if (timeKnown) {
      const hb = Math.floor((localHour + 1) / 2) % 12;
      const baseStem = lateZi && yaJasi ? (dayP.stem + 1) % 10 : dayP.stem;
      hourP = ganzhi(sexagenary(mod((baseStem % 5) * 2 + hb, 10), hb));
    }

    // 대운
    const forward = (yearP.stem % 2 === 0) === (input.gender === 'm');
    const termJD = forward ? monthInfo.next : monthInfo.start;
    const days = Math.abs(termJD - jdUT);
    const startYears = days / 3;
    const daewoonNum = Math.max(1, Math.min(10, Math.round(startYears)));
    const birthMonthIdx = monthP.idx;
    const daewoon = [];
    for (let i = 1; i <= 10; i++) {
      const p = ganzhi(mod(birthMonthIdx + (forward ? i : -i), 60));
      const age = daewoonNum + (i - 1) * 10;
      daewoon.push({ ...p, age, fromYear: year + age, toYear: year + age + 9 });
    }

    const pillars = [hourP, dayP, monthP, yearP]; // 시, 일, 월, 연 순서 (오른쪽에서 왼쪽으로 읽어요)
    return analyze({
      input: { ...input, year, month, day, hour: timeKnown ? hour : null, minute: timeKnown ? minute : null },
      solar: { year, month, day },
      lunar,
      timeKnown,
      dst,
      city: city[0],
      correctionMin: correct ? correctionMin : 0,
      pillars,
      forward,
      daewoonNum,
      daewoon,
      lateZi,
    });
  }

  /* ---------- 분석 ---------- */
  const SIX_HARMONY = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
  const WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];
  const pairIn = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const isClash = (a, b) => mod(a - b, 12) === 6;
  const TRINE_EL = [4, 3, 1, 0]; // 삼합 오행: b%4 = 0 수(신자진), 1 금(사유축), 2 화(인오술), 3 목(해묘미)
  function branchRelations(a, b) {
    const r = [];
    if (pairIn(SIX_HARMONY, a, b)) r.push('육합');
    if (a !== b && a % 4 === b % 4) r.push('삼합');
    if (isClash(a, b)) r.push('충');
    if (pairIn(WONJIN, a, b)) r.push('원진');
    const penalty = [[2, 5], [5, 8], [2, 8], [1, 10], [10, 7], [1, 7], [0, 3]];
    if (pairIn(penalty, a, b) || (a === b && [4, 6, 9, 11].includes(a))) r.push('형');
    return r;
  }

  function analyze(base) {
    const P = base.pillars;
    const day = P[1];
    const ds = day.stem;
    const dEl = STEM_EL[ds];
    const labels = ['시주', '일주', '월주', '연주'];
    const cells = P.map((p, i) => p && ({
      label: labels[i],
      ...p,
      name: pillarName(p),
      hanja: pillarHanja(p),
      stemGod: i === 1 ? '일간' : tenGod(ds, p.stem),
      branchGod: tenGod(ds, HIDDEN[p.branch][HIDDEN[p.branch].length - 1]),
      hidden: HIDDEN[p.branch].map((s) => ({ stem: s, god: tenGod(ds, s) })),
      stage: stage(ds, p.branch),
    }));

    // 오행 개수 (여덟 글자)
    const elements = [0, 0, 0, 0, 0];
    const groups = [0, 0, 0, 0, 0];
    P.forEach((p, i) => {
      if (!p) return;
      elements[STEM_EL[p.stem]]++;
      elements[BRANCH_EL[p.branch]]++;
      if (i !== 1) groups[godGroup(ds, p.stem)]++;
      groups[mod(BRANCH_EL[p.branch] - dEl, 5)]++;
    });

    // 신강 / 신약 (위치별 가중치)
    const weights = [
      [P[0], 'stem', 10], [P[0], 'branch', 10], [P[1], 'branch', 15],
      [P[2], 'stem', 10], [P[2], 'branch', 30], [P[3], 'stem', 10], [P[3], 'branch', 10],
    ];
    let support = 0, total = 0;
    for (const [p, part, w] of weights) {
      if (!p) continue;
      const el = part === 'stem' ? STEM_EL[p.stem] : BRANCH_EL[p.branch];
      const g = mod(el - dEl, 5);
      total += w;
      if (g === 0 || g === 4) support += w;
    }
    const score = Math.round((support / total) * 100);
    const strengthLevel = score < 25 ? 0 : score < 42 ? 1 : score <= 58 ? 2 : score <= 75 ? 3 : 4;
    const STRENGTH_NAMES = ['극신약', '신약', '중화', '신강', '극신강'];

    // 용신 (억부 + 조후)
    const elOf = (g) => mod(dEl + g, 5);
    let yongsin;
    if (strengthLevel <= 1) {
      yongsin = elements[elOf(4)] <= elements[elOf(0)] ? elOf(4) : elOf(0);
    } else if (strengthLevel >= 3) {
      const cand = [1, 2, 3].map(elOf);
      yongsin = cand.reduce((a, b) => (elements[b] < elements[a] ? b : a));
    } else {
      yongsin = elements.indexOf(Math.min(...elements));
    }
    const mb = P[2].branch;
    const season = [11, 0, 1].includes(mb) ? 'winter' : [5, 6, 7].includes(mb) ? 'summer' : [2, 3, 4].includes(mb) ? 'spring' : 'autumn';
    const johu = season === 'winter' ? 1 : season === 'summer' ? 4 : null;

    // 신살
    const branches = P.filter(Boolean).map((p) => p.branch);
    const yb = P[3].branch, db = day.branch;
    const groupOf = (b) => b % 4;
    const DOHWA = [9, 6, 3, 0], YEOKMA = [2, 11, 8, 5], HWAGAE = [4, 1, 10, 7];
    const hasFrom = (table) => [yb, db].some((src) => branches.some((b, i) => b === table[groupOf(src)]));
    const CHEONEUL = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [5, 3], [5, 3]];
    const MUNCHANG = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];
    const YANGIN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
    const dayIdx = day.idx;
    const sinsal = [];
    if (hasFrom(DOHWA)) sinsal.push('도화살');
    if (hasFrom(YEOKMA)) sinsal.push('역마살');
    if (hasFrom(HWAGAE)) sinsal.push('화개살');
    if (branches.some((b) => CHEONEUL[ds].includes(b))) sinsal.push('천을귀인');
    if (branches.includes(MUNCHANG[ds])) sinsal.push('문창귀인');
    if (YANGIN[ds] !== undefined && branches.includes(YANGIN[ds])) sinsal.push('양인');
    if ([16, 46, 28, 58, 34].includes(dayIdx)) sinsal.push('괴강살');
    const BAEKHO = [40, 31, 22, 13, 4, 58, 49];
    if (P.some((p) => p && BAEKHO.includes(p.idx))) sinsal.push('백호살');

    // 원국 안의 지지 관계
    const relations = [];
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      if (!P[i] || !P[j]) continue;
      for (const r of branchRelations(P[i].branch, P[j].branch)) relations.push({ a: i, b: j, type: r });
    }

    return {
      ...base,
      cells,
      dayStem: ds,
      dayElement: dEl,
      elements,
      groups,
      score,
      strengthLevel,
      strengthName: STRENGTH_NAMES[strengthLevel],
      yongsin,
      johu,
      season,
      sinsal,
      relations,
      zodiac: ANIMALS[P[3].branch],
    };
  }

  // 특정 해(세운)가 원국에 주는 영향
  function yearLuck(saju, y) {
    const p = ganzhi(mod(y - 4, 60));
    const ds = saju.dayStem;
    const rel = [];
    saju.pillars.forEach((q, i) => {
      if (!q) return;
      for (const r of branchRelations(p.branch, q.branch)) rel.push({ with: i, type: r });
    });
    return {
      year: y,
      ...p,
      name: pillarName(p),
      hanja: pillarHanja(p),
      stemGod: tenGod(ds, p.stem),
      branchGod: tenGod(ds, HIDDEN[p.branch][HIDDEN[p.branch].length - 1]),
      stemGroup: godGroup(ds, p.stem),
      branchGroup: mod(BRANCH_EL[p.branch] - STEM_EL[ds], 5),
      relations: rel,
    };
  }

  const api = {
    STEMS, STEMS_H, BRANCHES, BRANCHES_H, ANIMALS, ELEMENTS, ELEMENTS_H, STEM_EL, BRANCH_EL, HIDDEN,
    TEN_GODS, GOD_GROUPS, STAGES, SOLAR_TERMS, CITIES,
    toJD, fromJDN, jdnOf, sunLongitude, solarTermJD, termInYear, newMoonJD, koreaDayOf, koreaStdOffset, isKoreaDST,
    solarToLunar, lunarToSolar, leapMonthOf, lunarCycle, ganzhi, pillarName, pillarHanja, tenGod, godGroup, stage,
    compute, yearLuck, branchRelations, utToTt,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SajuEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
