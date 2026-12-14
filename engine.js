/* ==========================================================================
   건보플랜 HealthPlan — 계산 엔진 (engine.js)
   대상: 2026년 기준 건강보험 피부양자 자격 판정 + 지역가입자 보험료 + 임의계속가입 비교
   근거(2026-12-14 확인):
     · 국민건강보험법 제69조·제71조·제72조·제110조
     · 국민건강보험법 시행령 제41조·제42조·제44조, [별표 4] 재산보험료부과점수(재산등급별 점수 60등급)
     · 국민건강보험법 시행규칙 제2조, [별표 1] 부양요건, [별표 1의2] 소득·재산요건(개정 2025.4.23)
     · 국민건강보험법 시행령 제44조 제1항: 보험료율 1만분의 719(7.19%), 재산보험료부과점수당 211.5원
     · 보건복지부 고시 제2025-222호(2026.1.1. 시행): 월별 보험료 상한 4,591,740원 / 하한 20,160원
     · 노인장기요양보험법 시행령 제4조: 장기요양보험료율 100만분의 9,448(0.9448%)
     · 노인장기요양보험법 제9조(2026.11.27. 시행) 및 부칙: 비율은 소수점 이하 다섯째자리 반올림 → 13.14%
     · 보건복지부 고시 제2025-221호(보험료 경감고시) 제9조: 임의계속가입자 보수월액보험료 50% 경감
     · 국고금관리법 제47조·국민건강보험법 제107조: 보험료 10원 미만 절사
   의존성 없음. 브라우저(window.HealthPlan)와 Node(module.exports) 모두 동작.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HealthPlan = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------------
     RULES — 2026년 확정 기준
     ------------------------------------------------------------------------ */
  var RULES = {
    version: '2026.12',
    asOf: '2026-12-14',
    basis: '2026년 보험료 기준 · 피부양자 기준은 현행 국민건강보험법 시행규칙 별표 1·1의2',
    lawName: '국민건강보험법 시행령 제44조, 보건복지부 고시 제2025-222호',

    // ① 보험료율 — 2026년
    rate: 0.0719,                 // 건강보험료율 7.19% (2025년 7.09% → +0.1%p)
    rateEmployeeShare: 0.03595,   // 직장가입자 본인 부담 50%
    ltcRate: 0.009448,            // 장기요양보험료율 0.9448% (소득 대비)
    ltcRatio: 0.1314,             // 건강보험료 대비 13.14% (2026년 11월분부터 고시 반영)
    ltcExact: 0.9448 / 7.19,      // 0.131404728789… (2026년 10월분까지)

    // ② 지역가입자 부과
    pointValue: 211.5,            // 재산보험료부과점수당 금액(원)
    propertyDeduction: 100000000, // 재산 기본공제 1억원
    incomeMinBase: 280000,        // 소득월액 28만원 이하 → 소득분은 최저보험료
    minPremium: 20160,            // 지역가입자 월별 보험료 하한(2026년)
    maxPremium: 4591740,          // 지역가입자 월별 보험료 상한(2026년)
    rentValueRate: 0.30,          // 전월세 평가: (보증금 + 월세×40) × 30%
    rentMultiplier: 40,
    workPensionRate: 0.5,         // 근로·연금소득은 50%만 반영
    financeExemptCap: 10000000,   // 이자·배당 합계 1,000만원 이하 → 합산 제외

    // ③ 피부양자 자격 기준 (시행규칙 별표 1 · 별표 1의2)
    dep: {
      incomeCap: 20000000,          // 모든 소득 합계 연 2,000만원 이하
      businessCap: 5000000,         // 사업소득 연 500만원 이하(사업자등록 없음·장애인·유공자)
      propertyCap: 540000000,       // 재산세 과세표준 5.4억원 이하
      propertyHighCap: 900000000,   // 5.4억 초과 ~ 9억 이하 + 소득 1,000만원 이하
      propertyHighIncomeCap: 10000000,
      siblingPropertyCap: 180000000 // 형제·자매 1.8억원 이하
    },

    // ④ 임의계속가입 (법 제110조)
    continual: {
      months: 36,                   // 최대 36개월
      discount: 0.5,                // 보수월액보험료 50% 경감(경감고시 제9조)
      extraIncomeThreshold: 20000000, // 보수 외 소득 연 2,000만원 초과분에 부과
      windowMonths: 4,              // 첫 지역보험료 납부기한+2개월 → 실무상 퇴직 후 3~4개월
      historyMonths: 18,            // 퇴직 전 18개월 중 통산 1년 이상
      historyDays: 365
    },

    // ⑤ 재산등급별 점수 60등급 (시행령 [별표 4], 재산금액 단위 만원 — 기본공제 후)
    grades: [
      { upTo: 450, score: 22 }, { upTo: 900, score: 44 }, { upTo: 1350, score: 66 },
      { upTo: 1800, score: 97 }, { upTo: 2250, score: 122 }, { upTo: 2700, score: 146 },
      { upTo: 3150, score: 171 }, { upTo: 3600, score: 195 }, { upTo: 4050, score: 219 },
      { upTo: 4500, score: 244 }, { upTo: 5020, score: 268 }, { upTo: 5590, score: 294 },
      { upTo: 6220, score: 320 }, { upTo: 6930, score: 344 }, { upTo: 7710, score: 365 },
      { upTo: 8590, score: 386 }, { upTo: 9570, score: 412 }, { upTo: 10700, score: 439 },
      { upTo: 11900, score: 465 }, { upTo: 13300, score: 490 }, { upTo: 14800, score: 516 },
      { upTo: 16400, score: 535 }, { upTo: 18300, score: 559 }, { upTo: 20400, score: 586 },
      { upTo: 22700, score: 611 }, { upTo: 25300, score: 637 }, { upTo: 28100, score: 659 },
      { upTo: 31300, score: 681 }, { upTo: 34900, score: 706 }, { upTo: 38800, score: 731 },
      { upTo: 43200, score: 757 }, { upTo: 48100, score: 785 }, { upTo: 53600, score: 812 },
      { upTo: 59700, score: 841 }, { upTo: 66500, score: 881 }, { upTo: 74000, score: 921 },
      { upTo: 82400, score: 961 }, { upTo: 91800, score: 1001 }, { upTo: 103000, score: 1041 },
      { upTo: 114000, score: 1091 }, { upTo: 127000, score: 1141 }, { upTo: 142000, score: 1191 },
      { upTo: 158000, score: 1241 }, { upTo: 176000, score: 1291 }, { upTo: 196000, score: 1341 },
      { upTo: 218000, score: 1391 }, { upTo: 242000, score: 1451 }, { upTo: 270000, score: 1511 },
      { upTo: 300000, score: 1571 }, { upTo: 330000, score: 1641 }, { upTo: 363000, score: 1711 },
      { upTo: 399300, score: 1781 }, { upTo: 439230, score: 1851 }, { upTo: 483153, score: 1921 },
      { upTo: 531468, score: 1991 }, { upTo: 584615, score: 2061 }, { upTo: 643077, score: 2131 },
      { upTo: 707385, score: 2201 }, { upTo: 778124, score: 2271 }, { upTo: Infinity, score: 2341 }
    ]
  };

  /* ------------------------------------------------------------------------
     유틸
     ------------------------------------------------------------------------ */
  function num(v) {
    var n = Number(v);
    if (!isFinite(n) || n < 0) return 0;
    return n;
  }
  function roundWon(v) { return Math.round(num(v)); }
  function floorWon(v) { return Math.floor(num(v)); }
  /** 10원 미만 절사 (국고금관리법 제47조) */
  function floor10(v) { return Math.floor(num(v) / 10) * 10; }
  function clamp(v, lo, hi) {
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }
  function bool(v) {
    return v === true || v === 'true' || v === 1 || v === '1' || v === 'on' || v === 'y';
  }
  function comma(n) {
    var s = String(Math.round(Number(n) || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function fmtWon(n) { return comma(n) + '원'; }
  /** 12345000 → "1,234.5만원" (1만원 미만은 원 단위) */
  function fmtMan(n) {
    var v = Number(n) || 0;
    if (Math.abs(v) < 10000) return fmtWon(v);
    var man = Math.round(v / 1000) / 10;
    var s = man.toFixed(1);
    var p = s.split('.');
    var ip = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (p[1] === '0' ? ip : ip + '.' + p[1]) + '만원';
  }
  function fmtPct(r, digits) {
    var d = typeof digits === 'number' ? digits : 2;
    var v = (Number(r) || 0) * 100;
    var s = v.toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s + '%';
  }
  function fmtMonths(n) { return String(Math.round(num(n))) + '개월'; }

  /* ------------------------------------------------------------------------
     재산 — 등급·점수·보험료
     ------------------------------------------------------------------------ */
  function propertyGrade(amount) {
    var won = Math.max(0, floorWon(amount));
    var man = Math.floor(won / 10000);   // 만원 미만 절사
    for (var i = 0; i < RULES.grades.length; i++) {
      if (man <= RULES.grades[i].upTo) {
        return {
          grade: i + 1,
          score: RULES.grades[i].score,
          upTo: RULES.grades[i].upTo,
          prev: i === 0 ? 0 : RULES.grades[i - 1].upTo,
          man: man
        };
      }
    }
    var last = RULES.grades[RULES.grades.length - 1];
    return { grade: RULES.grades.length, score: last.score, upTo: Infinity, prev: RULES.grades[RULES.grades.length - 2].upTo, man: man };
  }

  /** 전월세 평가액 = (보증금 + 월세 × 40) × 30% */
  function rentEvaluation(deposit, monthlyRent) {
    var d = num(deposit);
    var r = num(monthlyRent);
    if (d === 0 && r === 0) return 0;
    return floorWon((d + r * RULES.rentMultiplier) * RULES.rentValueRate);
  }

  /**
   * 세대 재산 부과 기초
   * 재산세 과세표준 합 + 전월세 평가액 − 1억원 → 등급별 점수 → 재산보험료
   * 전월세 평가는 주택·건물을 소유하지 않은 경우(재산 과세표준 0)에만 반영한다.
   */
  function propertyBase(input) {
    input = input || {};
    var own = num(input.propertyTaxBase) + num(input.extraPropertyTaxBase);
    var rentValue = 0;
    if (own === 0) rentValue = rentEvaluation(input.deposit, input.monthlyRent);
    var gross = own + rentValue;
    var base = Math.max(0, gross - RULES.propertyDeduction);
    var grade = base > 0 ? propertyGrade(base) : { grade: 0, score: 0, upTo: 0, prev: 0, man: 0 };
    var premium = base > 0 ? floorWon(grade.score * RULES.pointValue) : 0;
    return {
      ownTaxBase: own,
      rentValue: rentValue,
      gross: gross,
      deduction: RULES.propertyDeduction,
      base: base,
      grade: grade.grade,
      score: grade.score,
      gradeUpTo: grade.upTo,
      gradePrev: grade.prev,
      pointValue: RULES.pointValue,
      premium: premium
    };
  }

  /* ------------------------------------------------------------------------
     소득 — 소득월액·소득분 보험료
     세대 소득 = 사업·기타 100% + 이자·배당(1,000만 초과 시 전액) + 근로·연금 50%
     ------------------------------------------------------------------------ */
  function householdIncome(input) {
    input = input || {};
    var biz = num(input.bizIncome) + num(input.extraBizIncome);
    var other = num(input.otherIncome) + num(input.extraOtherIncome);
    var fin = num(input.finIncome) + num(input.extraFinIncome);
    var work = num(input.workIncome);
    var pension = num(input.pensionIncome);
    var extraWP = num(input.extraWorkPensionIncome);

    var finCounted = fin > RULES.financeExemptCap ? fin : 0;
    var workPension = (work + pension + extraWP) * RULES.workPensionRate;
    var annual = roundWon(biz + other + finCounted + workPension);

    return {
      biz: biz,
      other: other,
      finance: fin,
      financeCounted: finCounted,
      financeExempt: fin > 0 && fin <= RULES.financeExemptCap,
      work: work,
      pension: pension,
      extraWorkPension: extraWP,
      workPensionCounted: roundWon(workPension),
      annual: annual,
      monthly: Math.floor(annual / 12)
    };
  }

  function incomePremium(monthlyIncome) {
    var m = Math.max(0, floorWon(monthlyIncome));
    if (m <= RULES.incomeMinBase) {
      return { monthly: m, premium: RULES.minPremium, minApplied: true };
    }
    return { monthly: m, premium: floorWon(m * RULES.rate), minApplied: false };
  }

  /* ------------------------------------------------------------------------
     지역가입자 월 보험료
     건강보험료 = 소득분 + 재산분 (10원 미만 절사, 하한 20,160 · 상한 4,591,740)
     장기요양보험료 = 건강보험료 × 13.14% (10원 미만 절사)
     ------------------------------------------------------------------------ */
  function localPremium(input) {
    input = input || {};
    var inc = householdIncome(input);
    var ip = incomePremium(inc.monthly);
    var prop = propertyBase(input);

    var raw = ip.premium + prop.premium;
    var floored = floor10(raw);
    var health = clamp(floored, RULES.minPremium, RULES.maxPremium);
    var ltc = floor10(health * RULES.ltcRatio);

    return {
      income: inc,
      incomeMonthly: inc.monthly,
      incomePremium: ip.premium,
      minIncomeApplied: ip.minApplied,
      property: prop,
      propertyPremium: prop.premium,
      rawHealth: raw,
      health: health,
      cappedMax: floored > RULES.maxPremium,
      raisedMin: floored < RULES.minPremium,
      ltc: ltc,
      total: health + ltc,
      yearly: (health + ltc) * 12,
      yearlyHealth: health * 12,
      yearlyLtc: ltc * 12
    };
  }

  /* ------------------------------------------------------------------------
     피부양자 자격 판정
     ------------------------------------------------------------------------ */
  var RELATIONS = {
    spouse: '배우자',
    parent: '직계존속(부모·조부모)',
    child: '직계비속(자녀·손자녀)',
    childSpouse: '직계비속의 배우자(며느리·사위)',
    sibling: '형제·자매'
  };

  function ownIncomeTotal(input) {
    return num(input.bizIncome) + num(input.workIncome) + num(input.pensionIncome) +
      num(input.finIncome) + num(input.otherIncome);
  }
  function spouseIncomeTotal(input) {
    return num(input.spouseBizIncome) + num(input.spouseWorkIncome) + num(input.spousePensionIncome) +
      num(input.spouseFinIncome) + num(input.spouseOtherIncome);
  }

  /** 사업소득 요건 — {ok, kind, detail} */
  function businessRule(biz, hasReg, hasRental, disabled, label) {
    var b = num(biz);
    var cap = RULES.dep.businessCap;
    if (hasRental) {
      return {
        ok: false, kind: 'rental',
        detail: label + '주택임대소득이 있습니다 — 사업자등록 여부와 관계없이 피부양자에서 제외됩니다'
      };
    }
    if (disabled) {
      return {
        ok: b <= cap, kind: 'disabled',
        detail: label + '장애인·국가유공·보훈보상 상이자 — 사업소득 ' + fmtMan(b) +
          (b <= cap ? ' (연 500만원 이하로 사업소득이 없는 것으로 봄)' : ' (연 500만원 초과)')
      };
    }
    if (hasReg) {
      return {
        ok: b === 0, kind: 'registered',
        detail: label + '사업자등록이 있습니다 — 사업소득이 0원이어야 합니다(현재 ' + fmtMan(b) + ')'
      };
    }
    return {
      ok: b <= cap, kind: 'unregistered',
      detail: label + '사업자등록 없음 — 사업소득 ' + fmtMan(b) +
        (b <= cap ? ' (연 500만원 이하로 사업소득이 없는 것으로 봄)' : ' (연 500만원 초과)')
    };
  }

  /**
   * dependent(input) — 피부양자 자격 판정
   * input: relation, siblingStatus('under30'|'over65'|'disabled'|'none'), siblingUnmarried,
   *        bizIncome, workIncome, pensionIncome, finIncome, otherIncome,
   *        hasBusinessReg, hasRentalIncome, disabled,
   *        married, spouseBizIncome, spouseWorkIncome, spousePensionIncome, spouseFinIncome, spouseOtherIncome,
   *        spouseHasBusinessReg, spouseHasRentalIncome,
   *        propertyTaxBase
   */
  function dependent(input) {
    input = input || {};
    var relation = RELATIONS[input.relation] ? input.relation : 'parent';
    var siblingStatus = input.siblingStatus || 'none';
    var incomeTotal = ownIncomeTotal(input);
    var property = num(input.propertyTaxBase);
    var checks = [];
    var notes = [];

    function push(key, label, ok, detail, required) {
      checks.push({
        key: key, label: label, ok: !!ok, detail: detail || '',
        required: required === false ? false : true
      });
    }

    /* ① 부양요건 */
    if (relation === 'sibling') {
      var statusOk = siblingStatus === 'under30' || siblingStatus === 'over65' || siblingStatus === 'disabled';
      var unmarried = bool(input.siblingUnmarried);
      var detail;
      if (!statusOk) {
        detail = '형제·자매는 만 30세 미만, 만 65세 이상, 장애인·국가유공·보훈보상 상이자 중 하나여야 합니다';
      } else if (!unmarried) {
        detail = '형제·자매는 미혼이어야 합니다';
      } else {
        detail = '형제·자매 · ' +
          (siblingStatus === 'under30' ? '만 30세 미만' : siblingStatus === 'over65' ? '만 65세 이상' : '장애인·상이자') +
          ' · 미혼 — 부양요건 충족';
      }
      push('relation', '부양요건 — 형제·자매(미혼·연령·장애 요건)', statusOk && unmarried, detail);
    } else {
      push('relation', '부양요건 — ' + RELATIONS[relation], true,
        relation === 'spouse' ? '배우자는 동거 여부와 관계없이 부양요건을 충족합니다'
          : '직계존비속과 그 배우자는 부양요건을 충족합니다');
    }

    /* ② 소득 합계 2,000만원 */
    push('income', '모든 소득 합계 연 2,000만원 이하', incomeTotal <= RULES.dep.incomeCap,
      incomeTotal <= RULES.dep.incomeCap
        ? '소득 합계 ' + fmtMan(incomeTotal) + ' — 요건 충족'
        : '소득 합계 ' + fmtMan(incomeTotal) + ' — 기준보다 ' + fmtMan(incomeTotal - RULES.dep.incomeCap) + ' 초과');

    /* ③ 사업소득 요건 */
    var biz = businessRule(input.bizIncome, bool(input.hasBusinessReg), bool(input.hasRentalIncome), bool(input.disabled), '');
    push('business', '사업소득 요건', biz.ok, biz.detail);

    /* ④ 기혼 — 부부 모두 소득요건 */
    if (bool(input.married)) {
      if (relation === 'spouse') {
        push('couple', '기혼 — 부부 모두 소득요건', true,
          '배우자를 등록하는 경우 부부 소득요건은 충족된 것으로 봅니다(등록 대상자가 곧 직장가입자 본인)',
          false);
      } else {
        var sTotal = spouseIncomeTotal(input);
        var sBiz = businessRule(input.spouseBizIncome, bool(input.spouseHasBusinessReg),
          bool(input.spouseHasRentalIncome), false, '배우자 — ');
        var coupleOk = sTotal <= RULES.dep.incomeCap && sBiz.ok;
        push('couple', '기혼 — 배우자도 소득요건 충족', coupleOk,
          coupleOk
            ? '배우자 소득 합계 ' + fmtMan(sTotal) + ' — 요건 충족'
            : '배우자 소득 합계 ' + fmtMan(sTotal) + (sTotal > RULES.dep.incomeCap ? ' — 2,000만원 초과' : '') +
              (sBiz.ok ? '' : ' · ' + sBiz.detail));
      }
    }

    /* ⑤ 재산요건 */
    var propOk;
    var propDetail;
    if (relation === 'sibling') {
      propOk = property <= RULES.dep.siblingPropertyCap;
      propDetail = '재산세 과세표준 ' + fmtMan(property) +
        (propOk ? ' — 형제·자매 기준 1억 8,000만원 이하' : ' — 형제·자매 기준 1억 8,000만원 초과');
    } else if (property <= RULES.dep.propertyCap) {
      propOk = true;
      propDetail = '재산세 과세표준 ' + fmtMan(property) + ' — 5억 4,000만원 이하';
    } else if (property <= RULES.dep.propertyHighCap) {
      propOk = incomeTotal <= RULES.dep.propertyHighIncomeCap;
      propDetail = '재산세 과세표준 ' + fmtMan(property) + ' — 5.4억 초과~9억 구간이라 소득 1,000만원 이하여야 합니다(현재 ' +
        fmtMan(incomeTotal) + ')';
    } else {
      propOk = false;
      propDetail = '재산세 과세표준 ' + fmtMan(property) + ' — 9억원 초과로 소득과 관계없이 탈락합니다';
    }
    push('property', '재산세 과세표준 기준', propOk, propDetail);

    /* 이자·배당 1,000만원 이하 비합산 규정 — 판정이 갈리는 경우만 안내 */
    var fin = num(input.finIncome);
    if (fin > 0 && fin <= RULES.financeExemptCap) {
      var withoutFin = incomeTotal - fin;
      var flips = (incomeTotal > RULES.dep.incomeCap && withoutFin <= RULES.dep.incomeCap) ||
        (property > RULES.dep.propertyCap && property <= RULES.dep.propertyHighCap &&
          incomeTotal > RULES.dep.propertyHighIncomeCap && withoutFin <= RULES.dep.propertyHighIncomeCap);
      if (flips) {
        notes.push('이자·배당 ' + fmtMan(fin) + '을 빼면 기준을 통과합니다. 이자·배당 합계 1,000만원 이하를 소득에 합산하지 않는 규정이 피부양자 판정에도 적용되는지는 공단 판정이 필요합니다(1577-1000).');
      }
    }
    if (property > RULES.dep.propertyCap && property <= RULES.dep.propertyHighCap) {
      notes.push('재산 5억 4,000만원 초과~9억원 구간은 소득 1,000만원 이하일 때만 피부양자가 됩니다. 소득이 조금이라도 늘면 바로 탈락합니다.');
    }
    if (relation === 'sibling' && siblingStatus === 'none') {
      notes.push('형제·자매는 만 30세 미만·만 65세 이상·장애인·국가유공·보훈보상 상이자만 피부양자가 될 수 있고, 미혼이어야 합니다.');
    }

    var failed = checks.filter(function (c) { return c.required && !c.ok; });
    var eligible = failed.length === 0;

    return {
      eligible: eligible,
      relation: relation,
      relationLabel: RELATIONS[relation],
      incomeTotal: incomeTotal,
      property: property,
      checks: checks,
      failed: failed.map(function (c) { return c.key; }),
      reasons: failed.map(function (c) { return c.detail; }),
      notes: notes
    };
  }

  /* ------------------------------------------------------------------------
     임의계속가입 (법 제110조) — 퇴직 전 직장가입자 보험료 수준 유지
     보험료 = 최근 12개월 평균 보수월액 × 7.19% × 50%(경감) + 보수 외 소득월액보험료
     ------------------------------------------------------------------------ */
  function continual(input) {
    input = input || {};
    var avgPay = num(input.avgPay);
    var extraIncome = num(input.extraIncome);
    var months = num(input.retireMonths);
    var historyOk = input.historyOk === undefined ? true : bool(input.historyOk);
    var windowOk = input.windowOk === undefined ? true : bool(input.windowOk);

    var basePremium = floorWon(avgPay * RULES.rate);
    var discount = floorWon(basePremium * RULES.continual.discount);
    var payPremium = floor10(basePremium - discount);

    var extraMonthly = floorWon(Math.max(0, extraIncome - RULES.continual.extraIncomeThreshold) / 12);
    var extraPremium = floorWon(extraMonthly * RULES.rate);

    var health = floor10(payPremium + extraPremium);
    var ltc = floor10(health * RULES.ltcRatio);
    var total = health + ltc;

    var remain = clamp(RULES.continual.months - months, 0, RULES.continual.months);

    var eligible = avgPay > 0 && historyOk && windowOk && remain > 0;

    return {
      enabled: true,
      eligible: eligible,
      avgPay: avgPay,
      basePremium: basePremium,
      discount: discount,
      payPremium: payPremium,
      extraIncome: extraIncome,
      extraIncomeCounted: Math.max(0, extraIncome - RULES.continual.extraIncomeThreshold),
      extraMonthly: extraMonthly,
      extraPremium: extraPremium,
      health: health,
      ltc: ltc,
      total: total,
      yearly: total * 12,
      months: months,
      remainMonths: remain,
      historyOk: historyOk,
      windowOk: windowOk,
      reasons: []
    };
  }

  /* ------------------------------------------------------------------------
     종합 판정
     ------------------------------------------------------------------------ */
  function assess(input) {
    input = input || {};
    var dep = dependent(input);
    var local = localPremium(input);

    var cont = null;
    if (bool(input.retired)) cont = continual(input);

    var verdict = 'local';
    var better = 'local';
    var diff = 0;

    if (dep.eligible) {
      verdict = 'dependent';
      better = 'dependent';
      diff = local.total;
    } else if (cont && cont.eligible) {
      if (cont.total <= local.total) {
        verdict = 'continual';
        better = 'continual';
        diff = local.total - cont.total;
      } else {
        verdict = 'local';
        better = 'local';
        diff = cont.total - local.total;
      }
    }

    var notes = dep.notes.slice(0);
    if (local.cappedMax) {
      notes.push('소득·재산이 많아 월 보험료 상한(' + fmtWon(RULES.maxPremium) + ')이 적용됐습니다.');
    }
    if (local.minIncomeApplied) {
      notes.push('소득월액이 28만원 이하라 소득분에 최저보험료 ' + fmtWon(RULES.minPremium) + '을 적용하고 재산분을 더했습니다.');
    }
    if (local.property.rentValue > 0) {
      notes.push('주택을 소유하지 않아 전월세를 (보증금 + 월세×40) × 30% = ' + fmtWon(local.property.rentValue) + '으로 평가했습니다.');
    }
    if (local.property.ownTaxBase > 0 && (num(input.deposit) > 0 || num(input.monthlyRent) > 0)) {
      notes.push('재산세 과세표준이 있어 전월세 평가는 반영하지 않았습니다. 주택·건물을 소유한 경우 임차료는 재산 점수에 들어가지 않습니다.');
    }
    if (local.property.financeExempt && false) { /* noop */ }
    if (local.income.financeExempt) {
      notes.push('이자·배당 ' + fmtMan(local.income.finance) + '은 1,000만원 이하라 보험료 소득에서 제외했습니다.');
    }
    notes.push('주택담보·전세자금 대출 공제, 농어촌·노인세대 경감, 한시적 감액은 반영하지 않았습니다. 해당되면 실제 고지액이 더 낮습니다.');

    return {
      ok: true,
      input: input,
      dependent: dep,
      local: local,
      continual: cont,
      verdict: verdict,
      better: better,
      diff: diff,
      notes: notes,
      rules: {
        rate: RULES.rate,
        pointValue: RULES.pointValue,
        minPremium: RULES.minPremium,
        maxPremium: RULES.maxPremium,
        ltcRatio: RULES.ltcRatio
      }
    };
  }

  /* ------------------------------------------------------------------------
     복사용 요약문
     ------------------------------------------------------------------------ */
  function summaryText(result, opts) {
    opts = opts || {};
    if (!result || !result.ok) return '계산 결과가 없습니다.';
    var r = result;
    var d = r.dependent;
    var l = r.local;
    var L = [];
    L.push('[2026년 건강보험 피부양자·지역가입자 계산]');
    L.push('· 대상: ' + d.relationLabel + ' · 소득 합계 ' + fmtMan(d.incomeTotal) + ' · 재산 과세표준 ' + fmtMan(d.property));
    L.push('· 피부양자 판정: ' + (d.eligible
      ? '유지 가능 (보험료 0원)'
      : '탈락 — ' + d.reasons.filter(function (x) { return x; }).length + '개 요건 미충족'));
    if (!d.eligible) {
      d.failed.forEach(function (key) {
        var c = d.checks.filter(function (x) { return x.key === key; })[0];
        if (c) L.push('   - ' + c.label + ': ' + c.detail);
      });
    }
    L.push('· 지역가입자 월 보험료: 건강보험료 ' + fmtWon(l.health) +
      ' + 장기요양보험료 ' + fmtWon(l.ltc) + ' = ' + fmtWon(l.total) +
      ' (연 ' + fmtWon(l.yearly) + ')');
    L.push('   - 소득분 ' + fmtWon(l.incomePremium) + ' (소득월액 ' + fmtWon(l.incomeMonthly) + ')');
    L.push('   - 재산분 ' + fmtWon(l.propertyPremium) + ' (' + l.property.score + '점 × ' + RULES.pointValue + '원)' +
      (l.property.rentValue > 0 ? ' — 전월세 평가 ' + fmtWon(l.property.rentValue) + ' 반영' : ''));
    if (r.continual && r.continual.enabled) {
      var c = r.continual;
      L.push('· 임의계속가입: ' + (c.eligible
        ? '월 ' + fmtWon(c.total) + ' (평균 보수월액 ' + fmtMan(c.avgPay) + ' × 7.19% × 50% 경감) · 남은 기간 ' + c.remainMonths + '개월'
        : '요건 미충족(평균 보수월액·가입 이력·신청 기한·남은 기간 확인)'));
      if (c.eligible) {
        L.push('· 비교: ' + (r.better === 'continual'
          ? '임의계속가입이 월 ' + fmtWon(r.diff) + ' 더 저렴합니다'
          : '지역가입자가 월 ' + fmtWon(r.diff) + ' 더 저렴합니다'));
      }
    }
    L.push('· 결론: ' + (r.verdict === 'dependent'
      ? '피부양자 유지 — 보험료 0원'
      : r.verdict === 'continual'
        ? '임의계속가입 신청이 유리'
        : '지역가입자로 월 ' + fmtWon(r.local.total) + ' 납부'));
    if (opts.url) L.push('· 내 조건으로 다시 계산: ' + opts.url);
    L.push('※ 2026년 기준(보험료율 7.19%, 재산 점수당 211.5원, 장기요양 13.14%)으로 계산한 추정치입니다. 실제 고지액은 공단 확인이 필요합니다.');
    return L.join('\n');
  }

  return {
    RULES: RULES,
    RELATIONS: RELATIONS,
    propertyGrade: propertyGrade,
    rentEvaluation: rentEvaluation,
    propertyBase: propertyBase,
    householdIncome: householdIncome,
    incomePremium: incomePremium,
    localPremium: localPremium,
    dependent: dependent,
    continual: continual,
    assess: assess,
    summaryText: summaryText,
    fmtWon: fmtWon,
    fmtMan: fmtMan,
    fmtPct: fmtPct,
    comma: comma,
    floor10: floor10
  };
});
