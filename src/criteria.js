// PBS Growth Hormone Program, somatropin paediatric INITIAL treatment criteria.
// Source: Schedule of Pharmaceutical Benefits, Growth Hormone Program, effective 1 December 2026 (pp 55 to 64).
// Somapacitan and somatrogon share the SSSG and BGHD initial criteria (FAQ July 2026; Schedule pp 9 to 40).
// Each criterion is a node: leaf {label, v: true|false|null, d: detail} or {op:'and'|'or', label, kids}.
(function (root) {
  'use strict';
  const E = root.GHEngine;

  function and3(vs) { if (vs.some(v => v === false)) return false; if (vs.some(v => v === null)) return null; return true; }
  function or3(vs) { if (vs.some(v => v === true)) return true; if (vs.some(v => v === null)) return null; return false; }
  function evalNode(n) { if (!n.op) return n.v; const vs = n.kids.map(evalNode); n.v = n.op === 'and' ? and3(vs) : or3(vs); return n.v; }
  const leaf = (label, v, d, gap) => ({ label, v, d: d || '', gap: v === false && gap ? gap : '' });
  const AND = (label, kids) => ({ op: 'and', label, kids });
  const OR = (label, kids) => ({ op: 'or', label, kids });
  const f2 = x => Number(x).toFixed(2);

  const DAY = 86400000;
  function fmtDate(t) { const d = new Date(t); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear(); }

  // Threshold solvers. They search the same step functions the PBS uses (Z rounded to 2 dp, then CSND lookup),
  // so the value returned is the exact boundary of qualification, not an approximation from the normal curve.
  function bisect(pred, lo, hi, trueAtLow) {
    for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (pred(mid) === trueAtLow) lo = mid; else hi = mid; }
    return trueAtLow ? lo : hi;
  }
  function boundary(pred, lo, hi, trueAtLow, step) {
    if (pred(lo) !== trueAtLow || pred(hi) === trueAtLow) return null;
    const x = bisect(pred, lo, hi, trueAtLow);
    let v = trueAtLow ? Math.floor(x / step + 1e-9) * step : Math.ceil(x / step - 1e-9) * step;
    for (let i = 0; i < 5 && !pred(v); i++) v += trueAtLow ? -step : step;
    return Number(v.toFixed(4));
  }
  const pctHeight = (P, h) => { const r = E.sds('HGH', P.sex, P.ageM, h); return r.error ? NaN : Math.round(r.probability * 10000) / 100; };
  const pctGV = (P, gv) => { const r = E.gvpba(P.sex, P.ba, gv, P.sdRule); return r.error ? NaN : Math.round(r.probability * 10000) / 100; };
  const CMP = { le: (a, b) => a <= b, lt: (a, b) => a < b, gt: (a, b) => a > b };
  // Height (cm, 0.1 precision) at which the height percentile condition flips
  function heightGap(P, cmp, lim) {
    if (P.ageM == null || P.h == null) return '';
    const pred = h => CMP[cmp](pctHeight(P, h), lim);
    const atLow = cmp !== 'gt';
    const hb = boundary(pred, 20, 250, atLow, 0.1);
    if (hb == null) return '';
    const diff = Math.abs(P.h - hb);
    return atLow ? `Height of ${hb.toFixed(1)} cm or less (${diff.toFixed(1)} cm below the measured ${P.h} cm)`
                 : `Height of ${hb.toFixed(1)} cm or more (${diff.toFixed(1)} cm above the measured ${P.h} cm)`;
  }
  // Growth velocity statement plus the equivalent difference in height gain over the same interval
  function gvStatement(P, gvb, atLow) {
    const diffGV = Math.abs(P.gv - gvb);
    let s = atLow ? `GV of ${gvb.toFixed(2)} cm/y or less (${diffGV.toFixed(2)} cm/y slower than the measured ${P.gv.toFixed(2)})`
                  : `GV of ${gvb.toFixed(2)} cm/y or more (${diffGV.toFixed(2)} cm/y faster than the measured ${P.gv.toFixed(2)})`;
    if (P.d1 != null && P.d2 != null && P.h1 != null && P.h != null) {
      // Current height (0.1 cm, as measured) that would give a qualifying GV over the same interval
      const days = E.daysBetween(P.d1, P.d2);
      const exact = P.h1 + gvb * days / 365.25;
      const hq = atLow ? Math.floor(exact * 10 + 1e-9) / 10 : Math.ceil(exact * 10 - 1e-9) / 10;
      s += `; over this interval, a current height of ${hq.toFixed(1)} cm or ${atLow ? 'less' : 'more'} (${Math.abs(P.h - hq).toFixed(1)} cm ${atLow ? 'less' : 'more'} growth)`;
    }
    return s;
  }
  function gvPctGap(P, cmp) {
    if (P.gv == null || P.ba == null) return '';
    const pred = g => CMP[cmp](pctGV(P, g), 25);
    const atLow = cmp !== 'gt';
    const gb = boundary(pred, -20, 60, atLow, 0.01);
    return gb == null ? '' : gvStatement(P, gb, atLow);
  }

  function addMonths(t, m) { const d = new Date(t); const y = d.getUTCFullYear(), mo = d.getUTCMonth() + m, day = d.getUTCDate(); const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(); return Date.UTC(y, mo, Math.min(day, last)); }

  // P: patient facts computed by the page. All may be null.
  // {sex, ca, ba, hPct, gvPct, gv, d1, d2, app, h, pIBW}
  function olderChild(P) {
    const caT = P.sex === 'M' ? 12 : 10, baT = P.sex === 'M' ? 10 : 8;
    if ((P.ca != null && P.ca >= caT) || (P.ba != null && P.ba >= baT)) return true;
    if (P.ba == null && P.ca != null && P.ca <= 2.5) return false; // bone age not required at this age
    if (P.ca == null || P.ba == null) return null;
    return false;
  }
  function intervalLeaf(P, months, label) {
    if (P.d1 == null || P.d2 == null) return leaf(label, null, 'Needs an earlier measurement');
    const ok = addMonths(P.d1, months) <= P.d2;
    const span = E.daysBetween(P.d1, P.d2) / 30.4375;
    const short = E.daysBetween(P.d2, addMonths(P.d1, months));
    return leaf(label, ok, `${span.toFixed(1)} months of data; minimum ${months}`,
      `${short} more day${short === 1 ? '' : 's'} of data: current measurement on or after ${fmtDate(addMonths(P.d1, months))}, or an earlier measurement on or before ${fmtDate(addMonths(P.d2, -months))}`);
  }
  // Growth data requirement: 12 months, or 6 months for an older child.
  function dataLeaf(P) {
    const oc = olderChild(P);
    if (oc === null) return leaf('Growth data: 12 months (6 months if older child)', null, 'Needs age and bone age');
    return intervalLeaf(P, oc ? 6 : 12, 'Growth data: ' + (oc ? '6 months (older child)' : '12 months'));
  }
  function recentLeaf(P) {
    if (P.d2 == null || P.app == null) return leaf('Most recent measurement no more than 3 months old', null, 'Needs dates');
    const ok = P.d2 >= addMonths(P.app, -3) && P.d2 <= P.app;
    return leaf('Most recent measurement no more than 3 months old', ok, `Measured ${E.daysBetween(P.d2, P.app)} days before the application date`,
      P.d2 > P.app ? 'Measurement is after the application date' : `New measurement on or after ${fmtDate(addMonths(P.app, -3))} (${E.daysBetween(P.d2, addMonths(P.app, -3))} days later than the current one)`);
  }

  // Growth components
  const H = {
    le1: P => leaf('Height at or below 1st percentile', P.hPct == null ? null : P.hPct <= 1, P.hPct == null ? 'Needs height' : `Height percentile ${f2(P.hPct)}`, P.hPct > 1 ? heightGap(P, 'le', 1) : ''),
    gt1: P => leaf('Height above 1st percentile', P.hPct == null ? null : P.hPct > 1, P.hPct == null ? 'Needs height' : `Height percentile ${f2(P.hPct)}`),
    in1to25: P => leaf('Height above 1st and at or below 25th percentile', P.hPct == null ? null : P.hPct > 1 && P.hPct <= 25, P.hPct == null ? 'Needs height' : `Height percentile ${f2(P.hPct)}`, P.hPct > 25 ? heightGap(P, 'le', 25) : '')
  };
  // GV for bone age vs 25th percentile. cmp: 'lt' (below), 'le' (at or below), 'gt' (above)
  function gvBA(P, cmp) {
    const words = { lt: 'below', le: 'at or below', gt: 'above' }[cmp];
    const label = `GV ${words} 25th percentile for bone age and sex`;
    let v = null, d;
    if (P.gvPctError) { v = false; d = P.gvPctError; }
    else if (P.gvPct == null) d = 'Needs both measurements and bone age';
    else { v = CMP[cmp](P.gvPct, 25); d = `GV percentile ${f2(P.gvPct)}`; }
    return AND(label, [leaf(label, v, d, v === false && !P.gvPctError ? gvPctGap(P, cmp) : ''), dataLeaf(P)]);
  }
  // Annual GV thresholds for young children. cmp 'le' (or less) or 'gt' (greater than)
  function gvAbs(P, cm, ageLimit, useBA, cmp) {
    const ageTxt = useBA ? `bone or chronological age ${ageLimit} years or less` : `chronological age ${ageLimit} years or less`;
    const label = `Annual GV ${cmp === 'le' ? cm + ' cm/y or less' : 'greater than ' + cm + ' cm/y'} with ${ageTxt}`;
    let ageOK = null;
    if ((P.ca != null && P.ca <= ageLimit) || (useBA && P.ba != null && P.ba <= ageLimit)) ageOK = true;
    else if (P.ca != null && (!useBA || P.ba != null)) ageOK = false;
    const ageLeaf = leaf(ageTxt, ageOK, ageOK === false ? 'Not applicable at this age' : '');
    const gvOK = P.gv == null ? null : (cmp === 'le' ? P.gv <= cm : P.gv > cm);
    const gvLeaf = leaf(label, gvOK, P.gv == null ? 'Needs both measurements' : `GV ${P.gv.toFixed(2)} cm/y`,
      gvOK === false ? gvStatement(P, cmp === 'le' ? cm : cm + 0.01, cmp === 'le') : '');
    const node = AND(label, [ageLeaf, gvLeaf, intervalLeaf(P, 12, 'Growth data: 12 months')]);
    node.na = ageOK === false;
    return node;
  }
  const BA_LIMIT = P => {
    const lim = P.sex === 'M' ? 15.5 : 13.5, label = `Bone age below ${lim} years`;
    if (P.ba == null && P.ca != null && P.ca <= 2.5) return leaf(label, true, 'Bone age not required at chronological age 2.5 years or less');
    return leaf(label, P.ba == null ? null : P.ba < lim, P.ba == null ? 'Needs bone age' : `Bone age ${P.ba.toFixed(2)} y`,
      P.ba != null ? `Bone age is ${(P.ba - lim).toFixed(2)} y at or over the limit; this cannot be met` : '');
  };
  const HT_CAP = P => { const lim = P.sex === 'M' ? 167.7 : 155.0; return leaf(`Height below ${lim.toFixed(1)} cm`, P.h == null ? null : P.h < lim, P.h == null ? 'Needs height' : `Height ${P.h} cm`,
      P.h != null ? `Height is ${(P.h - lim).toFixed(1)} cm at or over the limit; this cannot be met` : ''); };

  // Bone age X-ray within the last 12 months of the application (not required at chronological age 2.5 years or less)
  const BA_RECENT = P => {
    const label = 'Bone age X-ray within the last 12 months';
    if (P.ca != null && P.ca <= 2.5) return leaf(label, true, 'Not required at chronological age 2.5 years or less');
    if (P.baDate == null) return leaf(label, null, 'Enter the bone age date');
    if (P.app == null) return leaf(label, null, 'Enter the application date');
    const ok = P.baDate >= addMonths(P.app, -12) && P.baDate <= P.app;
    return leaf(label, ok, `X-ray ${(E.daysBetween(P.baDate, P.app) / 30.4375).toFixed(1)} months before the application date`,
      P.baDate > P.app ? 'X-ray is after the application date' : `Repeat bone age: X-ray on or after ${fmtDate(addMonths(P.app, -12))}`);
  };

  // Clinical (prescriber-confirmed) items
  const BIOCHEM = { type: 'select', key: 'biochem', label: 'Biochemical GH deficiency (peak GH below 10 mU/L or at or below 3.3 µg/L)', options: [
    ['', 'Select'], ['ok', 'On 2 pharmacological stimulation tests'], ['ok', 'On 1 pharmacological and 1 physiological test'],
    ['ok', 'On 1 test plus other evidence (imaging, midline defect, genetic, other pituitary deficits)'], ['ok', 'On 1 test plus low IGF-1'], ['ok', 'On 1 test plus low IGFBP-3'], ['bad', 'Not demonstrated']] };
  const COMMON = [
    { type: 'check', key: 'malig', label: 'No condition with a known risk of malignancy (e.g. Down or Bloom syndrome)' },
    { type: 'check', key: 'tumour', label: 'No active tumour or evidence of tumour growth or activity' },
    { type: 'check', key: 'prev', label: 'Not previously treated under the PBS S100 Growth Hormone Program' },
    { type: 'check', key: 'spec', label: 'Treated by a paediatric endocrinologist, or a general paediatrician with a nominated paediatric endocrinologist' }
  ];

  const C = {
    sssg: {
      xray: true,
      name: 'Short stature and slow growth', also: 'Also somapacitan and somatrogon',
      clinical: [{ type: 'select', key: 'mcd', label: 'Maturational or constitutional delay', options: [['', 'Select'], ['ok', 'No'], ['ok', 'Yes']] }, ...COMMON],
      build: (P, X) => {
        const n = [
          AND('Growth', [H.le1(P), OR('and slow growth', [gvBA(P, 'lt'), gvAbs(P, 8, 2.5, true, 'le')])]),
          dataLeaf(P), recentLeaf(P), BA_LIMIT(P), HT_CAP(P)
        ];
        if (X.mcd === 'yes') {
          const lim = P.sex === 'M' ? 160.1 : 148.0;
          n.push(leaf(`Estimated mature height below ${lim} cm (delay present)`, X.emh == null ? null : X.emh < lim, X.emh == null ? 'Enter estimated mature height' : `Estimated mature height ${X.emh} cm`,
            X.emh != null ? `Estimated mature height below ${lim} cm (${(X.emh - lim + 0.1).toFixed(1)} cm lower)` : ''));
        }
        return n;
      }
    },
    bghd: {
      xray: true,
      name: 'Short stature associated with biochemical GH deficiency', also: 'Also somapacitan and somatrogon',
      clinical: [BIOCHEM, { type: 'check', key: 'notic', label: 'GH deficiency not secondary to an intracranial lesion or cranial irradiation' }, ...COMMON],
      build: P => [
        OR('Growth', [H.le1(P),
          AND('Height 1st to 25th with slow growth', [H.in1to25(P), OR('slow growth', [gvBA(P, 'lt'), gvAbs(P, 14, 2, false, 'le'), gvAbs(P, 8, 2.5, true, 'le')])])]),
        recentLeaf(P), BA_LIMIT(P)
      ]
    },
    icl: {
      xray: true,
      name: 'Growth retardation secondary to an intracranial lesion, or cranial irradiation',
      clinical: [{ type: 'select', key: 'lesion', label: 'Aetiology', options: [['', 'Select'], ['ok', 'Intracranial lesion under appropriate observation and management'], ['ok', 'Cranial irradiation without intracranial lesion, under observation and management'], ['bad', 'Neither']] }, BIOCHEM, ...COMMON],
      build: P => [
        OR('Growth', [H.le1(P),
          AND('Height above 1st with slow growth', [H.gt1(P), OR('slow growth', [gvBA(P, 'lt'), gvAbs(P, 14, 2, false, 'le'), gvAbs(P, 8, 2.5, true, 'le')])])]),
        recentLeaf(P), BA_LIMIT(P)
      ]
    },
    neo: {
      name: 'Risk of hypoglycaemia secondary to GH deficiency in neonates/infants',
      clinical: [{ type: 'check', key: 'hypo', label: 'Documented clinical risk of hypoglycaemia' }, { type: 'check', key: 'hypoGH', label: 'Documented evidence that the risk is secondary to biochemical GH deficiency' }, ...COMMON],
      build: P => [leaf('Chronological age below 2 years', P.ca == null ? null : P.ca < 2, P.ca == null ? 'Needs dates' : `Age ${P.ca.toFixed(2)} y`), recentLeaf(P)]
    },
    pp: {
      xray: true,
      name: 'Biochemical GH deficiency and precocious puberty',
      clinical: [{ type: 'check', key: 'pub', label: 'Puberty began early (male Tanner 2 or testes 4 mL or more before 9 y; female Tanner 2 before 8 y, or menarche before 10 y)' },
        BIOCHEM, { type: 'check', key: 'gnrh', label: 'Receiving GnRH agonist therapy for pubertal suppression' }, ...COMMON],
      build: P => [dataLeaf(P), recentLeaf(P), BA_LIMIT(P)]
    },
    hyp: {
      xray: true,
      name: 'Hypothalamic-pituitary disease secondary to a structural lesion, with hypothalamic obesity driven growth',
      clinical: [{ type: 'select', key: 'les', label: 'Structural lesion', options: [['', 'Select'], ['ok', 'Not neoplastic'], ['ok', 'Neoplastic, 12 months observation after all treatment completed'], ['ok', 'Neoplastic, unsafe to treat, 12 months observation since diagnosis'], ['bad', 'None of these']] },
        BIOCHEM, { type: 'check', key: 'oth', label: 'Other hypothalamic or pituitary hormone deficits (ACTH, TSH, GnRH, ADH)' }, { type: 'check', key: 'hob', label: 'Hypothalamic obesity' },
        { type: 'check', key: 'repl', label: 'GH testing done while other pituitary deficits adequately replaced' }, ...COMMON],
      build: P => [
        OR('Growth (preserved growth)', [gvBA(P, 'gt'), gvAbs(P, 14, 2, false, 'gt'), gvAbs(P, 8, 2.5, true, 'gt')]),
        dataLeaf(P), recentLeaf(P), BA_LIMIT(P)
      ]
    },
    ts: {
      xray: true,
      name: 'Short stature associated with Turner syndrome', femaleOnly: true,
      clinical: [{ type: 'select', key: 'kary', label: 'Genetically proven Turner syndrome, gender of rearing female', options: [['', 'Select'], ['ok', '45,X'], ['ok', 'Mosaic 45,X/46,XX'], ['ok', 'X loss or rearrangement (isochromosome, ring, partial deletion)'], ['bad', 'Not confirmed']] }, ...COMMON],
      build: P => [
        leaf('Female', P.sex == null ? null : P.sex === 'F', ''),
        leaf('Height below 155.0 cm', P.h == null ? null : P.h < 155.0, P.h == null ? 'Needs height' : `Height ${P.h} cm`, P.h != null ? `Height is ${(P.h - 155).toFixed(1)} cm at or over the limit; this cannot be met` : ''),
        leaf('Bone age below 13.5 years', P.ba == null ? null : P.ba < 13.5, P.ba == null ? 'Needs bone age' : `Bone age ${P.ba.toFixed(2)} y`, P.ba != null ? `Bone age is ${(P.ba - 13.5).toFixed(2)} y at or over the limit; this cannot be met` : ''),
        dataLeaf(P), recentLeaf(P)
      ]
    },
    shox: {
      xray: true,
      name: 'Short stature due to SHOX gene disorders',
      clinical: [{ type: 'select', key: 'shox', label: 'SHOX diagnosis', options: [['', 'Select'], ['ok', 'Karyotype confirms SHOX mutation/deletion, no mixed gonadal dysgenesis'], ['ok', 'Mixed gonadal dysgenesis, with gonadoblastoma management plan'], ['bad', 'Not confirmed']] },
        { type: 'check', key: 'malig', label: 'No condition with a known risk of malignancy (gonadoblastoma secondary to mixed gonadal dysgenesis excepted)' }, ...COMMON.slice(1)],
      build: P => [
        AND('Growth', [H.le1(P), OR('and slow growth', [gvBA(P, 'lt'), gvAbs(P, 14, 2, false, 'le'), gvAbs(P, 8, 2.5, true, 'le')])]),
        dataLeaf(P), recentLeaf(P), HT_CAP(P), BA_LIMIT(P)
      ]
    },
    cri: {
      xray: true,
      name: 'Short stature associated with chronic renal insufficiency',
      clinical: [{ type: 'check', key: 'gfr', label: 'eGFR below 30 mL/min/1.73 m² (creatinine clearance, DTPA, or height/creatinine formula)' },
        { type: 'select', key: 'tx', label: 'Renal transplant', options: [['', 'Select'], ['ok', 'No transplant'], ['ok', 'Transplant, 12 months observation completed'], ['bad', 'Transplant within the last 12 months']] }, ...COMMON],
      build: P => [
        OR('Growth', [H.le1(P),
          AND('Height 1st to 25th with slow growth', [H.in1to25(P), OR('slow growth', [gvBA(P, 'le'), gvAbs(P, 14, 2, false, 'le'), gvAbs(P, 8, 2.5, true, 'le')])])]),
        recentLeaf(P), HT_CAP(P), BA_LIMIT(P)
      ]
    },
    pws: {
      name: 'Short stature and poor body composition due to Prader-Willi syndrome',
      clinical: [{ type: 'select', key: 'pwsdx', label: 'Diagnosis', options: [['', 'Select'], ['ok', 'Genetically proven'], ['ok', 'Clinical diagnosis confirmed by a clinical geneticist'], ['bad', 'Not confirmed']] },
        { type: 'select', key: 'psg', label: 'Polysomnography within the last 12 months', options: [['', 'Select'], ['ok', 'No sleep disorder'], ['ok', 'Sleep disorder not requiring treatment'], ['ok', 'Sleep disorder currently treated'], ['bad', 'Not done, or untreated disorder needing treatment']] }, ...COMMON],
      build: P => [
        leaf('Not uncontrolled morbid obesity (weight not above 200% of IBW)', P.pIBW == null ? null : P.pIBW <= 200, P.pIBW == null ? 'Needs weight' : `${P.pIBW.toFixed(0)}% of ideal body weight`,
          P.ibwKg != null && P.wt != null ? `Weight of ${(2 * P.ibwKg).toFixed(1)} kg or less (${(P.wt - 2 * P.ibwKg).toFixed(1)} kg above that)` : ''),
        leaf('Chronological age below 18 years', P.ca == null ? null : P.ca < 18, P.ca == null ? 'Needs dates' : `Age ${P.ca.toFixed(2)} y`),
        intervalLeaf(P, 6, 'Growth data: 6 months (height, weight, waist)'), recentLeaf(P)
      ]
    }
  };

  function assess(id, P, X) {
    const cond = C[id];
    const nodes = cond.build(P, X);
    if (cond.xray) nodes.push(BA_RECENT(P));
    nodes.forEach(evalNode);
    const clinical = cond.clinical.map(it => {
      const raw = X.clin[it.key];
      let v = null, d = 'Prescriber to confirm';
      if (it.type === 'check') { if (raw) { v = true; d = 'Confirmed'; } }
      else if (raw) { const opt = it.options[+raw]; v = opt[0] === 'ok'; d = opt[1]; }
      return leaf(it.label, v, d);
    });
    const measured = and3(nodes.map(n => n.v));
    const clin = and3(clinical.map(n => n.v));
    let status;
    if (measured === false || clin === false) status = 'bad';
    else if (measured === null) status = 'incomplete';
    else if (clin === null) status = 'confirm';
    else status = 'ok';
    return { nodes, clinical, measured, clin, status, older: olderChild(P) };
  }

  root.GHCriteria = { C, assess, addMonths, olderChild };
})(typeof window !== 'undefined' ? window : globalThis);
