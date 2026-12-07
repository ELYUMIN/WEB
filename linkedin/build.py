#!/usr/bin/env python3
"""Génère le carrousel LinkedIn (PDF 1080 x 1350 px) à partir de carrousel.html.
Usage : python3 linkedin/build.py"""
import os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.join(HERE, '..', 'www')
OUT = os.path.join(HERE, 'ELYUM-carrousel-linkedin.pdf')

src = open(os.path.join(HERE, 'carrousel.html'), encoding='utf-8').read()
idx = open(os.path.join(WWW, 'index.html'), encoding='utf-8').read()
logo = re.search(r'<symbol id="logo" viewBox="40 55 1110 300">.*?</symbol>', idx, re.S).group(0)
colors = ['blue', 'green', 'yellow', 'orange', 'red', 'pink', 'violet', 'lavender', 'azur']
stripe = '<div class="stripe">' + ''.join(f'<i style="background:var(--{c})"></i>' for c in colors) + '</div>'

tmp = os.path.join(HERE, '_build.html')
open(tmp, 'w', encoding='utf-8').write(src.replace('{{logo}}', logo).replace('{{stripe}}', stripe))
try:
    for attempt in range(3):
        subprocess.run(['chromium', '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer',
                        '--virtual-time-budget=5000', f'--print-to-pdf={OUT}', 'file://' + tmp],
                       capture_output=True, timeout=180)
        info = subprocess.run(['pdfinfo', OUT], capture_output=True, text=True).stdout
        if 'Pages:' in info:
            break
finally:
    os.remove(tmp)
print(re.search(r'Pages:.*', info).group(0), '|', re.search(r'Page size:.*', info).group(0))
