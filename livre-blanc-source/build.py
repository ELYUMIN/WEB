#!/usr/bin/env python3
"""Génère le livre blanc E.T.D.L dans toutes les langues (HTML + PDF).
Usage : build.py <dossier_www> [langues...]"""
import json, os, re, subprocess, sys, html

HERE = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.abspath(sys.argv[1])
LANGS = sys.argv[2:] or ['fr', 'en', 'de', 'it', 'es', 'nl', 'pt', 'ru', 'zh', 'ja']
ALL = ['fr', 'en', 'de', 'it', 'es', 'nl', 'pt', 'ru', 'zh', 'ja']

def page(l): return 'livre-blanc.html' if l == 'fr' else f'livre-blanc-{l}.html'
def pdf(l): return f'assets/ELYUM-livre-blanc-ETDL-{l}.pdf'

tpl = open(os.path.join(HERE, 'template.html'), encoding='utf-8').read()
style = open(os.path.join(HERE, 'style.css'), encoding='utf-8').read()
idx = open(os.path.join(WWW, 'index.html'), encoding='utf-8').read()
logo = re.search(r'<symbol id="logo" viewBox="40 55 1110 300">.*?</symbol>', idx, re.S).group(0)
fr = json.load(open(os.path.join(HERE, 'i18n', 'fr.json'), encoding='utf-8'))
NAMES = {'fr':'Français','en':'English','de':'Deutsch','it':'Italiano','es':'Español','nl':'Nederlands','pt':'Português','ru':'Русский','zh':'中文','ja':'日本語'}
def langsel(cur):
    opts = ''.join(f'<option value="{page(l)}" lang="{l}"' + (' selected' if l == cur else '') + f'>{NAMES[l]}</option>' for l in ALL)
    return f'<select aria-label="Langue / Language" onchange="location.href=this.value">{opts}</select>'
alternates = '\n'.join(f'<link rel="alternate" hreflang="{l}" href="{page(l)}">' for l in ALL)

CJK = '@media all{body,h1,h2,h3,h4,.kpi strong,.quote,.toc li,.gl dt,.ch span,.ch b{font-family:"Cantarell","Titre","Noto Sans CJK SC","Noto Sans CJK JP","Droid Sans Fallback",sans-serif}.cover h1{letter-spacing:0}h2{letter-spacing:0;max-width:none;word-break:keep-all;line-break:strict}}'

FITCSS = ''.join(
    f'.page[data-fit="{n}"]{{font-size:{10-0.3*n:.2f}pt;line-height:{1.55-0.035*n:.3f}}}'
    f'.page[data-fit="{n}"] h3{{margin:{5-0.6*n:.1f}mm 0 {2-0.2*n:.1f}mm}}'
    f'.page[data-fit="{n}"] .lead{{font-size:{11.5-0.35*n:.2f}pt;margin-bottom:{5-0.6*n:.1f}mm}}'
    f'.page[data-fit="{n}"] h2{{font-size:{20-0.8*n:.1f}pt}}'
    f'.page[data-fit="{n}"] .step span,.page[data-fit="{n}"] .kpi span{{font-size:{8.8-0.25*n:.2f}pt}}'
    f'.page[data-fit="{n}"] .box{{padding:{5-0.5*n:.1f}mm 6mm;margin:{5-0.6*n:.1f}mm 0}}'
    f'.page[data-fit="{n}"] td{{padding:{1.8-0.2*n:.1f}mm 3mm}}'
    f'.page[data-fit="{n}"] .gl dd,.page[data-fit="{n}"] .refs{{font-size:{8.5-0.3*n:.2f}pt}}'
    for n in range(1, 7))

CHECKJS = """<script>addEventListener('load',()=>setTimeout(()=>{const o=[];document.querySelectorAll('.page').forEach((p,i)=>{const r=p.getBoundingClientRect();const pb=parseFloat(getComputedStyle(p).paddingBottom);let m=0;p.querySelectorAll('*').forEach(e=>{if(e.closest('.mesh'))return;const b=e.getBoundingClientRect().bottom;if(b>m)m=b});if(m>r.bottom-pb*0.55)o.push(i+1)});document.body.setAttribute('data-over',o.join(',')||'ok')},800))</script>"""

def apply_fit(html_, fit):
    n = [0]
    def rep(m):
        n[0] += 1
        f = fit.get(n[0])
        return m.group(0) + (f' data-fit="{min(f,6)}"' if f else '')
    out = re.sub(r'<section class="page[^"]*"', rep, html_)
    return out.replace('</style>\n</head>', FITCSS + '</style>\n</head>', 1)

def overflow(html_):
    s = html_.replace('@media print', '@media all').replace('@media screen', '@media not all').replace('</body>', CHECKJS + '</body>')
    t = os.path.join(WWW, '_chk.html')
    open(t, 'w', encoding='utf-8').write(s)
    for attempt in range(3):
        out = subprocess.run(['chromium', '--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=794,1123',
                              '--virtual-time-budget=5000', '--dump-dom', 'file://' + t], capture_output=True, text=True, timeout=120).stdout
        m = re.search(r'data-over="([^"]*)"', out)
        if m: break
    os.remove(t)
    v = m.group(1)
    return [] if v == 'ok' else [int(x) for x in v.split(',')]

for l in LANGS:
    d = json.load(open(os.path.join(HERE, 'i18n', f'{l}.json'), encoding='utf-8'))
    missing = sorted(set(fr) - set(d)); extra = sorted(set(d) - set(fr))
    if missing or extra:
        sys.exit(f'{l}: clés manquantes {missing} / en trop {extra}')
    vals = dict(d, langsel=langsel(l), lang=l, pdf=pdf(l), alternates=alternates, style=style, logo=logo,
                extracss=CJK if l in ('zh', 'ja') else '')
    vals['foot'] = d['foot'].replace('"', '\\"')
    vals['title'] = html.escape(re.sub('<[^>]+>', '', d['title']))
    vals['desc'] = html.escape(d['desc'])
    base = re.sub(r'\{\{([\w.]+)\}\}', lambda m: vals[m.group(1)], tpl)
    assert '{{' not in base, l
    fit = {}
    for it in range(7):
        out = apply_fit(base, fit)
        over = overflow(out)
        if not over: break
        for p in over: fit[p] = fit.get(p, 0) + 1
    with open(os.path.join(WWW, page(l)), 'w', encoding='utf-8') as f:
        f.write(out)
    for attempt in range(3):
        subprocess.run(['chromium', '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer',
                        '--virtual-time-budget=5000', f'--print-to-pdf={os.path.join(WWW, pdf(l))}',
                        'file://' + os.path.join(WWW, page(l))], capture_output=True, text=True, timeout=180)
        info = subprocess.run(['pdfinfo', os.path.join(WWW, pdf(l))], capture_output=True, text=True).stdout
        m = re.search(r'Pages:\s+(\d+)', info)
        if m: break
    print(l, m.group(1) if m else 'ÉCHEC', 'pages', 'ajustées:', fit or '-', 'reste:', over or 'ok')
