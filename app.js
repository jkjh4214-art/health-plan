/* ==========================================================================
   건보플랜 — 화면 동작 (app.js)
   계산은 engine.js(HealthPlan)가 전담. 여기서는 입력·표시·공유만 다룬다.
   ========================================================================== */
(function () {
  'use strict';

  var E = window.HealthPlan;
  if (!E) return;

  var MAN = 10000;
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    relation: 'parent',
    siblingStatus: 'over65',
    siblingUnmarried: true,
    biz: 0, work: 0, pension: 0, fin: 0, other: 0,
    hasReg: false, hasRental: false, disabled: false,
    married: false,
    spouse: { biz: 0, work: 0, pension: 0, fin: 0, other: 0, reg: false, rental: false },
    property: 0,
    deposit: 0, mrent: 0,
    extra: { biz: 0, wp: 0, fin: 0, property: 0 },
    retired: false,
    avgPay: 3000000,
    retireMonths: 1,
    extraIncome: 0,
    historyOk: true,
    windowOk: true,
    market: { type: 'one', price: 0 }
  };

  var lastResult = null;

  /* ── 도우미 ───────────────────────────────────────────── */
  function digitsOnly(s) {
    return String(s == null ? '' : s).replace(/[^\d.]/g, '');
  }
  function toWon(s) {
    var d = digitsOnly(s).replace(/\./g, '');
    if (!d) return 0;
    return Math.min(Number(d), 100000000) * MAN;
  }
  function toMan(n) { return E.comma(Math.round(n / MAN)); }
  function setText(id, v) { var el = $(id); if (el) el.textContent = v; }
  function setHTML(id, v) { var el = $(id); if (el) el.innerHTML = v; }
  function show(id, on) { var el = $(id); if (el) el.classList[on ? 'remove' : 'add']('hidden'); }
  function won(n) { return E.fmtWon(n); }
  function man(n) { return E.fmtMan(n); }
  function bigWon(n) {
    var v = Number(n) || 0;
    if (v >= 100000000) {
      var eok = Math.round(v / 10000000) / 10;
      return String(eok).replace(/\.0$/, '') + '억원';
    }
    return man(v);
  }
  function val(id) { var el = $(id); return el ? el.value : ''; }
  function checked(id) { var el = $(id); return !!(el && el.checked); }

  /* ── 입력 읽기 ───────────────────────────────────────── */
  function readInputs() {
    state.relation = val('relation') || 'parent';
    state.siblingStatus = val('sibling-status') || 'over65';
    state.siblingUnmarried = (val('sibling-unmarried') || '1') === '1';
    state.biz = toWon(val('biz'));
    state.work = toWon(val('work'));
    state.pension = toWon(val('pension'));
    state.fin = toWon(val('fin'));
    state.other = toWon(val('other'));
    state.hasReg = checked('has-reg');
    state.hasRental = checked('has-rental');
    state.disabled = checked('disabled');
    state.married = checked('married');
    state.spouse.biz = toWon(val('spouse-biz'));
    state.spouse.work = toWon(val('spouse-work'));
    state.spouse.pension = toWon(val('spouse-pension'));
    state.spouse.fin = toWon(val('spouse-fin'));
    state.spouse.other = toWon(val('spouse-other'));
    state.spouse.reg = checked('spouse-reg');
    state.spouse.rental = checked('spouse-rental');
    state.property = toWon(val('property'));
    state.deposit = toWon(val('deposit'));
    state.mrent = toWon(val('mrent'));
    state.extra.biz = toWon(val('extra-biz'));
    state.extra.wp = toWon(val('extra-wp'));
    state.extra.fin = toWon(val('extra-fin'));
    state.extra.property = toWon(val('extra-property'));
    state.retired = checked('retired');
    state.avgPay = toWon(val('avg-pay'));
    state.retireMonths = Number(digitsOnly(val('retire-months'))) || 0;
    state.extraIncome = toWon(val('extra-income'));
    state.historyOk = checked('history-ok');
    state.windowOk = checked('window-ok');
    state.market.type = val('market-type') || 'one';
    state.market.price = toWon(val('market-price'));

    show('sibling-block', state.relation === 'sibling');
    show('spouse-fields', state.married);
    show('retire-fields', state.retired);
    var sNote = $('spouse-note');
    if (sNote) {
      sNote.textContent = state.relation === 'spouse'
        ? '배우자를 등록하는 경우 부부 소득요건은 충족된 것으로 봅니다(등록 대상자가 곧 직장가입자 본인). 아래 배우자 소득은 보험료 계산에만 쓰입니다.'
        : '기혼자는 부부 모두 소득요건을 충족해야 합니다. 재산은 부부 합산이 아니라 각자 명의로 봅니다.';
    }
  }

  function writeInputs() {
    if ($('relation')) $('relation').value = state.relation;
    if ($('sibling-status')) $('sibling-status').value = state.siblingStatus;
    if ($('sibling-unmarried')) $('sibling-unmarried').value = state.siblingUnmarried ? '1' : '0';
    if ($('biz')) $('biz').value = toMan(state.biz);
    if ($('work')) $('work').value = toMan(state.work);
    if ($('pension')) $('pension').value = toMan(state.pension);
    if ($('fin')) $('fin').value = toMan(state.fin);
    if ($('other')) $('other').value = toMan(state.other);
    if ($('has-reg')) $('has-reg').checked = state.hasReg;
    if ($('has-rental')) $('has-rental').checked = state.hasRental;
    if ($('disabled')) $('disabled').checked = state.disabled;
    if ($('married')) $('married').checked = state.married;
    if ($('spouse-biz')) $('spouse-biz').value = toMan(state.spouse.biz);
    if ($('spouse-work')) $('spouse-work').value = toMan(state.spouse.work);
    if ($('spouse-pension')) $('spouse-pension').value = toMan(state.spouse.pension);
    if ($('spouse-fin')) $('spouse-fin').value = toMan(state.spouse.fin);
    if ($('spouse-other')) $('spouse-other').value = toMan(state.spouse.other);
    if ($('spouse-reg')) $('spouse-reg').checked = state.spouse.reg;
    if ($('spouse-rental')) $('spouse-rental').checked = state.spouse.rental;
    if ($('property')) $('property').value = toMan(state.property);
    if ($('deposit')) $('deposit').value = toMan(state.deposit);
    if ($('mrent')) $('mrent').value = toMan(state.mrent);
    if ($('extra-biz')) $('extra-biz').value = toMan(state.extra.biz);
    if ($('extra-wp')) $('extra-wp').value = toMan(state.extra.wp);
    if ($('extra-fin')) $('extra-fin').value = toMan(state.extra.fin);
    if ($('extra-property')) $('extra-property').value = toMan(state.extra.property);
    if ($('retired')) $('retired').checked = state.retired;
    if ($('avg-pay')) $('avg-pay').value = toMan(state.avgPay);
    if ($('retire-months')) $('retire-months').value = String(state.retireMonths);
    if ($('extra-income')) $('extra-income').value = toMan(state.extraIncome);
    if ($('history-ok')) $('history-ok').checked = state.historyOk;
    if ($('window-ok')) $('window-ok').checked = state.windowOk;
    if ($('market-type')) $('market-type').value = state.market.type;
    if ($('market-price')) $('market-price').value = toMan(state.market.price);

    show('sibling-block', state.relation === 'sibling');
    show('spouse-fields', state.married);
    show('retire-fields', state.retired);
  }

  function toEngineInput() {
    return {
      relation: state.relation,
      siblingStatus: state.siblingStatus,
      siblingUnmarried: state.siblingUnmarried,
      bizIncome: state.biz,
      workIncome: state.work,
      pensionIncome: state.pension,
      finIncome: state.fin,
      otherIncome: state.other,
      hasBusinessReg: state.hasReg,
      hasRentalIncome: state.hasRental,
      disabled: state.disabled,
      married: state.married,
      spouseBizIncome: state.spouse.biz,
      spouseWorkIncome: state.spouse.work,
      spousePensionIncome: state.spouse.pension,
      spouseFinIncome: state.spouse.fin,
      spouseOtherIncome: state.spouse.other,
      spouseHasBusinessReg: state.spouse.reg,
      spouseHasRentalIncome: state.spouse.rental,
      propertyTaxBase: state.property,
      deposit: state.deposit,
      monthlyRent: state.mrent,
      extraBizIncome: state.extra.biz,
      extraWorkPensionIncome: state.extra.wp,
      extraFinIncome: state.extra.fin,
      extraPropertyTaxBase: state.extra.property,
      retired: state.retired,
      avgPay: state.avgPay,
      retireMonths: state.retireMonths,
      extraIncome: state.extraIncome,
      historyOk: state.historyOk,
      windowOk: state.windowOk
    };
  }

  /* ── 공시가격 → 과세표준 추정 ────────────────────────── */
  function marketRatio(type, price) {
    if (type === 'land') return 0.70;
    if (type === 'house') return 0.60;
    if (price <= 300000000) return 0.43;
    if (price <= 600000000) return 0.44;
    return 0.45;
  }
  function marketBase() {
    var p = state.market.price;
    if (p <= 0) return 0;
    return Math.floor(p * marketRatio(state.market.type, p));
  }

  /* ── 화면 그리기 ─────────────────────────────────────── */
  function render() {
    var res = E.assess(toEngineInput());
    lastResult = res;
    var dep = res.dependent;
    var local = res.local;
    var cont = res.continual;

    /* 판정 카드 */
    var v = $('verdict');
    if (v) {
      v.classList.remove('warn', 'bad');
      if (!dep.eligible) v.classList.add('bad');
    }

    if (dep.eligible) {
      setText('verdict-tag', '피부양자 유지');
      setText('verdict-title', '피부양자로 남을 수 있습니다');
      setHTML('verdict-sub', '보험료는 0원입니다. 지금 탈락하면 지역가입자로 월 <b>' + won(local.total) +
        '</b>(연 ' + won(local.yearly) + ')을 내게 됩니다.');
    } else {
      var firstReason = dep.checks.filter(function (c) { return c.required && !c.ok; })[0];
      setText('verdict-tag', '피부양자 탈락');
      if (cont && cont.eligible && res.better === 'continual') {
        setText('verdict-title', '탈락 — 임의계속가입이 더 저렴합니다');
        setHTML('verdict-sub', '지역가입자로는 월 <b>' + won(local.total) + '</b>, 임의계속가입은 월 <b>' +
          won(cont.total) + '</b>입니다. 월 <b>' + won(res.diff) + '</b> 차이입니다.');
      } else if (cont && cont.eligible) {
        setText('verdict-title', '탈락 — 지역가입자가 더 저렴합니다');
        setHTML('verdict-sub', '지역가입자 월 <b>' + won(local.total) + '</b>, 임의계속가입 월 <b>' +
          won(cont.total) + '</b>입니다. 임의계속가입을 신청할 이유가 없습니다.');
      } else {
        setText('verdict-title', '탈락 — 지역가입자로 전환됩니다');
        setHTML('verdict-sub', '월 <b>' + won(local.total) + '</b>(건강보험료 ' + won(local.health) +
          ' + 장기요양 ' + won(local.ltc) + ')을 내게 됩니다.' +
          (firstReason ? ' 사유: ' + firstReason.detail : ''));
      }
    }

    /* KPI */
    setText('kpi-dep', dep.eligible ? '유지 가능' : '탈락');
    setText('kpi-dep-foot', dep.eligible ? '보험료 0원' : dep.failed.length + '개 요건 미충족');
    setText('kpi-health', won(local.health));
    setText('kpi-health-foot', '소득분 ' + won(local.incomePremium) + ' + 재산분 ' + won(local.propertyPremium));
    setText('kpi-ltc', won(local.ltc));
    setText('kpi-ltc-foot', '건강보험료 × 13.14%');
    setText('kpi-total', won(local.total));
    setText('kpi-total-foot', '연 ' + won(local.yearly));

    /* 요건 체크리스트 */
    var okCount = dep.checks.filter(function (c) { return c.ok; }).length;
    setText('check-summary', okCount + '/' + dep.checks.length + ' 충족');
    setHTML('checks', dep.checks.map(function (c) {
      return '<li class="' + (c.ok ? 'yes' : 'no') + '">' +
        '<span class="mk" aria-hidden="true">' + (c.ok ? '✓' : '!') + '</span>' +
        '<span><b>' + c.label + '</b><span>' + c.detail + '</span></span>' +
        '</li>';
    }).join(''));

    /* 보험료 내역 */
    var prop = local.property;
    var rows = [];
    rows.push(['소득월액 (연 소득 ÷ 12)', man(local.incomeMonthly), '']);
    rows.push(['소득분 보험료', won(local.incomePremium),
      local.minIncomeApplied ? '최저보험료' : '소득월액 × 7.19%']);
    rows.push(['재산 합계 (과세표준 + 전월세 평가)', bigWon(prop.gross), '']);
    rows.push(['기본공제 1억원', '− ' + bigWon(Math.min(prop.gross, prop.deduction)), '']);
    rows.push(['재산 등급·점수', prop.score + '점', prop.grade ? prop.grade + '등급' : '재산분 없음']);
    rows.push(['재산분 보험료', won(prop.premium), '점수 × 211.5원']);
    rows.push(['건강보험료', won(local.health), '10원 미만 절사' + (local.cappedMax ? ' · 상한 적용' : '')]);
    rows.push(['장기요양보험료', won(local.ltc), '건강보험료 × 13.14%']);
    rows.push(['월 합계', won(local.total), '']);
    rows.push(['연간 부담', won(local.yearly), '× 12개월']);

    setHTML('stmt-body', rows.map(function (r, i) {
      var cls = (i === 8 || i === 9) ? ' class="total"' : '';
      var lab = r[0];
      var sub = (r[0].indexOf('기본공제') === 0 || r[0].indexOf('재산 등급') === 0 || r[0].indexOf('재산분') === 0) ? ' class="sub"' : '';
      return '<tr' + cls + '><td' + (cls ? '' : sub) + '>' + lab + '</td>' +
        '<td class="num">' + r[1] + '</td><td class="num">' + r[2] + '</td></tr>';
    }).join(''));

    setText('stmt-note', '2026년 건강보험료율 7.19%, 재산보험료부과점수당 211.5원, 재산 기본공제 1억원. ' +
      (local.minIncomeApplied ? '소득월액 28만원 이하라 소득분에 최저보험료 ' + won(E.RULES.minPremium) + '을 적용했습니다. ' : '') +
      '각 보험료는 10원 미만을 버립니다.');

    /* 바 비교 */
    var barItems = [{ label: '피부양자', value: 0, cls: '' }];
    barItems.push({ label: '지역가입자', value: local.total, cls: '' });
    if (cont && cont.enabled) barItems.push({ label: '임의계속가입', value: cont.eligible ? cont.total : 0, cls: 'cash' });
    var maxV = Math.max.apply(null, barItems.map(function (x) { return x.value; }).concat([1]));
    setHTML('bars', barItems.map(function (x) {
      var w = Math.round(x.value / maxV * 100);
      return '<div class="bar-row ' + (x.cls || '') + '"><span>' + x.label + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + w + '%"></span></span>' +
        '<b>' + (x.label === '피부양자' ? '0원' : won(x.value)) + '</b></div>';
    }).join(''));

    /* 임의계속가입 안내 */
    if (cont && cont.enabled) {
      show('retire-box', true);
      if (cont.eligible) {
        var stay = cont.remainMonths;
        var localTotal = local.total * stay;
        var contTotal = cont.total * stay;
        var cheaper = contTotal <= localTotal;
        setHTML('retire-box',
          '<span class="cl-title">임의계속가입 — 월 ' + won(cont.total) + ' · 남은 기간 ' + stay + '개월</span>' +
          '평균 보수월액 ' + man(cont.avgPay) + ' × 7.19% = ' + won(cont.basePremium) + ' → 50% 경감 ' +
          won(cont.payPremium) +
          (cont.extraPremium > 0 ? ' + 보수 외 소득분 ' + won(cont.extraPremium) : '') +
          ' + 장기요양 ' + won(cont.ltc) + '.<br>' +
          '남은 ' + stay + '개월로 비교하면 <b>임의계속가입 ' + won(contTotal) + '</b> vs 지역가입자 <b>' +
          won(localTotal) + '</b> — ' +
          (cheaper ? '임의계속가입이 ' + won(localTotal - contTotal) + ' 저렴합니다.' : '지역가입자가 ' + won(contTotal - localTotal) + ' 저렴합니다.') +
          '<br>신청은 첫 지역보험료 납부기한부터 2개월 안에 공단(1577-1000)·The건강보험 앱에서 하고, 그동안 가족을 피부양자로 등재할 수 있습니다.');
      } else {
        var why = [];
        if (!(cont.avgPay > 0)) why.push('평균 보수월액을 입력하세요');
        if (!cont.historyOk) why.push('퇴직 전 18개월 중 직장가입자 1년 이상 요건 미충족');
        if (!cont.windowOk) why.push('신청 기한(첫 지역보험료 납부기한+2개월) 경과');
        if (cont.remainMonths <= 0) why.push('36개월 가입 기간 종료');
        setHTML('retire-box',
          '<span class="cl-title">임의계속가입 대상이 아닙니다</span>' + why.join(' · ') +
          '<br>지역가입자 보험료 월 ' + won(local.total) + '로 계산했습니다.');
      }
    } else {
      show('retire-box', false);
    }

    /* 주의 */
    setHTML('notes', res.notes.map(function (n) { return '<li>' + n + '</li>'; }).join(''));

    /* 요약문 */
    var txt = E.summaryText(res, { url: shareUrl() });
    var out = $('summary-out');
    if (out) out.value = txt;

    drawCard(res);
    updateUrl();
  }

  /* ── URL ──────────────────────────────────────────────── */
  var PARAMS = [
    ['rl', 'relation', 's'], ['ss', 'siblingStatus', 's'], ['su', 'siblingUnmarried', 'b'],
    ['bz', 'biz', 'm'], ['wk', 'work', 'm'], ['pn', 'pension', 'm'], ['fi', 'fin', 'm'], ['ot', 'other', 'm'],
    ['rg', 'hasReg', 'b'], ['rt', 'hasRental', 'b'], ['ds', 'disabled', 'b'], ['mr', 'married', 'b'],
    ['pp', 'property', 'm'], ['dp', 'deposit', 'm'], ['mn', 'mrent', 'm'],
    ['xb', 'extra.biz', 'm'], ['xw', 'extra.wp', 'm'], ['xf', 'extra.fin', 'm'], ['xp', 'extra.property', 'm'],
    ['re', 'retired', 'b'], ['ap', 'avgPay', 'm'], ['rm', 'retireMonths', 'n'], ['ei', 'extraIncome', 'm'],
    ['hh', 'historyOk', 'b'], ['ww', 'windowOk', 'b']
  ];

  function getPath(obj, path) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }
  function setPath(obj, path, v) {
    var parts = path.split('.');
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] == null) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = v;
  }

  function encodeState() {
    var p = [];
    PARAMS.forEach(function (k) {
      var v = getPath(state, k[1]);
      if (k[2] === 'm') p.push(k[0] + '=' + Math.round((v || 0) / MAN));
      else if (k[2] === 'b') p.push(k[0] + '=' + (v ? 1 : 0));
      else p.push(k[0] + '=' + v);
    });
    if (state.married) {
      p.push('sb=' + Math.round(state.spouse.biz / MAN));
      p.push('sw=' + Math.round(state.spouse.work / MAN));
      p.push('sp=' + Math.round(state.spouse.pension / MAN));
      p.push('sf=' + Math.round(state.spouse.fin / MAN));
      p.push('so=' + Math.round(state.spouse.other / MAN));
      p.push('sr=' + (state.spouse.reg ? 1 : 0));
      p.push('sl=' + (state.spouse.rental ? 1 : 0));
    }
    return '?' + p.join('&');
  }

  function shareUrl() {
    try {
      return location.origin + location.pathname + encodeState();
    } catch (e) {
      return '';
    }
  }

  function updateUrl() {
    try {
      history.replaceState(null, '', location.pathname + encodeState());
    } catch (e) { /* file:// 등 */ }
  }

  function loadFromUrl() {
    var q = String((typeof location !== 'undefined' && location.search) || '');
    if (!q || q.length < 2) return;
    var map = {};
    q.replace(/^\?/, '').split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) map[p[0]] = decodeURIComponent(p[1] || '');
    });
    PARAMS.forEach(function (k) {
      if (map[k[0]] === undefined) return;
      var raw = map[k[0]];
      if (k[2] === 'm') setPath(state, k[1], (Number(raw) || 0) * MAN);
      else if (k[2] === 'b') setPath(state, k[1], raw === '1');
      else if (k[2] === 'n') setPath(state, k[1], Number(raw) || 0);
      else setPath(state, k[1], raw);
    });
    if (map.sb !== undefined) state.spouse.biz = (Number(map.sb) || 0) * MAN;
    if (map.sw !== undefined) state.spouse.work = (Number(map.sw) || 0) * MAN;
    if (map.sp !== undefined) state.spouse.pension = (Number(map.sp) || 0) * MAN;
    if (map.sf !== undefined) state.spouse.fin = (Number(map.sf) || 0) * MAN;
    if (map.so !== undefined) state.spouse.other = (Number(map.so) || 0) * MAN;
    if (map.sr !== undefined) state.spouse.reg = map.sr === '1';
    if (map.sl !== undefined) state.spouse.rental = map.sl === '1';
  }

  /* ── 결과 카드 (Canvas PNG) ───────────────────────────── */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(res) {
    var cv = $('card-canvas');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var W = 1080, H = 1350;
    var F = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    var dep = res.dependent;
    var local = res.local;
    var cont = res.continual;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f6f7f5';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#e7f1f5';
    ctx.beginPath(); ctx.arc(930, 110, 255, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#14607a';
    roundRect(ctx, 64, 64, 68, 68, 20); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px ' + F;
    ctx.fillText('건', 84, 112);

    ctx.fillStyle = '#1c2330';
    ctx.font = '800 34px ' + F;
    ctx.fillText('건보플랜', 150, 108);
    ctx.fillStyle = '#6b7482';
    ctx.font = '600 19px ' + F;
    ctx.fillText('피부양자 탈락 · 지역가입자 보험료 · 2026년 기준', 150, 136);

    ctx.fillStyle = dep.eligible ? '#0f766e' : '#9a3412';
    ctx.font = '800 46px ' + F;
    ctx.fillText(dep.eligible ? '피부양자 유지 가능' : '피부양자 탈락', 64, 232);

    ctx.fillStyle = '#0f4a5e';
    ctx.font = '800 58px ' + F;
    ctx.fillText(dep.eligible ? '보험료 0원' : '월 ' + won(local.total), 64, 302);

    ctx.fillStyle = '#3c4552';
    ctx.font = '500 24px ' + F;
    ctx.fillText(dep.relationLabel + ' · 소득 ' + man(dep.incomeTotal) + ' · 재산 과표 ' + man(dep.property), 64, 352);

    /* 수치 카드 3개 */
    var cards = [
      ['월 건강보험료', won(local.health), '소득분 ' + won(local.incomePremium)],
      ['월 장기요양보험료', won(local.ltc), '건강보험료의 13.14%'],
      ['월 합계 / 연간', won(local.total), '연 ' + won(local.yearly)]
    ];
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 64, 392, 952, 232, 24); ctx.fill();
    ctx.strokeStyle = '#e2e4e2'; ctx.lineWidth = 2;
    roundRect(ctx, 64, 392, 952, 232, 24); ctx.stroke();

    cards.forEach(function (c, i) {
      var x = 100 + i * 312;
      ctx.fillStyle = '#6b7482';
      ctx.font = '600 20px ' + F;
      ctx.fillText(c[0], x, 440);
      ctx.fillStyle = i === 2 ? '#0f4a5e' : '#1c2330';
      ctx.font = '800 38px ' + F;
      ctx.fillText(c[1], x, 498);
      ctx.fillStyle = '#6b7482';
      ctx.font = '500 19px ' + F;
      ctx.fillText(c[2], x, 540);
    });

    /* 결론 */
    ctx.fillStyle = '#0f4a5e';
    ctx.font = '800 29px ' + F;
    var line;
    if (dep.eligible) line = '탈락하면 월 ' + won(local.total) + ' 부담';
    else if (cont && cont.eligible && res.better === 'continual') line = '임의계속가입이 월 ' + won(res.diff) + ' 저렴';
    else if (cont && cont.eligible) line = '지역가입자가 월 ' + won(res.diff) + ' 저렴';
    else line = '지역가입자로 전환 · 연 ' + won(local.yearly);
    ctx.fillText(line, 64, 684);

    /* 요건 요약 */
    ctx.fillStyle = '#1c2330';
    ctx.font = '800 27px ' + F;
    ctx.fillText('요건 ' + dep.checks.filter(function (c) { return c.ok; }).length + '/' + dep.checks.length + ' 충족', 64, 752);
    var rows = dep.checks.slice(0, 6);
    rows.forEach(function (c, i) {
      var y = 800 + i * 44;
      ctx.fillStyle = c.ok ? '#0f766e' : '#9a3412';
      ctx.font = '800 24px ' + F;
      ctx.fillText(c.ok ? '✓' : '!', 64, y);
      ctx.fillStyle = '#3c4552';
      ctx.font = '500 22px ' + F;
      var label = c.label.length > 30 ? c.label.slice(0, 30) + '…' : c.label;
      ctx.fillText(label, 96, y);
    });

    /* 하단 안내 */
    ctx.strokeStyle = '#e2e4e2';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(64, 1096); ctx.lineTo(1016, 1096); ctx.stroke();
    ctx.fillStyle = '#3c4552';
    ctx.font = '500 21px ' + F;
    ctx.fillText('2026년 기준 · 보험료율 7.19% · 재산 점수당 211.5원 · 최저 20,160원', 64, 1140);
    ctx.fillStyle = '#6b7482';
    ctx.font = '500 20px ' + F;
    ctx.fillText('실제 자격·고지액은 국민건강보험공단(1577-1000)에서 확인하세요.', 64, 1176);
    ctx.fillStyle = '#9aa3ad';
    ctx.font = '500 19px ' + F;
    ctx.fillText('jkjh4214-art.github.io/health-plan', 64, 1212);
  }

  /* ── 공유 동작 ────────────────────────────────────────── */
  var SHARE_DEFAULT = '이미지는 휴대폰 갤러리·PC 다운로드 폴더에 저장됩니다. 공유 링크에는 조건 숫자만 담기고 이름·주민등록번호는 담기지 않습니다.';

  function flash(msg) {
    var el = $('share-msg');
    if (!el) return;
    el.textContent = msg;
    el.style.color = 'var(--accent-deep)';
    clearTimeout(flash._t);
    flash._t = setTimeout(function () {
      el.style.color = '';
      el.textContent = SHARE_DEFAULT;
    }, 4000);
  }

  function copyText(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }

  function cardFileName() {
    var tag = lastResult && lastResult.dependent.eligible ? '피부양자유지' : '지역가입자';
    return '건보플랜-결과-' + tag + '.png';
  }

  function canShareFiles() {
    try {
      if (!navigator || !navigator.canShare || typeof File !== 'function') return false;
      var probe = new File([new Blob([new Uint8Array(1)])], 'x.png', { type: 'image/png' });
      return !!navigator.canShare({ files: [probe] });
    } catch (e) { return false; }
  }

  function saveCard(done) {
    var cv = $('card-canvas');
    if (!cv) return;
    var name = cardFileName();
    var fail = function () { flash('이미지 저장이 막혔습니다. 화면을 캡처해 주세요.'); };
    if (cv.toBlob) {
      cv.toBlob(function (blob) {
        if (!blob) { fail(); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        if (done) done(name);
      }, 'image/png');
      return;
    }
    try {
      var data = cv.toDataURL('image/png');
      var a2 = document.createElement('a');
      a2.href = data;
      a2.download = name;
      document.body.appendChild(a2);
      a2.click();
      document.body.removeChild(a2);
      if (done) done(name);
    } catch (e) { fail(); }
  }

  function bindShare() {    var copyBtn = $('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!lastResult) return;
      copyText(E.summaryText(lastResult, { url: shareUrl() }))
        .then(function () { flash('결과 요약을 복사했습니다. 카카오톡·메모에 붙여 넣으세요.'); })
        .catch(function () { flash('복사가 막혔습니다. 아래 요약문을 길게 눌러 복사하세요.'); });
    });

    var pngBtn = $('btn-png');
    if (pngBtn) pngBtn.addEventListener('click', function () {
      saveCard(function (name) { flash('결과 이미지를 저장했습니다. (' + name + ')'); });
    });

    var shareBtn = $('btn-share');
    if (shareBtn) {
      if (canShareFiles()) shareBtn.hidden = false;
      shareBtn.addEventListener('click', function () {
        var cv = $('card-canvas');
        if (!cv || !cv.toBlob) return;
        cv.toBlob(function (blob) {
          if (!blob) return;
          var file = new File([blob], cardFileName(), { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({
              files: [file],
              title: '건보플랜 — 피부양자·지역가입자 보험료',
              text: lastResult ? E.summaryText(lastResult, { url: shareUrl() }) : '건보플랜'
            }).catch(function () {});
          } else {
            saveCard(function (name) { flash('공유가 안 되는 브라우저라 이미지로 저장했습니다. (' + name + ')'); });
          }
        }, 'image/png');
      });
    }

    var linkBtn = $('btn-link');
    if (linkBtn) linkBtn.addEventListener('click', function () {
      copyText(shareUrl())
        .then(function () { flash('조건 링크를 복사했습니다.'); })
        .catch(function () { flash('링크 복사가 막혔습니다. 주소창의 주소를 복사하세요.'); });
    });
  }

  /* ── 입력 이벤트 ──────────────────────────────────────── */
  function bindInputs() {
    var ids = ['relation', 'sibling-status', 'sibling-unmarried', 'biz', 'work', 'pension', 'fin', 'other',
      'has-reg', 'has-rental', 'disabled', 'married',
      'spouse-biz', 'spouse-work', 'spouse-pension', 'spouse-fin', 'spouse-other', 'spouse-reg', 'spouse-rental',
      'property', 'deposit', 'mrent',
      'extra-biz', 'extra-wp', 'extra-fin', 'extra-property',
      'retired', 'avg-pay', 'retire-months', 'extra-income', 'history-ok', 'window-ok',
      'market-type', 'market-price'];
    ids.forEach(function (id) {
      var el = $(id);
      if (!el || !el.addEventListener) return;
      el.addEventListener('input', onInput);
      el.addEventListener('change', onInput);
    });

    var propBtns = document.querySelectorAll('[data-prop]');
    if (propBtns && propBtns.forEach) propBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('property')) $('property').value = E.comma(Number(b.getAttribute('data-prop')));
        markOn(b);
        onInput();
      });
    });

    var applyBtn = $('market-apply');
    if (applyBtn && applyBtn.addEventListener) applyBtn.addEventListener('click', function () {
      var base = marketBase();
      if ($('property')) $('property').value = E.comma(Math.floor(base / MAN));
      onInput();
      flash('공시가격으로 추정한 과세표준을 넣었습니다. 고지서 값과 다르면 고지서 값을 쓰세요.');
    });
  }

  function markOn(btn) {
    var group = btn.parentNode;
    if (!group || !group.querySelectorAll) return;
    group.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
    btn.classList.add('on');
  }

  function renderMarket() {
    var base = marketBase();
    setText('market-out', won(base));
  }

  var renderTimer = null;
  function onInput() {
    readInputs();
    renderMarket();
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 60);
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    loadFromUrl();
    writeInputs();
    readInputs();
    renderMarket();
    bindInputs();
    bindShare();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.HealthPlanApp = { state: state, render: render, shareUrl: shareUrl, encodeState: encodeState };
})();
