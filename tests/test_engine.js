const fs = require('fs'); const path = require('path');
require(path.join(__dirname, '..', 'src', 'engine.js'));
const E = globalThis.GHEngine; E.init(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'reference.json'))));
let fails = 0; const ok = (name, got, want, tol = 1e-6) => { const pass = Math.abs(got - want) <= tol; if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + name + ': got ' + got + ' want ' + want); };

// Workbook example (CRI, female)
const dob = E.parseDate('2014-05-21'), d1 = E.parseDate('2026-03-17'), d2 = E.parseDate('2026-09-29');
const m = E.ageMonths(dob, d2);
const h = E.sds('HGH', 'F', m, 137.9);
ok('height row', h.row, 148.5); ok('L', h.L, 1.356437773 + 0.006164922); // row 148.5 L
console.log('height z', h.z, 'rounded', h.zRounded, 'pct', h.percentile);
ok('height z rounded (workbook uses CSND row for -2.15)', h.zRounded, -2.15); ok('height pct', h.percentile, 1.58, 1e-9);
const g = E.growthVelocity(134, d1, 137.9, d2); ok('days', g.days, 196);
const ba = E.boneAgeDecimal(11, 0);
const lit = E.gvpba('F', ba, g.gv, 'literal');
ok('GVPBA literal z rounded (workbook -0.37)', lit.zRounded, -0.37); ok('GVPBA literal pct', lit.percentile, 35.57, 1e-9);
const cor = E.gvpba('F', ba, g.gv, 'gv'); console.log('GVPBA GV-vs-mean rule: sd', cor.sdUsed, 'z', cor.zRounded, 'pct', cor.percentile);

// PDF calc 3 example LMS (female) is row for some age; check calc 2 example
ok('calc2 example', E.percentile(-2.617502463178).probability, 0.0044);
// PDF calc 5 example 1: female 100 cm
const i1 = E.ibw('F', 100, 50, true); ok('IBW ex1 height age', i1.heightAgeMonths, 46.5); ok('IBW ex1 p50 height', i1.p50Height, 99.9033122, 1e-6); ok('IBW ex1', i1.ibw, 15.53962221, 1e-6);
// PDF calc 5 example 2: male 182 cm, 106.8 months
const i2 = E.ibw('M', 182, 106.8, true); ok('IBW ex2 bmi', i2.bmiP50, 16.095912922); ok('IBW ex2', Math.round(i2.ibw * 10) / 10, 53.3);
// PDF calc 6 example: female, 10.476 y, height 80
const p = E.pws('F', 10.476317590691, 80); ok('PWS mean', p.mean, 130.2); ok('PWS sd', p.sd, 7.3); ok('PWS z', p.z, -6.876712328767, 1e-9);
// calc 7, 8 examples
ok('TS mean GV', E.tsMeanGV(10.25).meanGV, 3.2); ok('TS P95', E.tsP95(10.476317590691).p95, 128.74);
// calc 11 sanity: parents at median -> 0
ok('MPH at medians', E.mph(176.8492322, 163.338251).mph, 0, 1e-9);
// rounding
ok('round half away', E.round2(-2.615), -2.62); ok('round2', E.round2(2.345), 2.35);
// Regression: rejected application, reason code 859 (female, BA 10y10m on X-ray 2026-03-08, 135.3 cm 2026-04-09, 140 cm 2026-11-30).
// The PBS uses bone age unadjusted: GV percentile 51.99, not below the 25th. Adjusting BA to 11.56 gave 16.35 and a false pass.
{ const g859 = E.growthVelocity(135.3, E.parseDate('2026-04-09'), 140, E.parseDate('2026-11-30'));
  const r859 = E.gvpba('F', E.boneAgeDecimal(10, 10), g859.gv, 'literal');
  ok('code 859 case: unadjusted GV percentile', r859.percentile, 51.99, 1e-9); }
console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
