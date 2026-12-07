#!/usr/bin/env python3
"""Builds index.html, a single self-contained page, from src/ and data/.

Usage: python3 build.py
Edit VERSION and FOOTER below before publishing.
"""
from pathlib import Path

VERSION = '1.1 (December 2026)'
FOOTER = 'Independent clinical decision support tool; not endorsed by the Department of Health, Disability and Ageing or Services Australia.'

root = Path(__file__).resolve().parent
page = (root / 'src' / 'app.html').read_text(encoding='utf-8')
parts = {
    '/*STYLE*/': (root / 'src' / 'style.css').read_text(encoding='utf-8'),
    '/*ENGINE*/': (root / 'src' / 'engine.js').read_text(encoding='utf-8'),
    '/*CRITERIA*/': (root / 'src' / 'criteria.js').read_text(encoding='utf-8'),
    '/*DATA*/': (root / 'data' / 'reference.json').read_text(encoding='utf-8'),
    '/*FOOTER*/': FOOTER,
    '/*VERSION*/': VERSION,
}
for key, value in parts.items():
    if key not in page:
        raise SystemExit(f'Placeholder {key} missing from src/app.html')
    page = page.replace(key, value)
(root / 'index.html').write_text(page, encoding='utf-8')
print(f'Wrote index.html ({len(page) // 1024} KB), version {VERSION}')
