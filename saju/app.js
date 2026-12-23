/* 복도령의 사주카페 - 화면 만들기
 * 생년월일시는 주소의 # 뒷부분에만 담겨요. 이 부분은 서버로 전송되지 않아요.
 */
(function () {
  'use strict';
  const E = window.SajuEngine;
  const T = window.SajuTexts;
  const $ = (s, el = document) => el.querySelector(s);
  const THIS_YEAR = new Date().getFullYear();
  // 이 스크립트가 있는 saju 폴더와 사이트 맨 위 폴더의 주소. 사주 첫 화면(맨 위)과 saju 폴더 어디서든 링크가 맞게 해요.
  const SAJU = (document.currentScript && document.currentScript.src.replace(/[^/]*$/, '')) || '';
  const ROOT = SAJU ? new URL('../', SAJU).href : '../';
  const HOME = `${ROOT}index.html`;
  const LOTTO = `${ROOT}lotto/index.html`;

  const TOPICS = [
    { id: 'personality', title: '성격과 기질' },
    { id: 'wealth', title: '재물운' },
    { id: 'career', title: '직업과 적성' },
    { id: 'love', title: '연애와 결혼' },
    { id: 'health', title: '건강' },
    { id: 'year', title: `${THIS_YEAR}년 운세` },
    { id: 'daewoon', title: '대운 흐름' },
  ];

  /* ---------- 입력값 주고받기 ---------- */
  // prefix: 궁합처럼 두 사람을 한 주소에 담을 때 'a', 'b'를 붙여 구분해요
  function toHash(v, prefix = '') {
    const p = new URLSearchParams();
    const set = (k, val) => p.set(prefix + k, val);
    set('y', v.year); set('m', v.month); set('d', v.day);
    set('tk', v.timeKnown ? 1 : 0);
    if (v.timeKnown) { set('h', v.hour); set('mi', v.minute); }
    set('c', v.calendar === 'lunar' ? 'l' : 's');
    if (v.leap) set('lp', 1);
    set('g', v.gender);
    set('ct', v.city || 'seoul');
    if (v.yaJasi) set('yj', 1);
    if (v.correction === false) set('nc', 1);
    if (v.name) set('n', v.name);
    return '#' + p.toString();
  }
  function fromHash(hash = location.hash, prefix = '') {
    const p = new URLSearchParams(hash.replace(/^#/, ''));
    const get = (k) => p.get(prefix + k);
    const num = (k) => (p.has(prefix + k) ? Number(get(k)) : NaN);
    const v = {
      year: num('y'), month: num('m'), day: num('d'),
      timeKnown: get('tk') !== '0',
      hour: num('h'), minute: num('mi'),
      calendar: get('c') === 'l' ? 'lunar' : 'solar',
      leap: get('lp') === '1',
      gender: get('g') === 'f' ? 'f' : 'm',
      city: get('ct') || 'seoul',
      yaJasi: get('yj') === '1',
      correction: get('nc') !== '1',
      name: (get('n') || '').slice(0, 12),
    };
    if (!v.timeKnown) { v.hour = 12; v.minute = 0; }
    if ([v.year, v.month, v.day, v.hour, v.minute].some((x) => !Number.isFinite(x))) return null;
    return v;
  }
  function calc(v) {
    try { return E.compute(v); } catch (e) { return { error: e.message }; }
  }

  /* ---------- 작은 도우미 ---------- */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, val] of Object.entries(attrs)) {
      if (val == null || val === false) continue;
      if (k === 'class') node.className = val;
      else if (k === 'text') node.textContent = val;
      else node.setAttribute(k, val === true ? '' : val);
    }
    for (const c of children.flat()) if (c != null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(c));
    return node;
  }
  const para = (text, cls) => el('p', { class: cls }, text);
  const elName = (i) => `${E.ELEMENTS[i]}(${E.ELEMENTS_H[i]})`;
  const who = (v) => (v.name ? `${v.name}님` : '당신');
  // 받침에 따라 조사를 붙여요. 보이는 글자(display)와 받침을 볼 글자(word)를 따로 줄 수 있어요.
  const particle = (word, a, b, display = word) => {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    return display + (code >= 0 && code % 28 ? a : b);
  };
  const elWith = (i, a, b) => particle(E.ELEMENTS[i], a, b, elName(i));
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = el('div', { class: 'toast', role: 'status' }); document.body.append(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  /* ---------- 공통 분석 값 ---------- */
  function godCount(s, names) {
    let n = 0;
    s.cells.forEach((c, i) => {
      if (!c) return;
      if (i !== 1 && names.includes(c.stemGod)) n++;
      if (names.includes(c.branchGod)) n++;
    });
    return n;
  }
  const topGroup = (s) => s.groups.indexOf(Math.max(...s.groups));
  function currentDaewoon(s) {
    return s.daewoon.find((d) => THIS_YEAR >= d.fromYear && THIS_YEAR <= d.toYear) || null;
  }

  /* ---------- 사주 원국 ---------- */
  function birthChips(s, v) {
    const time = s.timeKnown ? ` ${String(v.hour).padStart(2, '0')}:${String(v.minute).padStart(2, '0')}` : '';
    const chips = [
      `양력 ${s.solar.year}년 ${s.solar.month}월 ${s.solar.day}일${time}`,
      `음력 ${s.lunar.year}년 ${s.lunar.leap ? '윤' : ''}${s.lunar.month}월 ${s.lunar.day}일`,
      v.gender === 'f' ? '여성' : '남성',
      `${s.zodiac}띠`,
    ];
    if (!s.timeKnown) chips.push('태어난 시간 모름');
    return chips.map((c) => el('span', { class: 'chip' }, c));
  }

  function chartTable(s) {
    const wrap = el('div', { class: 'chart', role: 'table', 'aria-label': '사주 원국' });
    s.cells.forEach((c, i) => {
      const col = el('div', { class: 'col', role: 'row' });
      col.append(el('div', { class: 'head' }, ['시주', '일주', '월주', '연주'][i]));
      if (!c) {
        col.append(el('div', { class: 'god' }, ''), el('div', { class: 'tile unknown' }, el('b', {}, '모름')),
          el('div', { class: 'tile unknown' }, el('b', {}, '모름')), el('div', { class: 'god' }, ''));
        wrap.append(col);
        return;
      }
      const tile = (hanja, ko, elIdx) => el('div', { class: `tile el-${elIdx}`, role: 'cell', 'aria-label': `${ko}, ${E.ELEMENTS[elIdx]}` },
        el('span', {}, el('b', {}, hanja)), el('small', {}, `${ko} ${E.ELEMENTS[elIdx]}`));
      col.append(
        el('div', { class: i === 1 ? 'god me' : 'god' }, c.stemGod),
        tile(E.STEMS_H[c.stem], E.STEMS[c.stem], E.STEM_EL[c.stem]),
        tile(E.BRANCHES_H[c.branch], E.BRANCHES[c.branch], E.BRANCH_EL[c.branch]),
        el('div', { class: 'god' }, c.branchGod),
        el('div', { class: 'hidden' }, '지장간', el('br'), c.hidden.map((h) => E.STEMS_H[h.stem]).join(' ')),
        el('div', { class: 'stage' }, c.stage),
      );
      wrap.append(col);
    });
    return wrap;
  }

  function elementBars(s) {
    const max = Math.max(...s.elements, 1);
    const colors = ['var(--wood)', 'var(--fire)', 'var(--earth)', 'var(--metal)', 'var(--water)'];
    return el('div', { class: 'bars', role: 'list', 'aria-label': '오행 분포' },
      s.elements.map((n, i) => el('div', { class: 'bar-row', role: 'listitem', 'aria-label': `${E.ELEMENTS[i]} ${n}개` },
        el('span', { class: 'name' }, E.ELEMENTS[i], el('span', {}, E.ELEMENTS_H[i])),
        el('span', { class: 'bar-track' }, Object.assign(el('span', { class: 'bar-fill' }), { style: `display:block;width:${(n / max) * 100}%;background:${colors[i]}` })),
        el('span', { class: 'count' }, `${n}개`))));
  }

  function elementSummary(s) {
    const out = [];
    const many = s.elements.map((n, i) => (n >= 3 ? i : -1)).filter((i) => i >= 0);
    const lack = s.elements.map((n, i) => (n === 0 ? i : -1)).filter((i) => i >= 0);
    if (!many.length && !lack.length) out.push('다섯 가지 기운이 고루 갖춰진 사주예요. 어느 한쪽으로 크게 치우치지 않아 균형 감각이 좋아요.');
    many.forEach((i) => out.push(T.elements[i].many));
    lack.forEach((i) => out.push(T.elements[i].lack));
    return out;
  }

  function strengthMeter(s) {
    return el('div', { class: 'meter', role: 'img', 'aria-label': `신강신약: ${s.strengthName} (나를 돕는 기운 ${s.score}%)` },
      el('div', { class: 'meter-track' }, [0, 1, 2, 3, 4].map((i) => el('span', { class: i === s.strengthLevel ? 'on' : '' }))),
      el('div', { class: 'meter-labels' }, T.strength.map((x, i) => el('span', { class: i === s.strengthLevel ? 'on' : '' }, x.name))));
  }

  function luckyBox(s) {
    const y = T.elements[s.yongsin];
    return el('dl', { class: 'lucky' },
      el('div', {}, el('dt', {}, '나에게 필요한 기운'), el('dd', {}, elName(s.yongsin))),
      el('div', {}, el('dt', {}, '행운의 색'), el('dd', {}, y.color)),
      el('div', {}, el('dt', {}, '행운의 방향'), el('dd', {}, y.direction)),
      el('div', {}, el('dt', {}, '행운의 숫자'), el('dd', {}, y.numbers.join(', '))));
  }

  function teaser(s, v, id) {
    const dm = T.dayMaster[s.dayStem];
    const jae = s.groups[2];
    switch (id) {
      case 'personality': return `${dm.name}(${dm.hanja}), ${dm.image}`;
      case 'wealth': return jae === 0 ? '재물이 실력을 따라오는 사주' : jae >= 3 ? '재물 기회가 많이 찾아오는 사주' : '차곡차곡 모으는 재물운';
      case 'career': return `어울리는 분야: ${T.groups[topGroup(s)].careers.slice(0, 2).join(', ')}`;
      case 'love': {
        const star = v.gender === 'f' ? 3 : 2;
        const n = s.groups[star];
        return n === 0 ? '인연을 스스로 찾아 나서는 사주' : n >= 3 ? '인기가 많아 선택이 중요한 사주' : '좋은 인연이 자연스럽게 닿는 사주';
      }
      case 'health': {
        const lack = s.elements.indexOf(Math.min(...s.elements));
        return `${E.ELEMENTS[lack]} 기운을 채우면 좋아요`;
      }
      case 'year': {
        const yl = E.yearLuck(s, THIS_YEAR);
        return `${yl.name}년, ${T.tenGods[yl.stemGod].keywords.slice(0, 2).join('과 ')}의 해`;
      }
      case 'daewoon': {
        const cur = currentDaewoon(s);
        return cur ? `지금은 ${E.pillarName(cur)} 대운, ${T.tenGods[E.tenGod(s.dayStem, cur.stem)].keywords[0]}의 시기` : '10년마다 바뀌는 운의 큰 흐름';
      }
      default: return '';
    }
  }

  function topicList(s, v, current) {
    const hash = toHash(v);
    return el('ul', { class: 'topics' }, TOPICS.map((t) => el('li', {},
      el('a', { href: `detail.html${hash}&t=${t.id}`, class: t.id === current ? 'current' : null, 'aria-current': t.id === current ? 'page' : null },
        el('b', {}, t.title), el('span', {}, teaser(s, v, t.id))))));
  }

  /* ---------- 입력 페이지 ---------- */
  function initForm() {
    const form = $('#sajuForm');
    const yearIn = $('#year'), monthSel = $('#month'), daySel = $('#day');
    for (let m = 1; m <= 12; m++) monthSel.append(el('option', { value: m }, `${m}월`));
    function fillDays() {
      const keep = daySel.value;
      daySel.replaceChildren(el('option', { value: '' }, '일'));
      for (let d = 1; d <= 31; d++) daySel.append(el('option', { value: d }, `${d}일`));
      if (keep) daySel.value = keep;
    }
    fillDays();
    const citySel = $('#city');
    for (const [k, [name]] of Object.entries(E.CITIES)) citySel.append(el('option', { value: k }, name));
    citySel.append(el('option', { value: 'seoul' }, '해외 또는 모름 (서울 기준)'));

    const leapWrap = $('#leapWrap');
    const timeIn = $('#time'), noTime = $('#noTime');
    form.addEventListener('change', () => {
      leapWrap.hidden = form.calendar.value !== 'lunar';
      timeIn.disabled = noTime.checked;
    });

    // 이전에 본 사주로 돌아왔을 때 값 채우기
    const prev = fromHash();
    if (prev) {
      $('#nameIn').value = prev.name;
      form.gender.value = prev.gender;
      form.calendar.value = prev.calendar;
      $('#leap').checked = prev.leap;
      yearIn.value = prev.year; monthSel.value = prev.month; daySel.value = prev.day;
      noTime.checked = !prev.timeKnown;
      if (prev.timeKnown) timeIn.value = `${String(prev.hour).padStart(2, '0')}:${String(prev.minute).padStart(2, '0')}`;
      citySel.value = prev.city;
      $('#yaJasi').checked = prev.yaJasi;
      $('#noCorrection').checked = !prev.correction;
      form.dispatchEvent(new Event('change'));
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const err = $('#formError');
      const year = Number(yearIn.value), month = Number(monthSel.value), day = Number(daySel.value);
      const v = {
        name: $('#nameIn').value.trim().slice(0, 12),
        gender: form.gender.value,
        calendar: form.calendar.value,
        leap: form.calendar.value === 'lunar' && $('#leap').checked,
        year, month, day,
        timeKnown: !noTime.checked,
        city: citySel.value,
        yaJasi: $('#yaJasi').checked,
        correction: !$('#noCorrection').checked,
      };
      if (!v.gender) { err.textContent = '성별을 골라 주세요.'; return; }
      if (!Number.isInteger(year) || year < 1920 || year > 2050) { err.textContent = '태어난 해를 1920년부터 2050년 사이로 적어 주세요.'; yearIn.focus(); return; }
      if (!month || !day) { err.textContent = '태어난 달과 날을 골라 주세요.'; return; }
      if (v.calendar === 'solar') {
        const g = E.fromJDN(E.jdnOf(year, month, day));
        if (g.month !== month) { err.textContent = `${year}년 ${month}월에는 ${day}일이 없어요.`; return; }
      }
      if (v.timeKnown) {
        if (!timeIn.value) { err.textContent = '태어난 시간을 적거나 "태어난 시간을 몰라요"를 골라 주세요.'; timeIn.focus(); return; }
        const [h, mi] = timeIn.value.split(':').map(Number);
        v.hour = h; v.minute = mi;
      } else { v.hour = 12; v.minute = 0; }
      const r = calc(v);
      if (r.error) { err.textContent = r.error; return; }
      err.textContent = '';
      location.href = `${SAJU}result.html${toHash(v)}`;
    });
  }

  /* ---------- 결과 페이지 ---------- */
  function showInvalid(root) {
    root.replaceChildren(el('div', { class: 'card' },
      el('h2', {}, '사주 정보를 찾을 수 없어요'),
      para('주소가 잘못되었거나 정보가 빠졌어요. 생년월일을 다시 입력해 주세요.'),
      el('a', { class: 'btn dark', href: HOME }, '생년월일 입력하기')));
  }

  function initResult() {
    const root = $('#result');
    const v = fromHash();
    const s = v && calc(v);
    if (!s || s.error) return showInvalid(root);
    const dm = T.dayMaster[s.dayStem];
    const st = T.strength[s.strengthLevel];
    document.title = `${who(v)}의 사주팔자 | 복도령의 사주카페`;

    $('#resultTitle').textContent = `${who(v)}의 사주팔자`;
    $('#person').replaceChildren(...birthChips(s, v));

    const parts = [];
    parts.push(el('section', { class: 'card', 'aria-labelledby': 'chartTitle' },
      el('h2', { id: 'chartTitle' }, '사주 원국'),
      chartTable(s),
      el('p', { class: 'chart-legend' }, `오른쪽부터 연주, 월주, 일주, 시주예요. 위 칸은 천간, 아래 칸은 지지이고, 일주의 천간(${dm.hanja})이 바로 ${who(v)}을 나타내요.`),
      s.correctionMin ? el('p', { class: 'note' }, `태어난 곳(${s.city})의 경도에 맞춰 시간을 ${Math.abs(s.correctionMin)}분 ${s.correctionMin < 0 ? '앞당겨' : '늦춰'} 계산했어요.${s.dst ? ' 서머타임 기간이라 1시간을 빼고 계산했어요.' : ''}`) : null,
      !s.timeKnown ? el('p', { class: 'note' }, '태어난 시간을 몰라 시주는 비워 두고 여섯 글자로 풀이했어요.') : null));

    parts.push(el('section', { class: 'card', 'aria-labelledby': 'dmTitle' },
      el('h2', { id: 'dmTitle' }, '복도령이 본 나의 본성'),
      el('div', { class: 'daymaster' },
        el('div', { class: `tile el-${E.STEM_EL[s.dayStem]}` }, el('b', {}, E.STEMS_H[s.dayStem])),
        el('div', {}, el('div', { class: 'title' }, `${dm.name}(${dm.hanja})`), el('div', { class: 'image' }, dm.image))),
      el('ul', { class: 'keywords' }, dm.keywords.map((k) => el('li', { class: 'chip' }, k))),
      para(dm.core),
      para(dm.strengths)));

    parts.push(el('section', { class: 'card', 'aria-labelledby': 'elTitle' },
      el('h2', { id: 'elTitle' }, '오행 분포'),
      elementBars(s),
      ...elementSummary(s).map((t) => para(t))));

    parts.push(el('section', { class: 'card', 'aria-labelledby': 'stTitle' },
      el('h2', { id: 'stTitle' }, `기운의 세기: ${st.name}`),
      strengthMeter(s),
      para(st.text),
      para(T.johu[s.season]),
      el('h3', {}, '나에게 힘이 되는 기운'),
      luckyBox(s),
      para(`${who(v)}에게는 ${elWith(s.yongsin, '이', '가')} 반가운 기운이에요. ${T.elements[s.yongsin].habit}처럼 이 기운을 가까이하면 일이 한결 수월하게 풀려요.`),
      el('p', {}, el('a', { class: 'link-arrowless', href: LOTTO }, `행운의 숫자 ${T.elements[s.yongsin].numbers.join(', ')}와 함께 복도령에게 로또 번호 점지받기`))));

    if (s.sinsal.length) {
      parts.push(el('section', { class: 'card', 'aria-labelledby': 'ssTitle' },
        el('h2', { id: 'ssTitle' }, '사주에 깃든 별'),
        el('ul', { class: 'sinsal' }, s.sinsal.map((n) => el('li', {}, el('b', {}, n), T.sinsal[n])))));
    }

    parts.push(el('h2', { class: 'section-title' }, '복도령의 상세 풀이'),
      para('항목을 고르면 복도령이 하나씩 자세히 풀어 드려요.', 'lede'),
      el('div', { style: 'margin-top:14px' }, topicList(s, v)));

    parts.push(el('h2', { class: 'section-title' }, '복도령에게 더 물어보기'),
      el('ul', { class: 'topics', style: 'margin-top:14px' },
        el('li', {}, el('a', { href: `today.html${toHash(v)}` }, el('b', {}, '오늘의 운세'), el('span', {}, '오늘 하루의 재물, 연애, 일, 건강을 별점으로 봐요'))),
        el('li', {}, el('a', { href: `gunghap.html${toHash(v, 'a')}` }, el('b', {}, '궁합 보기'), el('span', {}, '마음에 둔 사람과 나의 인연을 점수로 봐요')))));

    parts.push(el('div', { class: 'actions' },
      el('a', { class: 'btn', href: `${HOME}${toHash(v)}` }, '입력 정보 고치기'),
      Object.assign(el('button', { class: 'btn', type: 'button' }, '결과 공유하기'), { onclick: () => shareLink() })));

    root.replaceChildren(...parts);
  }

  // 휴대폰에서는 카카오톡 등으로 바로 보내는 공유 창을 열고, 안 되면 링크를 복사해요.
  async function shareLink() {
    if (navigator.share) {
      try { await navigator.share({ title: document.title, text: '복도령의 사주카페에서 본 결과예요. 한번 확인해 보세요!', url: location.href }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    copyLink();
  }

  async function copyLink() {
    try { await navigator.clipboard.writeText(location.href); }
    catch {
      const ta = el('textarea'); ta.value = location.href; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    toast('링크를 복사했어요');
  }

  /* ---------- 상세 페이지 ---------- */
  function section(title, ...nodes) {
    return el('section', { class: 'card' }, el('h2', {}, title), ...nodes);
  }

  const DETAIL = {
    personality(s, v) {
      const dm = T.dayMaster[s.dayStem];
      const top = topGroup(s);
      const out = [
        section(`${dm.name}(${dm.hanja})의 기질`,
          el('p', { class: 'say' }, `복도령이 보기에 ${who(v)}은 ${particle(dm.image, '을', '를')} 닮았어요.`),
          para(dm.core), el('h3', {}, '빛나는 점'), para(dm.strengths), el('h3', {}, '조심할 점'), para(dm.cautions)),
        section('사주에 가장 많은 기운',
          para(`${who(v)}의 사주에는 ${T.groups[top].full}(${T.groups[top].name}) 기운이 가장 많아요.`),
          para(`${T.groups[top].name}: ${T.groups[top].meaning}`, 'note'),
          para(T.groups[top].many),
          ...s.groups.map((n, i) => (n === 0 ? para(`${T.groups[i].name}: ${T.groups[i].none}`) : null)).filter(Boolean)),
        section(`기운의 세기: ${T.strength[s.strengthLevel].name}`, strengthMeter(s), para(T.strength[s.strengthLevel].text), para(T.johu[s.season])),
      ];
      const inner = s.sinsal.filter((n) => ['화개살', '괴강살', '양인', '문창귀인', '도화살'].includes(n));
      if (inner.length) out.push(section('성격에 영향을 주는 별', el('ul', { class: 'sinsal' }, inner.map((n) => el('li', {}, el('b', {}, n), T.sinsal[n])))));
      return out;
    },

    wealth(s, v) {
      const jae = s.groups[2], sik = s.groups[1], bi = s.groups[0];
      const pyeon = godCount(s, ['편재']), jeong = godCount(s, ['정재']);
      const strong = s.strengthLevel >= 3, weak = s.strengthLevel <= 1;
      const main = [];
      if (jae === 0) main.push(`${who(v)}의 사주에는 재성(재물의 별)이 겉으로 드러나 있지 않아요. 돈 자체를 좇기보다 실력과 명예를 쌓을 때 재물이 뒤따라오는 사주예요. 재성이 들어오는 해와 대운에 큰 기회가 찾아오니, 그때를 위해 준비해 두세요.`);
      else if (jae >= 3 && weak) main.push(`재성이 ${jae}개로 많은데 나를 돕는 기운은 약한 편이에요. 명리학에서는 이를 "재다신약"이라 해서, 돈이 될 기회는 많지만 혼자 다 감당하기 버거운 사주로 봐요. 욕심내서 일을 벌이기보다 믿을 수 있는 사람과 힘을 합치고, 자격과 실력을 먼저 키우면 큰 재물을 담을 그릇이 돼요.`);
      else if (jae >= 1 && strong) main.push(`재성이 ${jae}개 있고 나를 돕는 기운도 강해서, 재물을 다룰 힘이 충분한 사주예요. 명리학에서는 "신강재왕"을 좋은 재물 구조로 봐요. 적극적으로 기회를 잡고 사업이나 투자로 재물을 불려 갈 수 있어요.`);
      else if (jae >= 1 && weak) main.push(`재성이 ${jae}개 있지만 나를 돕는 기운이 약한 편이라, 한 번에 크게 버는 것보다 안정적인 수입을 꾸준히 모으는 방식이 잘 맞아요. 무리한 투자보다 저축과 실력 쌓기가 결국 더 큰 재물을 만들어요.`);
      else main.push(`재성이 ${jae}개 있고 기운의 균형도 좋아서, 들어오는 만큼 지킬 줄 아는 안정된 재물운이에요. 꾸준히 관리하면 재산이 조금씩 확실하게 불어나요.`);

      const extra = [];
      if (pyeon > jeong) extra.push('편재가 정재보다 많아 월급처럼 정해진 돈보다 사업, 영업, 투자처럼 크게 움직이는 돈과 인연이 있어요. 기회를 보는 눈이 좋은 대신 씀씀이도 커지기 쉬우니 지출 관리가 중요해요.');
      else if (jeong > pyeon) extra.push('정재가 편재보다 많아 성실하게 일한 만큼 쌓이는 안정된 재물과 인연이 깊어요. 월급, 저축, 꾸준한 수입이 재산의 기둥이 돼요.');
      if (sik >= 1 && jae >= 1) extra.push('식상(재능)과 재성(재물)이 함께 있어 "식상생재"의 구조를 갖췄어요. 내 재능과 기술이 그대로 돈이 되는 사주라, 잘하는 일을 수익으로 연결하는 데 집중하면 좋아요.');
      else if (sik >= 1 && jae === 0) extra.push('식상(재능)이 있어 재능을 꾸준히 갈고닦으면 그것이 재물로 바뀌는 때가 와요.');
      if (bi >= 3) extra.push(`비겁(나와 같은 기운)이 ${bi}개로 많아요. 명리학에서는 "군겁쟁재"라 해서 재물을 두고 경쟁자가 생기기 쉬운 구조로 봐요. 동업, 보증, 돈을 빌려주는 일은 특히 신중하게 하세요.`);

      const ys = T.elements[s.yongsin];
      const goodYears = [];
      for (let y = THIS_YEAR; y < THIS_YEAR + 10; y++) {
        const yl = E.yearLuck(s, y);
        if (yl.stemGroup === 2 || yl.branchGroup === 2) goodYears.push(`${y}년(${yl.name})`);
      }
      return [
        section('타고난 재물의 그릇', el('p', { class: 'say' }, `복도령이 ${who(v)}의 재물 창고를 살펴봤어요.`), ...main.map((t) => para(t)), ...extra.map((t) => para(t))),
        section('재물이 들어오는 때',
          goodYears.length ? para(`앞으로 10년 중 재성의 기운이 들어오는 해는 ${goodYears.join(', ')}이에요. 이 시기에 새로운 수입원이나 재테크를 시작하면 좋아요.`) : para('앞으로 10년은 재성의 기운이 직접 들어오기보다, 실력과 기반을 다지는 시기예요. 이때 쌓은 것이 다음 재물운의 밑거름이 돼요.'),
          para(`${who(v)}에게 반가운 기운은 ${elWith(s.yongsin, '이에요', '예요')}. 재물과 관련된 결정을 할 때 ${ys.direction} 방향, ${ys.color} 같은 행운 요소를 곁에 두면 마음이 한결 든든해져요.`),
          para('재물운은 흐름일 뿐, 실제 결과는 선택과 노력에 달려 있어요. 큰돈이 오가는 결정은 꼭 전문가와 상의하세요.', 'note')),
      ];
    },

    career(s, v) {
      const order = s.groups.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]);
      const g1 = T.groups[order[0][1]], g2 = T.groups[order[1][1]];
      const ys = T.elements[s.yongsin];
      const style = s.strengthLevel >= 3
        ? '나를 돕는 기운이 강해서 스스로 판단하고 이끄는 자리, 독립적으로 일하는 환경에서 실력이 잘 드러나요. 창업이나 전문직, 리더 역할도 잘 맞아요.'
        : s.strengthLevel <= 1
          ? '혼자보다 좋은 조직과 동료 속에서 더 큰 힘을 내는 사주예요. 체계가 잡힌 회사, 협업이 중요한 팀, 든든한 선배가 있는 곳에서 빠르게 성장해요.'
          : '독립과 조직 생활 모두 무난하게 해낼 수 있는 균형 잡힌 사주예요. 처음엔 조직에서 경험을 쌓고, 실력이 쌓이면 독립을 고민해 봐도 좋아요.';
      const stars = [];
      if (s.sinsal.includes('역마살')) stars.push('역마살이 있어 출장, 해외, 이동이 많은 일이나 여러 곳을 다니는 일에서 운이 열려요.');
      if (s.sinsal.includes('문창귀인')) stars.push('문창귀인이 있어 공부와 시험, 글을 다루는 일에서 두각을 나타내요.');
      if (s.sinsal.includes('화개살')) stars.push('화개살이 있어 예술, 연구, 기획처럼 혼자 깊이 몰입하는 일에서 남다른 결과를 내요.');
      if (s.sinsal.includes('도화살')) stars.push('도화살이 있어 사람을 상대하는 서비스, 방송, 영업 분야에서 매력이 큰 무기가 돼요.');
      return [
        section('타고난 일의 기질',
          el('p', { class: 'say' }, `복도령이 보기에 ${who(v)}은 ${g1.name}과 ${g2.name}의 기운이 강한 사주예요.`),
          para(`${g1.full}(${g1.name}): ${g1.style}`), para(`${g2.full}(${g2.name}): ${g2.style}`), para(style)),
        section('어울리는 분야',
          el('ul', { class: 'keywords' }, [...new Set([...g1.careers, ...g2.careers.slice(0, 3)])].map((c) => el('li', { class: 'chip' }, c))),
          para(`나에게 필요한 기운인 ${elName(s.yongsin)}과 관련된 분야도 잘 맞아요: ${ys.jobs.join(', ')}.`),
          ...stars.map((t) => para(t))),
        section('일하면서 기억할 점', para(T.dayMaster[s.dayStem].work), para(T.dayMaster[s.dayStem].cautions)),
      ];
    },

    love(s, v) {
      const female = v.gender === 'f';
      const star = female ? 3 : 2;
      const starName = female ? '관성(남편과 연인의 별)' : '재성(아내와 연인의 별)';
      const n = s.groups[star];
      const dayCell = s.cells[1];
      const out = [];
      const base = n === 0
        ? `${who(v)}의 사주에는 ${starName}이 겉으로 드러나 있지 않아요. 연애에 크게 연연하지 않거나 인연이 조금 늦게 찾아올 수 있지만, 그만큼 신중하게 좋은 사람을 고르는 사주예요. 인연의 별이 들어오는 해에 적극적으로 움직여 보세요.`
        : n >= 3
          ? `${who(v)}의 사주에는 ${starName}이 ${n}개로 많아요. 이성에게 인기가 많고 인연이 자주 닿는 사주예요. 다만 마음이 여러 갈래로 나뉘기 쉬우니, 나에게 정말 맞는 사람을 차분히 고르는 것이 중요해요.`
          : `${who(v)}의 사주에는 ${starName}이 ${n}개 있어요. 무리하지 않아도 좋은 인연이 자연스럽게 닿는 균형 잡힌 연애운이에요.`;
      out.push(section('타고난 연애운', el('p', { class: 'say' }, `복도령이 ${who(v)}의 인연의 실을 따라가 봤어요.`), para(base), para(T.dayMaster[s.dayStem].love)));
      const spouseText = [para(`일주의 지지(${E.BRANCHES_H[dayCell.branch]})는 배우자 자리예요. 이 자리에 ${dayCell.branchGod}의 기운이 있어요.`), para(T.spouse[dayCell.branchGod])];
      const clash = s.relations.filter((r) => (r.a === 1 || r.b === 1) && (r.type === '충' || r.type === '원진'));
      if (clash.length) spouseText.push(para('배우자 자리가 다른 기둥과 부딪히는 기운이 있어요. 서로 다른 점을 인정하고, 각자의 시간과 공간을 존중할 때 관계가 더 단단해져요.'));
      if (s.sinsal.includes('도화살')) spouseText.push(para(T.sinsal.도화살));
      out.push(section('배우자 자리', ...spouseText));
      const years = [];
      for (let y = THIS_YEAR; y < THIS_YEAR + 10; y++) {
        const yl = E.yearLuck(s, y);
        const hit = yl.stemGroup === star || yl.branchGroup === star || yl.relations.some((r) => r.with === 1 && r.type === '육합');
        if (hit) years.push(`${y}년(${yl.name})`);
      }
      out.push(section('인연이 닿기 좋은 해',
        years.length ? para(`앞으로 10년 중 인연의 기운이 강하게 들어오는 해는 ${years.join(', ')}이에요. 이 시기에는 새로운 만남이나 관계의 진전을 기대해 볼 만해요.`) : para('앞으로 10년은 인연의 별이 직접 들어오기보다 나를 가꾸는 시기예요. 내가 단단해질수록 좋은 인연이 찾아와요.'),
        para('연애와 결혼은 두 사람이 함께 만들어 가는 것이에요. 사주는 참고로만 봐 주세요.', 'note')));
      return out;
    },

    health(s, v) {
      const many = s.elements.map((n, i) => (n >= 3 ? i : -1)).filter((i) => i >= 0);
      const lack = s.elements.map((n, i) => (n === 0 ? i : -1)).filter((i) => i >= 0);
      const items = [];
      many.forEach((i) => items.push(el('li', {}, el('b', {}, `${elName(i)} 기운이 많아요 (${T.elements[i].organs})`), T.elements[i].many)));
      lack.forEach((i) => items.push(el('li', {}, el('b', {}, `${elName(i)} 기운이 부족해요 (${T.elements[i].organs})`), T.elements[i].lack)));
      if (!items.length) {
        const lo = s.elements.indexOf(Math.min(...s.elements));
        items.push(el('li', {}, el('b', {}, '오행이 고르게 갖춰졌어요'), `큰 치우침이 없는 사주예요. 그중 상대적으로 적은 ${elName(lo)} 기운과 관련된 ${T.elements[lo].organs}을 조금 더 챙기면 좋아요.`));
      }
      return [
        section('오행으로 본 몸의 균형', el('p', { class: 'say' }, `복도령이 ${who(v)}의 다섯 가지 기운을 살펴봤어요.`), elementBars(s), el('ul', { class: 'sinsal' }, items)),
        section('나에게 맞는 생활 습관',
          para(`${who(v)}에게 반가운 기운은 ${elWith(s.yongsin, '이에요', '예요')}. ${T.elements[s.yongsin].habit}처럼 이 기운을 채우는 생활을 하면 몸과 마음에 활력이 돌아요.`),
          para(T.johu[s.season]),
          s.strengthLevel <= 1 ? para('나를 돕는 기운이 약한 편이라 무리하면 쉽게 지칠 수 있어요. 충분한 휴식과 규칙적인 생활이 가장 좋은 보약이에요.') : s.strengthLevel >= 3 ? para('에너지가 넘치는 사주라 무리해도 티가 덜 나요. 그래서 오히려 몸의 신호를 놓치기 쉬우니 정기 검진을 꼭 챙기세요.') : null,
          para('사주로 보는 건강은 생활 습관을 돌아보는 참고일 뿐이에요. 몸에 이상이 느껴지면 꼭 병원에서 진료를 받으세요.', 'note')),
      ];
    },

    year(s, v) {
      const make = (y) => {
        const yl = E.yearLuck(s, y);
        const g = T.tenGods[yl.stemGod];
        const nodes = [
          el('ul', { class: 'keywords' }, g.keywords.map((k) => el('li', { class: 'chip' }, k))),
          para(`${y}년은 ${yl.name}(${yl.hanja})년이에요. ${who(v)}에게 천간 ${E.STEMS_H[yl.stem]}은 ${yl.stemGod}, 지지 ${E.BRANCHES_H[yl.branch]}는 ${yl.branchGod}의 기운으로 들어와요.`),
          para(g.year),
        ];
        if (yl.branchGod !== yl.stemGod) nodes.push(para(`하반기로 갈수록 ${yl.branchGod}의 기운도 커져요. ${T.tenGods[yl.branchGod].decade}`));
        const seen = new Set();
        yl.relations.forEach((r) => {
          const key = r.type + r.with;
          if (seen.has(key) || !T.relations[r.type]) return;
          seen.add(key);
          nodes.push(para(`올해의 기운이 ${T.pillarArea[r.with]}의 자리(${['시주', '일주', '월주', '연주'][r.with]})와 ${r.type}을 이뤄요. ${T.relations[r.type]}`));
        });
        return nodes;
      };
      return [
        section(`${THIS_YEAR}년 운세`, el('p', { class: 'say' }, `복도령이 ${who(v)}의 ${THIS_YEAR}년을 미리 짚어 봤어요.`), ...make(THIS_YEAR)),
        section(`${THIS_YEAR + 1}년 미리 보기`, ...make(THIS_YEAR + 1)),
        el('p', { class: 'note', style: 'margin-top:12px;color:var(--on-night-muted)' }, '사주에서 한 해는 입춘(2월 4일 무렵)부터 시작해요.'),
      ];
    },

    daewoon(s, v) {
      const cur = currentDaewoon(s);
      const list = el('ol', { class: 'timeline' }, s.daewoon.map((d) => {
        const sg = E.tenGod(s.dayStem, d.stem), bg = E.tenGod(s.dayStem, E.HIDDEN[d.branch][E.HIDDEN[d.branch].length - 1]);
        return el('li', { class: d === cur ? 'now' : null, 'aria-current': d === cur ? 'true' : null },
          el('span', { class: 'gz' }, E.pillarHanja(d)),
          el('span', {}, el('span', { class: 'gods' }, `${E.pillarName(d)} 대운: ${sg}, ${bg}`), el('br'),
            el('span', { class: 'meta' }, `만 ${d.age}세~${d.age + 9}세 (${d.fromYear}~${d.toYear}년)${d === cur ? ', 지금' : ''}`)));
      }));
      const nodes = [
        section('대운이란', el('p', { class: 'say' }, `복도령이 ${who(v)} 인생의 큰 물줄기를 그려 봤어요.`),
          para(`대운은 10년마다 바뀌는 운의 큰 흐름이에요. ${who(v)}의 대운은 만 ${s.daewoonNum}세 무렵부터 시작해서 ${s.forward ? '순서대로 앞으로' : '거꾸로'} 흘러가요.`), list),
      ];
      const idx = cur ? s.daewoon.indexOf(cur) : -1;
      [cur, s.daewoon[idx + 1]].forEach((d, k) => {
        if (!d) return;
        const sg = E.tenGod(s.dayStem, d.stem);
        const bg = E.tenGod(s.dayStem, E.HIDDEN[d.branch][E.HIDDEN[d.branch].length - 1]);
        nodes.push(section(`${k === 0 ? '지금의 대운' : '다음 대운'}: ${E.pillarName(d)}(${E.pillarHanja(d)}) ${d.fromYear}~${d.toYear}년`,
          el('ul', { class: 'keywords' }, T.tenGods[sg].keywords.map((x) => el('li', { class: 'chip' }, x))),
          para(T.tenGods[sg].decade),
          bg !== sg ? para(`대운의 후반 5년은 ${bg}의 기운이 강해져요. ${T.tenGods[bg].decade}`) : null));
      });
      if (!cur) nodes.push(section('지금은', para('아직 첫 대운이 시작되기 전이에요. 타고난 원국의 기운이 그대로 드러나는 시기예요.')));
      return nodes;
    },
  };

  function initDetail() {
    const root = $('#detail');
    const v = fromHash();
    const s = v && calc(v);
    if (!s || s.error) return showInvalid(root);
    const t = new URLSearchParams(location.hash.slice(1)).get('t');
    const topic = TOPICS.find((x) => x.id === t) || TOPICS[0];
    const i = TOPICS.indexOf(topic);
    document.title = `${who(v)}의 ${topic.title} 풀이 | 복도령의 사주카페`;
    $('#detailTitle').textContent = `${topic.title} 풀이`;
    $('#detailSub').textContent = `${who(v)}의 사주(${s.cells.filter(Boolean).map((c) => c.hanja).reverse().join(' ')})로 복도령이 풀었어요.`;
    const hash = toHash(v);
    const prev = TOPICS[i - 1], next = TOPICS[i + 1];
    root.replaceChildren(
      ...DETAIL[topic.id](s, v),
      el('nav', { class: 'pager', 'aria-label': '풀이 이동' },
        prev ? el('a', { href: `detail.html${hash}&t=${prev.id}` }, `이전: ${prev.title}`) : el('span'),
        next ? el('a', { href: `detail.html${hash}&t=${next.id}` }, `다음: ${next.title}`) : el('a', { href: `result.html${hash}` }, '사주 원국으로 돌아가기')),
      el('h2', { class: 'section-title' }, '다른 풀이 보기'),
      topicList(s, v, topic.id),
      el('div', { class: 'actions' }, el('a', { class: 'btn', href: `result.html${hash}` }, '사주 원국 다시 보기')));
  }

  /* ---------- 간단 입력 양식 (궁합, 오늘의 운세) ---------- */
  const mod = (a, n) => ((a % n) + n) % n;

  function personFields(p, title, prefill) {
    const id = (k) => `${p}-${k}`;
    const radio = (name, value, label, checked) => el('label', {},
      el('input', { type: 'radio', name: id(name), value, checked: checked || null }), el('span', {}, label));
    const month = el('select', { class: 'select', id: id('month'), 'aria-label': `${title} 태어난 달` }, el('option', { value: '' }, '월'));
    for (let m = 1; m <= 12; m++) month.append(el('option', { value: m }, `${m}월`));
    const day = el('select', { class: 'select', id: id('day'), 'aria-label': `${title} 태어난 날` }, el('option', { value: '' }, '일'));
    for (let d = 1; d <= 31; d++) day.append(el('option', { value: d }, `${d}일`));
    const leap = el('input', { type: 'checkbox', id: id('leap') });
    const leapWrap = el('label', { class: 'check', hidden: true }, leap, ' 윤달이에요');
    const time = el('input', { class: 'input', id: id('time'), type: 'time', step: '60', 'aria-label': `${title} 태어난 시간` });
    const noTime = el('input', { type: 'checkbox', id: id('notime') });
    const year = el('input', { class: 'input', id: id('year'), type: 'number', inputmode: 'numeric', min: '1920', max: '2050', placeholder: '태어난 해', 'aria-label': `${title} 태어난 해` });
    const name = el('input', { class: 'input', id: id('name'), maxlength: '12', autocomplete: 'off', placeholder: '풀이에서 불러 드릴 이름' });
    const box = el('fieldset', { class: 'person-box' },
      el('legend', {}, title),
      el('div', { class: 'field' }, el('label', { for: id('name') }, '이름 ', el('span', { class: 'muted' }, '(선택)')), name),
      el('div', { class: 'field' }, el('span', { class: 'label' }, '성별'),
        el('div', { class: 'seg', role: 'radiogroup', 'aria-label': `${title} 성별` }, radio('gender', 'm', '남성'), radio('gender', 'f', '여성'))),
      el('div', { class: 'field' }, el('span', { class: 'label' }, '생년월일'),
        el('div', { class: 'row' }, el('div', { class: 'seg', role: 'radiogroup', 'aria-label': `${title} 양력 음력` }, radio('cal', 'solar', '양력', true), radio('cal', 'lunar', '음력')), leapWrap),
        el('div', { class: 'date-row' }, year, month, day)),
      el('div', { class: 'field' }, el('label', { for: id('time') }, '태어난 시간'), time,
        el('label', { class: 'check' }, noTime, ' 태어난 시간을 몰라요')));
    const sync = () => {
      leapWrap.hidden = box.querySelector(`input[name="${id('cal')}"]:checked`).value !== 'lunar';
      time.disabled = noTime.checked;
    };
    box.addEventListener('change', sync);
    if (prefill) {
      name.value = prefill.name;
      box.querySelector(`input[name="${id('gender')}"][value="${prefill.gender}"]`).checked = true;
      box.querySelector(`input[name="${id('cal')}"][value="${prefill.calendar}"]`).checked = true;
      leap.checked = prefill.leap;
      year.value = prefill.year; month.value = prefill.month; day.value = prefill.day;
      noTime.checked = !prefill.timeKnown;
      if (prefill.timeKnown) time.value = `${String(prefill.hour).padStart(2, '0')}:${String(prefill.minute).padStart(2, '0')}`;
      sync();
    }
    return box;
  }

  function readPerson(p, root) {
    const q = (k) => root.querySelector(`#${p}-${k}`);
    const checked = (k) => (root.querySelector(`input[name="${p}-${k}"]:checked`) || {}).value;
    const v = {
      name: q('name').value.trim().slice(0, 12),
      gender: checked('gender'),
      calendar: checked('cal') || 'solar',
      year: Number(q('year').value), month: Number(q('month').value), day: Number(q('day').value),
      timeKnown: !q('notime').checked,
      city: 'seoul',
    };
    v.leap = v.calendar === 'lunar' && q('leap').checked;
    if (!v.timeKnown) { v.hour = 12; v.minute = 0; }
    else if (q('time').value) { const [h, mi] = q('time').value.split(':').map(Number); v.hour = h; v.minute = mi; }
    return v;
  }

  function validate(v, label = '') {
    const pre = label ? `${label}의 ` : '';
    if (!v.gender) return `${pre}성별을 골라 주세요.`;
    if (!Number.isInteger(v.year) || v.year < 1920 || v.year > 2050) return `${pre}태어난 해를 1920년부터 2050년 사이로 적어 주세요.`;
    if (!v.month || !v.day) return `${pre}태어난 달과 날을 골라 주세요.`;
    if (v.calendar === 'solar') {
      const g = E.fromJDN(E.jdnOf(v.year, v.month, v.day));
      if (g.month !== v.month) return `${v.year}년 ${v.month}월에는 ${v.day}일이 없어요.`;
    }
    if (v.timeKnown && v.hour === undefined) return `${pre}태어난 시간을 적거나 "태어난 시간을 몰라요"를 골라 주세요.`;
    const r = calc(v);
    if (r.error) return (label ? `${label}: ` : '') + r.error;
    return null;
  }

  const starsEl = (n, label) => el('span', { class: 'stars', role: 'img', 'aria-label': `${label} 5점 만점에 ${n}점` },
    '★'.repeat(n), el('span', { class: 'off', 'aria-hidden': 'true' }, '★'.repeat(5 - n)));

  /* ---------- 궁합 ---------- */
  function initGunghapForm() {
    const form = $('#ghForm');
    $('#ghPeople').append(
      personFields('a', '나', fromHash(location.hash, 'a')),
      personFields('b', '상대', fromHash(location.hash, 'b')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const va = readPerson('a', form), vb = readPerson('b', form);
      const err = validate(va, '나') || validate(vb, '상대');
      $('#ghError').textContent = err || '';
      if (err) return;
      location.href = `gunghap-result.html${toHash(va, 'a')}&${toHash(vb, 'b').slice(1)}`;
    });
  }

  // 이름 뒤에 받침에 맞는 조사를 붙여요. 이름이 없으면 '나', '상대'로 불러요.
  function fillNames(text, a, b) {
    return text.replace(/\{(A|B)(의|는|가|를|와)?\}/g, (_, who2, j) => {
      const label = who2 === 'A' ? a : b;
      if (!j || j === '의') return label + (j || '');
      if (label === '나' && j === '가') return '내가';
      const pairs = { 는: ['은', '는'], 가: ['이', '가'], 를: ['을', '를'], 와: ['과', '와'] };
      return particle(label, pairs[j][0], pairs[j][1]);
    });
  }

  function gunghapAnalyze(va, vb) {
    const A = calc(va), B = calc(vb);
    const a = va.name ? `${va.name}님` : '나', b = vb.name ? `${vb.name}님` : '상대';
    const G = T.gunghap;
    const fill = (t) => fillNames(t, a, b);
    let sum = 0;

    // 1. 마음 궁합: 일간
    const sa = A.dayStem, sb = B.dayStem;
    let stemText, stemStars;
    if (Math.abs(sa - sb) === 5) { stemText = G.stem.합; sum += 18; stemStars = 5; }
    else {
      const rel = mod(E.STEM_EL[sb] - E.STEM_EL[sa], 5);
      if (rel === 0) { stemText = G.stem.same; sum += 4; stemStars = 3; }
      else if (rel === 1) { stemText = fill(G.stem.AgenB); sum += 10; stemStars = 4; }
      else if (rel === 4) { stemText = fillNames(G.stem.AgenB, b, a); sum += 10; stemStars = 4; }
      else if (rel === 2) { stemText = fill(G.stem.AcontrolB); sum -= 4; stemStars = 2; }
      else { stemText = fillNames(G.stem.AcontrolB, b, a); sum -= 4; stemStars = 2; }
    }

    // 2. 생활 궁합: 배우자 자리(일지)
    const PTS = { 육합: 12, 삼합: 8, 충: -12, 원진: -8, 형: -6 };
    const STARS = { 육합: 5, 삼합: 4, 충: 1, 원진: 2, 형: 2 };
    const ORDER = ['충', '육합', '원진', '삼합', '형'];
    const dbA = A.cells[1].branch, dbB = B.cells[1].branch;
    const dRel = E.branchRelations(dbA, dbB);
    dRel.forEach((r) => { sum += PTS[r] || 0; });
    const dKey = ORDER.find((r) => dRel.includes(r)) || (dbA === dbB ? 'same' : 'none');
    if (dKey === 'same') sum += 2;
    const branchStars = STARS[dKey] || 3;

    // 3. 띠 궁합
    const ZP = { 육합: 6, 삼합: 6, 충: -6, 원진: -5, 형: -3 };
    const yRel = E.branchRelations(A.cells[3].branch, B.cells[3].branch);
    yRel.forEach((r) => { sum += ZP[r] || 0; });
    const yKey = ORDER.find((r) => yRel.includes(r)) || 'none';
    const zodiacStars = { 육합: 5, 삼합: 5, 충: 2, 원진: 2, 형: 3, none: 3 }[yKey];

    // 4. 오행 궁합: 서로 부족한 기운을 채워 주는지
    const fillsA = [], fillsB = [], bothLack = [];
    for (let i = 0; i < 5; i++) {
      if (A.elements[i] === 0 && B.elements[i] > 0) fillsA.push(i);
      if (B.elements[i] === 0 && A.elements[i] > 0) fillsB.push(i);
      if (A.elements[i] === 0 && B.elements[i] === 0) bothLack.push(i);
    }
    sum += Math.min(12, (fillsA.length + fillsB.length) * 3) - bothLack.length * 2;
    const elementStars = Math.max(1, Math.min(5, 2 + fillsA.length + fillsB.length - bothLack.length));
    const elTexts = [];
    if (fillsA.length) elTexts.push(fill(`{B는} {A}에게 부족한 ${fillsA.map(elName).join(', ')} 기운을 채워 줘요.`));
    if (fillsB.length) elTexts.push(fill(`{A는} {B}에게 부족한 ${fillsB.map(elName).join(', ')} 기운을 채워 줘요.`));
    if (bothLack.length) elTexts.push(`두 사람 모두 ${bothLack.map(elName).join(', ')} 기운이 부족해요. ${T.elements[bothLack[0]].habit}처럼 이 기운을 함께 채우는 활동을 해 보세요.`);
    if (!elTexts.length) elTexts.push('두 사람 모두 오행이 고르게 갖춰져 있어, 서로에게 기대기보다 각자의 힘으로 나란히 걷는 관계예요.');

    // 5. 인연의 별: 상대의 일간이 나에게 배우자의 별인지
    const starTexts = [];
    const starOf = (v) => (v.gender === 'f' ? 3 : 2);
    if (E.godGroup(sa, sb) === starOf(va)) { sum += 5; starTexts.push(fill(`{B의} 일간은 {A}에게 ${va.gender === 'f' ? '관성' : '재성'}, 곧 배우자의 별이 돼요. {A는} {B}에게서 자연스럽게 인연의 끌림을 느껴요.`)); }
    if (E.godGroup(sb, sa) === starOf(vb)) { sum += 5; starTexts.push(fill(`{A의} 일간은 {B}에게 ${vb.gender === 'f' ? '관성' : '재성'}, 곧 배우자의 별이 돼요. {B는} {A}에게서 든든한 인연을 느껴요.`)); }

    const score = Math.max(45, Math.min(98, Math.round(62 + sum)));
    const grade = G.grades.find(([min]) => score >= min);
    const weakest = [['stem', stemStars], ['branch', branchStars], ['element', elementStars]].sort((x, y) => x[1] - y[1])[0];
    const advice = weakest[1] <= 2 ? G.advice[weakest[0]] : G.advice.good;
    return {
      A, B, a, b, score, grade, advice,
      parts: [
        { title: '마음 궁합', sub: '두 사람의 일간', stars: stemStars, texts: [stemText] },
        { title: '생활 궁합', sub: '배우자 자리(일지)', stars: branchStars, texts: [G.branch[dKey]] },
        { title: '띠 궁합', sub: `${A.zodiac}띠와 ${B.zodiac}띠`, stars: zodiacStars, texts: [G.zodiac[yKey]] },
        { title: '오행 궁합', sub: '서로 채워 주는 기운', stars: elementStars, texts: elTexts },
      ],
      starTexts,
    };
  }

  function personMini(s, label) {
    const dm = T.dayMaster[s.dayStem];
    return el('div', { class: 'pair-person' },
      el('div', { class: `tile el-${E.STEM_EL[s.dayStem]}` }, el('b', {}, E.STEMS_H[s.dayStem])),
      el('div', {}, el('b', {}, label), el('div', { class: 'muted' }, `${dm.name}, ${s.zodiac}띠`)));
  }

  function initGunghapResult() {
    const root = $('#ghResult');
    const va = fromHash(location.hash, 'a'), vb = fromHash(location.hash, 'b');
    if (!va || !vb || calc(va).error || calc(vb).error) return showInvalid(root);
    const r = gunghapAnalyze(va, vb);
    const title = fillNames('{A와} {B의} 궁합', r.a, r.b);
    document.title = `${title} | 복도령의 사주카페`;
    $('#ghTitle').textContent = title;
    const hashA = toHash(va), hashB = toHash(vb);
    root.replaceChildren(...[
      el('section', { class: 'card score-card', 'aria-labelledby': 'scoreTitle' },
        el('div', { class: 'pair' }, personMini(r.A, r.a), el('span', { class: 'pair-and', 'aria-hidden': 'true' }, '와'), personMini(r.B, r.b)),
        el('p', { class: 'score' }, el('b', {}, String(r.score)), '점'),
        el('h2', { id: 'scoreTitle' }, r.grade[1]),
        para(r.grade[2])),
      ...r.parts.map((p) => el('section', { class: 'card' },
        el('h2', {}, p.title), el('p', { class: 'muted part-sub' }, p.sub, ' ', starsEl(p.stars, p.title)),
        ...p.texts.map((t) => para(t)))),
      r.starTexts.length ? el('section', { class: 'card' }, el('h2', {}, '인연의 별'), ...r.starTexts.map((t) => para(t))) : null,
      el('section', { class: 'card' }, el('h2', {}, '복도령의 조언'), el('p', { class: 'say' }, r.advice),
        para('궁합은 두 사람의 기운이 어떻게 어우러지는지 보는 참고일 뿐이에요. 관계는 두 사람이 함께 만들어 가는 것이에요.', 'note')),
      el('h2', { class: 'section-title' }, '각자의 사주 자세히 보기'),
      el('ul', { class: 'topics', style: 'margin-top:14px' },
        el('li', {}, el('a', { href: `result.html${hashA}` }, el('b', {}, `${r.a}의 사주`), el('span', {}, '타고난 본성과 상세 풀이'))),
        el('li', {}, el('a', { href: `result.html${hashB}` }, el('b', {}, `${r.b}의 사주`), el('span', {}, '타고난 본성과 상세 풀이')))),
      el('div', { class: 'actions' },
        el('a', { class: 'btn', href: `gunghap.html${toHash(va, 'a')}` }, '다른 사람과 궁합 보기'),
        Object.assign(el('button', { class: 'btn', type: 'button' }, '결과 공유하기'), { onclick: () => shareLink() })),
    ].filter(Boolean));
  }

  /* ---------- 오늘의 운세 ---------- */
  const SAVE_KEY = 'bokdoryeong-today';
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const savedHash = () => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } };

  function kstDate(offsetDays = 0) {
    const d = new Date(Date.now() + 9 * 3600e3 + offsetDays * 86400e3);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), dow: d.getUTCDay() };
  }

  function dailyLuck(s, date) {
    const p = E.ganzhi(mod(E.jdnOf(date.year, date.month, date.day) + 49, 60));
    const god = E.tenGod(s.dayStem, p.stem);
    const D = T.daily[god];
    const stars = [...D.stars];
    const adj = (i, d) => { stars[i] = Math.max(1, Math.min(5, stars[i] + d)); };
    const notes = [];
    const rels = E.branchRelations(p.branch, s.cells[1].branch);
    if (rels.includes('충')) { adj(0, -1); adj(2, -1); adj(4, -1); notes.push(T.daily.branch.충); }
    if (rels.includes('육합')) { adj(0, 1); adj(2, 1); notes.push(T.daily.branch.육합); }
    else if (rels.includes('삼합')) { adj(0, 1); adj(3, 1); notes.push(T.daily.branch.삼합); }
    if (rels.includes('원진')) { adj(2, -1); notes.push(T.daily.branch.원진); }
    if (rels.includes('형')) { adj(0, -1); notes.push(T.daily.branch.형); }
    if (E.STEM_EL[p.stem] === s.yongsin || E.BRANCH_EL[p.branch] === s.yongsin) {
      adj(0, 1); adj(1, 1);
      notes.push(`오늘은 나에게 필요한 ${elName(s.yongsin)} 기운이 들어오는 날이라 일이 한결 수월하게 풀려요.`);
    }
    const seed = p.idx * 7 + s.cells[1].idx * 13 + s.dayStem;
    const ys = T.elements[s.yongsin];
    const nums = [...new Set([...ys.numbers, (seed % 45) + 1])].sort((x, y) => x - y);
    return { p, god, D, stars, notes, saying: T.daily.sayings[seed % T.daily.sayings.length], nums, color: ys.color.split(',')[0], direction: ys.direction };
  }

  function renderTodayForm(root, prefill) {
    $('#todayTitle').textContent = '오늘의 운세';
    $('#todaySub').textContent = '생년월일을 알려 주시면 오늘 하루의 운을 복도령이 짚어 드려요.';
    const form = el('form', { class: 'card form', novalidate: true },
      el('h2', {}, '생년월일을 알려 주세요'),
      personFields('t', '나', prefill),
      el('label', { class: 'check', style: 'margin:4px 0 14px' }, el('input', { type: 'checkbox', id: 'saveMe' }), ' 다음에도 바로 보기 (이 기기에만 저장)'),
      el('p', { class: 'error', id: 'todayError', role: 'alert' }),
      el('button', { class: 'btn primary', type: 'submit' }, '오늘의 운세 보기'),
      para('입력한 정보는 서버로 보내지 않아요. 저장을 고르면 이 기기의 브라우저에만 남고, 언제든 지울 수 있어요.', 'note'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = readPerson('t', form);
      const err = validate(v);
      $('#todayError').textContent = err || '';
      if (err) return;
      const hash = toHash(v);
      if ($('#saveMe').checked) { try { localStorage.setItem(SAVE_KEY, hash); } catch {} }
      if (location.hash === hash) initToday(); else location.hash = hash;
    });
    root.replaceChildren(form);
  }

  function initToday(forceForm) {
    const root = $('#today');
    let hash = location.hash;
    if (!fromHash(hash) && savedHash() && fromHash(savedHash())) hash = savedHash();
    const v = fromHash(hash);
    const s = v && calc(v);
    if (forceForm || !s || s.error) return renderTodayForm(root, forceForm ? null : v);
    const today = kstDate(), tomorrow = kstDate(1);
    const L = dailyLuck(s, today), N = dailyLuck(s, tomorrow);
    const isSaved = savedHash() === toHash(v);
    $('#todayTitle').textContent = `${who(v)}의 오늘의 운세`;
    $('#todaySub').textContent = `${today.year}년 ${today.month}월 ${today.day}일 ${DOW[today.dow]}요일, 오늘의 일진은 ${E.pillarName(L.p)}(${E.pillarHanja(L.p)})일이에요.`;
    document.title = `${who(v)}의 오늘의 운세 | 복도령의 사주카페`;
    const LABELS = ['재물', '연애', '일과 공부', '건강'];
    const KEYS = ['money', 'love', 'work', 'health'];
    const saveBtn = el('button', { class: 'btn', type: 'button' }, isSaved ? '저장한 생일 지우기' : '다음에도 바로 보기 (이 기기에 저장)');
    saveBtn.onclick = () => {
      try {
        if (isSaved) { localStorage.removeItem(SAVE_KEY); toast('저장한 생일을 지웠어요'); }
        else { localStorage.setItem(SAVE_KEY, toHash(v)); toast('이 기기에 저장했어요'); }
      } catch {}
      initToday();
    };
    const otherBtn = el('button', { class: 'btn', type: 'button' }, '다른 생년월일로 보기');
    otherBtn.onclick = () => { history.replaceState(null, '', location.pathname); initToday(true); window.scrollTo(0, 0); };
    root.replaceChildren(
      el('section', { class: 'card', 'aria-labelledby': 'totalTitle' },
        el('h2', { id: 'totalTitle' }, '오늘의 총운'),
        el('p', { class: 'big-stars' }, starsEl(L.stars[0], '오늘의 총운')),
        el('ul', { class: 'keywords' }, T.tenGods[L.god].keywords.map((k) => el('li', { class: 'chip' }, k))),
        para(L.D.summary), ...L.notes.map((t) => para(t))),
      el('section', { class: 'card', 'aria-labelledby': 'areaTitle' },
        el('h2', { id: 'areaTitle' }, '분야별 운세'),
        el('dl', { class: 'areas' }, KEYS.map((k, i) => el('div', {},
          el('dt', {}, LABELS[i], ' ', starsEl(L.stars[i + 1], LABELS[i])), el('dd', {}, L.D[k]))))),
      el('section', { class: 'card', 'aria-labelledby': 'luckyTitle' },
        el('h2', { id: 'luckyTitle' }, '오늘의 행운'),
        el('dl', { class: 'lucky' },
          el('div', {}, el('dt', {}, '행운의 색'), el('dd', {}, L.color)),
          el('div', {}, el('dt', {}, '행운의 숫자'), el('dd', {}, L.nums.join(', '))),
          el('div', {}, el('dt', {}, '행운의 방향'), el('dd', {}, L.direction))),
        el('p', {}, el('a', { class: 'link-arrowless', href: LOTTO }, '행운의 숫자를 품고 복도령에게 로또 번호 점지받기'))),
      el('section', { class: 'card' }, el('h2', {}, '복도령의 한마디'), el('p', { class: 'say serif saying' }, L.saying)),
      el('section', { class: 'card' },
        el('h2', {}, `내일 미리 보기 (${tomorrow.month}월 ${tomorrow.day}일)`),
        el('p', {}, starsEl(N.stars[0], '내일의 총운')),
        para(N.D.summary)),
      el('h2', { class: 'section-title' }, '복도령에게 더 물어보기'),
      el('ul', { class: 'topics', style: 'margin-top:14px' },
        el('li', {}, el('a', { href: `result.html${toHash(v)}` }, el('b', {}, '내 사주 전체 보기'), el('span', {}, '타고난 본성과 상세 풀이 7가지'))),
        el('li', {}, el('a', { href: `gunghap.html${toHash(v, 'a')}` }, el('b', {}, '궁합 보기'), el('span', {}, '마음에 둔 사람과 나의 인연')))),
      el('div', { class: 'actions' }, saveBtn, otherBtn),
      para('오늘의 운세는 그날의 일진과 내 사주의 관계로 본 참고용 풀이예요.', 'note'));
  }

  // 주소의 # 부분만 바뀌어도 다시 그려요
  window.addEventListener('hashchange', () => {
    if ($('#result')) initResult();
    if ($('#detail')) { initDetail(); window.scrollTo(0, 0); }
    if ($('#ghResult')) initGunghapResult();
    if ($('#today')) initToday();
  });

  document.addEventListener('DOMContentLoaded', () => {
    if ($('#sajuForm')) initForm();
    if ($('#result')) initResult();
    if ($('#detail')) initDetail();
    if ($('#ghForm')) initGunghapForm();
    if ($('#ghResult')) initGunghapResult();
    if ($('#today')) initToday();
  });

  window.SajuApp = { toHash, fromHash, calc };
})();
