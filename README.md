# GH Eligibility Check

A web page for paediatric clinicians that checks whether a child meets the PBS Growth Hormone Program criteria for **initial** treatment. It covers all ten paediatric somatropin indications; short stature and slow growth, and biochemical growth hormone deficiency, also apply to somapacitan and somatrogon.

**Live page:** `https://<your-github-username>.github.io/<repository-name>/`

## What it does

- Calculates height percentile, growth velocity, growth velocity percentile for bone age, ideal body weight and the related values with the PBS growth hormone calculation rules (calculations 1 to 15) and the GHRT reference tables. The numbers match those used in the authority assessment.
- Applies the Schedule wording for each indication, including the routes for younger children, the "older child" definition, bone age and height limits, and the data interval and recency rules (strict calendar months).
- For every unmet growth criterion, shows the change that would be needed to qualify (for example, the height or growth velocity at the threshold), solved against the same lookup tables.
- Adjusts bone age to the measurement date when the X-ray was done on a different day (can be turned off).
- Lists the clinical requirements (stimulation tests, karyotype, eGFR, polysomnography and so on) for the prescriber to confirm.
- Shows the maximum weekly somatropin dose for the category.
- Produces a printable summary and a plain text summary for the medical record.

## Privacy

The page is a single static HTML file. All calculation happens in the browser; nothing is sent, stored or logged, and no patient names or identifiers are requested. It has no external dependencies and works offline once loaded.

## Criteria version

Schedule of Pharmaceutical Benefits, Growth Hormone Program, **effective 1 December 2026**. The Schedule is republished monthly. When the growth hormone restrictions change, update `src/criteria.js`, bump `VERSION` in `build.py`, rebuild and re-run the tests.

## Points to be aware of

1. **Calculation 1, step 3D.** The PBS rule selects the low or high SD by comparing *bone age* with *mean growth velocity* (different units). The statistically correct comparison is growth velocity with mean growth velocity. The tool follows the rule as written (matching the PBS example workbook) and flags any case where the correct choice would change the result.
2. **Bone age adjustment.** Whether the authority system adjusts bone age for time elapsed since the X-ray is not stated. The tool adjusts by default (one year per year) and flags any case where using the unadjusted value would change the result.
3. **Reading of the Schedule.** In the short stature and slow growth, and SHOX, criteria, the young child growth velocity route is read as an alternative to the growth velocity percentile route, with the 1st percentile height requirement applying to both.

## Repository layout

```
index.html            Built page (this is what GitHub Pages serves)
build.py              Assembles index.html from src/ and data/
src/app.html          Page template and interface code
src/style.css         Styles (light, dark and print)
src/engine.js         PBS calculations 1 to 15
src/criteria.js       Schedule criteria for each indication
data/reference.json   GHRT reference tables
tests/                Node tests against the PBS worked examples and clinical scenarios
```

## Building and testing

```bash
python3 build.py
```

```bash
node tests/test_engine.js
```

```bash
node tests/test_criteria.js
```

The engine tests reproduce every worked example in the PBS calculation rules and the example workbook. The criteria tests cover each indication, the strict interval boundaries, the bone age adjustment, and check that every reported threshold qualifies while the next step beyond it does not.

## Publishing with GitHub Pages

1. Create a repository and push these files.
2. In the repository, open **Settings, Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save.
3. The page appears at `https://<username>.github.io/<repository>/` within a minute or two.

## Sources

- Schedule of Pharmaceutical Benefits, Growth Hormone Program, effective 1 December 2026.
- PBS Growth Hormone Program FAQs: somatropin; mecasermin, somapacitan and somatrogon (July 2026).
- PBS growth hormone calculation rules and GHRT reference tables.
- PBS somatropin dose and cartridge quantity calculator (1 October 2025).

## Disclaimer

Clinical decision support only. It does not replace clinical judgement or the Schedule, and Services Australia makes the authority decision against the Schedule in force on the date of prescribing. This tool is independent and not endorsed by the Department of Health, Disability and Ageing or Services Australia.
