// PBS growth hormone calculation engine.
// Implements calculations 1 to 15 of "Growth Hormone Calculations" (OFFICIAL) against the
// GHRT_REF_* reference tables. Each function returns its value plus the working used.
(function (root) {
  'use strict';
  let D = null;
  const DAY = 86400000;

  // "Normal rounding rules": half away from zero.
  function round2(x) { const s = x < 0 ? -1 : 1; return s * Math.round(Math.abs(x) * 100 + 1e-9) / 100; }
  function roundHalfUp0(x) { return Math.floor(x + 0.5 + 1e-12); }
  function parseDate(s) { if (!s) return null; const [y, m, d] = s.split('-').map(Number); if (!y || !m || !d) return null; return Date.UTC(y, m - 1, d); }
  function daysBetween(a, b) { return Math.round((b - a) / DAY); } // calc 10

  // Calc 4 and 4.1
  function ageYears(dob, date) { return daysBetween(dob, date) / 365.25; }
  function ageMonths(dob, date) { return daysBetween(dob, date) / 365.25 * 12; }

  // Calc 2: percentile from Z via GHRT_REF_CSND
  function percentile(z) {
    const zr = round2(z);
    let p;
    if (zr > 3.89) p = 1; else if (zr < -3.89) p = 0;
    else p = D.csnd[String(Math.round(zr * 100))];
    return { z, zRounded: zr, probability: p, percentile: p * 100 };
  }

  // Calc 3: LMS SDS. type: HGH | WGH | BMI
  function sds(type, sex, months, x) {
    if (months < 0) return { error: 'Age is negative.' };
    const key = String(Math.floor(months) + 0.5);
    const lms = D.sds[type][sex][key];
    if (!lms) return { error: 'Age ' + months.toFixed(2) + ' months is outside the reference table (0 to 240 months).' };
    const [L, M, S] = lms;
    const z = (Math.pow(x / M, L) - 1) / (L * S);
    return Object.assign({ row: Number(key), L, M, S }, percentile(z));
  }

  // Calc 15
  function boneAgeDecimal(y, m) { return (y * 12 + m) / 12; }

  // Calc 9
  function growthVelocity(h1, d1, h2, d2) { const days = daysBetween(d1, d2); return { days, gv: (h2 - h1) * 365.25 / days }; }

  // Calc 1: GV percentile for bone age.
  // sdRule: 'gv' compares growth velocity with the mean (statistically correct split normal);
  //         'literal' compares bone age with the mean, as the specification text and example workbook do.
  function gvpba(sex, boneAge, gv, sdRule) {
    const ba = round2(boneAge);
    const t = D.gvpba[sex];
    const min = t[0][0], max = t[t.length - 1][0];
    if (ba < min || ba > max) return { error: 'Bone age ' + ba + ' y is outside the GVPBA table (' + min + ' to ' + max + ' y).' };
    let r1 = null, r2 = null;
    for (const r of t) { if (r[0] >= ba && !r1) r1 = r; if (r[0] < ba) r2 = r; }
    let prop, mean, low, high;
    if (!r2) { prop = 1; mean = r1[1]; low = r1[2]; high = r1[3]; r2 = r1; }
    else {
      prop = (ba - r2[0]) / (r1[0] - r2[0]);
      mean = prop * (r1[1] - r2[1]) + r2[1];
      low = prop * (r1[2] - r2[2]) + r2[2];
      high = prop * (r1[3] - r2[3]) + r2[3];
    }
    const below = sdRule === 'literal' ? ba < mean : gv < mean;
    const sd = below ? low : high;
    const z = (gv - mean) / sd;
    return Object.assign({ ba, row1: r1, row2: r2, proportion: prop, mean, lowSD: low, highSD: high, sdUsed: below ? 'low' : 'high', sd }, percentile(z));
  }

  // Calc 5: ideal body weight
  function ibw(sex, heightCm, months, applyTall) {
    const tall = sex === 'M' ? heightCm > 176.8 : heightCm > 163.3;
    if (applyTall && tall) {
      const key = (Math.floor(months) + 0.99).toFixed(2);
      let bmi = D.ibw.BMI[sex][key];
      let usedKey = key;
      if (bmi === undefined && months >= 240) { bmi = D.ibw.BMI[sex]['240']; usedKey = '240'; }
      if (bmi === undefined) return { error: 'No 50th percentile BMI row for age ' + months.toFixed(2) + ' months.' };
      return { method: 'tall', bmiP50: bmi, bmiRow: Number(usedKey), ibw: bmi * (heightCm / 100) * (heightCm / 100) };
    }
    const h = D.ibw.HGH[sex];
    let best = null, bestDiff = Infinity;
    for (const k in h) { const d = Math.abs(h[k] - heightCm); if (d < bestDiff) { bestDiff = d; best = k; } }
    const w = D.ibw.WGH[sex][best];
    return { method: 'height age', heightAgeMonths: Number(best), p50Height: h[best], ibw: w, tall };
  }

  // Calc 11: mid parental height SDS (fixed LMS)
  function mph(father, mother) {
    const zf = (Math.pow(father / 176.8492322, 1.167279219) - 1) / (1.167279219 * 0.040369574);
    const zm = (Math.pow(mother / 163.338251, 1.108046193) - 1) / (1.108046193 * 0.039636316);
    return { zFather: zf, zMother: zm, mph: (zf + zm) / 2 };
  }

  // Calc 6: PWS untreated height percentile
  function pws(sex, years, h) {
    const a = roundHalfUp0(years);
    const r = D.pws[sex][String(a)];
    if (!r) return { error: 'Age ' + a + ' y is outside the PWS table (1 to 20 y).' };
    return Object.assign({ ageUsed: a, mean: r[0], sd: r[1] }, percentile((h - r[0]) / r[1]));
  }
  // Calc 7: TS untreated mean GV (by bone age)
  function tsMeanGV(boneAge) {
    const a = roundHalfUp0(boneAge); const v = D.tsgv[String(a)];
    return v === undefined ? { error: 'Bone age ' + a + ' y is outside the TS mean GV table (1 to 18 y).' } : { baUsed: a, meanGV: v };
  }
  // Calc 8: TS 95th percentile height
  function tsP95(years) {
    const a = roundHalfUp0(years); const r = D.tsp[String(a)];
    return r ? { ageUsed: a, p95: r[2], mean: r[0], sd: r[1] } : { error: 'Age ' + a + ' y is outside the TS percentile table (1 to 20 y).' };
  }

  root.GHEngine = { init: d => { D = d; }, round2, roundHalfUp0, parseDate, daysBetween, ageYears, ageMonths, percentile, sds, boneAgeDecimal, growthVelocity, gvpba, ibw, mph, pws, tsMeanGV, tsP95 };
})(typeof window !== 'undefined' ? window : globalThis);
