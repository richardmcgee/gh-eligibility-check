# GH Eligibility Check

A web page for paediatric clinicians that checks whether a child meets the PBS Growth Hormone Program criteria for **initial** treatment. It covers all ten paediatric somatropin indications; short stature and slow growth, and biochemical growth hormone deficiency, also apply to somapacitan and somatrogon.

**Live page:** `https://github.com/richardmcgee/gh-eligibility-check.git`

## What it does

- Calculates height percentile, growth velocity, growth velocity percentile for bone age, ideal body weight and the related values with the PBS growth hormone calculation rules (calculations 1 to 15) and the GHRT reference tables. The numbers match those used in the authority assessment.
- Applies the Schedule wording for each indication, including the routes for younger children, the "older child" definition, bone age and height limits, and the data interval and recency rules (strict calendar months).
- For every unmet growth criterion, shows the change that would be needed to qualify (for example, the height or growth velocity at the threshold), solved against the same lookup tables.
- Uses bone age as read on the X-ray, as the PBS does; the X-ray date is used for the 12 month recency rule.
- Lists the clinical requirements (stimulation tests, karyotype, eGFR, polysomnography and so on) for the prescriber to confirm.
- Shows the maximum weekly somatropin dose for the category.
- Produces a printable summary and a plain text summary for the medical record.

## Privacy

The page is a single static HTML file. All calculation happens in the browser; nothing is sent, stored or logged, and no patient names or identifiers are requested. It has no external dependencies and works offline once loaded.

## Criteria version

Schedule of Pharmaceutical Benefits, Growth Hormone Program, **effective 1 December 2026**. When the growth hormone restrictions change, update `src/criteria.js`, bump `VERSION` in `build.py`, rebuild and re-run the tests.

## Disclaimer

Clinical decision support only. It does not replace clinical judgement or the Schedule, and Services Australia makes the authority decision against the Schedule in force on the date of prescribing. This tool is independent and not endorsed by the Department of Health, Disability and Ageing or Services Australia.
