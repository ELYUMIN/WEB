#!/usr/bin/env python3
"""Génère les pages article des actualités (www/actu-<slug>[-<lang>].html), une par langue.

Source : actualites-source/<slug>.json (10 langues). Usage : python3 actualites-source/build.py
Aucune dépendance externe : polices et favicon servis depuis www/assets (règle 7).
"""
import html, json, pathlib, re

RACINE = pathlib.Path(__file__).resolve().parent
WWW = RACINE.parent / 'www'
LANGS = ['fr', 'en', 'de', 'it', 'es', 'nl', 'pt', 'ru', 'zh', 'ja']
SITE = 'https://elyum.eu/'


def nom(slug, l):
    return f'actu-{slug}.html' if l == 'fr' else f'actu-{slug}-{l}.html'


def charte():
    """Logo et traductions du pied de page repris du site, pour rester identiques à l'accueil."""
    idx = (WWW / 'index.html').read_text(encoding='utf-8')
    a = idx.index('<symbol id="logo" ')
    logo = idx[a:idx.index('</symbol>', a) + len('</symbol>')]
    arrow = re.search(r'<symbol id="arrow".*?</symbol>', idx).group(0)
    copy = {'fr': re.search(r'data-i18n="f.copy">([^<]*)<', idx).group(1)}
    js = (WWW / 'assets' / 'i18n.js').read_text(encoding='utf-8')
    for l, v in zip(LANGS[1:], re.findall(r'"f\.copy": "([^"]*)"', js)):
        copy[l] = v
    return logo, arrow, copy


LOGO, ARROW, COPY = charte()
COULEURS = ['--red', '--yellow', '--blue', '--lavender']


def page(slug, art, l):
    d = art[l]
    e = html.escape
    alt = '\n'.join(f'<link rel="alternate" hreflang="{x}" href="{SITE}{nom(slug, x)}">' for x in LANGS)
    alt += f'\n<link rel="alternate" hreflang="x-default" href="{SITE}{nom(slug, "fr")}">'
    cur = ' aria-current="true"'
    langs = ''.join(
        f'<a href="{nom(slug, x)}" hreflang="{x}"{cur if x == l else ""}>{x.upper()}</a>'
        for x in LANGS)
    items = ''.join(f'<li style="--c:var({COULEURS[i % 4]})"><b>{e(a)}</b> {b}</li>'
                    for i, (a, b) in enumerate(d['items']))
    accueil = f'index.html?lang={l}'
    retour = f'{accueil}#actualites'
    stripe = '<div class="stripe" aria-hidden="true">' + '<i></i>' * 9 + '</div>'
    return f"""<!DOCTYPE html>
<html lang="{l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(d['title'])} | ELYUM</title>
<meta name="description" content="{e(d['desc'])}">
<meta name="theme-color" content="#12191e">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="canonical" href="{SITE}{nom(slug, l)}">
{alt}
<meta property="og:type" content="article">
<meta property="og:site_name" content="ELYUM">
<meta property="og:title" content="{e(d['title'])}">
<meta property="og:description" content="{e(d['desc'])}">
<meta property="og:url" content="{SITE}{nom(slug, l)}">
<meta property="og:locale" content="{d['locale']}">
<!-- Page générée par actualites-source/build.py : ne pas modifier à la main. Charte reprise de index.html. -->
<style>
@font-face{{font-family:"Cantarell";src:url(assets/fonts/cantarell-400.woff2) format("woff2");font-weight:400;font-display:swap}}
@font-face{{font-family:"Cantarell";src:url(assets/fonts/cantarell-700.woff2) format("woff2");font-weight:700;font-display:swap}}
@font-face{{font-family:"Titre";src:local("Nohemi"),url(assets/fonts/sora-var.woff2) format("woff2");font-weight:300 800;font-display:swap}}
:root{{--ink:#12191e;--ink-2:#172128;--white:#fff;--grey:#999;--blue:#309bb8;--red:#e64d2e;--orange:#e67f2e;--yellow:#e6a92e;--green:#2ee68a;--azur:#6767ff;--lavender:#a26dd9;--violet:#c750a9;--pink:#ff6680;--muted:#9fabb3;--line:rgba(255,255,255,.1);--t:"Titre","Nohemi","Sora",system-ui,sans-serif;--f:"Cantarell",system-ui,-apple-system,"Segoe UI",sans-serif;--ease:cubic-bezier(.16,1,.3,1);--max:1240px}}
*,*::before,*::after{{box-sizing:border-box}}
body{{margin:0;background:var(--ink);color:var(--white);font:400 17px/1.65 var(--f);-webkit-font-smoothing:antialiased;overflow-x:clip}}
svg{{display:block}}
a{{color:inherit}}
p{{margin:0 0 1em}}
h1,h2{{font-family:var(--t);font-weight:600;line-height:1.05;letter-spacing:-.03em;margin:0}}
.wrap{{width:min(var(--max),100% - 3rem);margin-inline:auto}}
@media (max-width:600px){{.wrap{{width:calc(100% - 2.2rem)}}}}
:focus-visible{{outline:2px solid var(--blue);outline-offset:3px}}
.stripe{{display:flex;height:4px}}
.stripe i{{flex:1;background:var(--c)}}
.stripe i:nth-child(1){{--c:var(--red)}}.stripe i:nth-child(2){{--c:var(--orange)}}.stripe i:nth-child(3){{--c:var(--yellow)}}
.stripe i:nth-child(4){{--c:var(--green)}}.stripe i:nth-child(5){{--c:var(--blue)}}.stripe i:nth-child(6){{--c:var(--azur)}}
.stripe i:nth-child(7){{--c:var(--lavender)}}.stripe i:nth-child(8){{--c:var(--violet)}}.stripe i:nth-child(9){{--c:var(--pink)}}
.label{{display:flex;flex-wrap:wrap;align-items:baseline;gap:.9rem;font-family:var(--t);font-size:.78rem;font-weight:500;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:2rem}}
.label b{{font-weight:600;color:var(--yellow)}}
.btn{{display:inline-flex;align-items:center;gap:.7rem;padding:1rem 1.5rem;font:600 .95rem/1 var(--t);letter-spacing:-.01em;text-decoration:none;background:var(--blue);color:var(--ink);border-radius:4px;position:relative;overflow:hidden;isolation:isolate;transition:color .5s var(--ease)}}
.btn::before{{content:"";position:absolute;inset:0;background:var(--white);transform:translateY(101%);transition:transform .5s var(--ease);z-index:-1}}
.btn:hover::before{{transform:none}}
.btn svg{{width:14px;height:14px;transition:transform .5s var(--ease)}}
.btn:hover svg{{transform:translateX(4px)}}
.btn.line{{background:transparent;color:var(--white);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28)}}
.btn.line:hover{{color:var(--ink)}}
.ac-top{{background:var(--ink)}}
.nav{{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.6rem 1.5rem;min-height:68px;padding:.6rem 0}}
.brand{{display:flex;color:var(--white)}}
.brand svg{{height:30px;width:111px}}
.ac-langs{{display:flex;flex-wrap:wrap;gap:.2rem .9rem;font:500 .8rem/1 var(--t);letter-spacing:.08em}}
.ac-langs a{{color:#c9d2d8;text-decoration:none;padding:.3rem 0}}
.ac-langs a:hover{{color:var(--white)}}
.ac-langs a[aria-current]{{color:var(--blue)}}
.ac-art{{padding:clamp(3rem,9vw,6.5rem) 0 clamp(3rem,7vw,5rem)}}
.ac-art article{{max-width:46rem}}
.ac-art h1{{font-size:clamp(2.1rem,5vw,4rem);font-weight:800;letter-spacing:-.045em;line-height:1;hyphens:auto;overflow-wrap:anywhere;margin-bottom:2rem}}
.ac-chapo{{font-size:clamp(1.05rem,1.5vw,1.22rem);color:#c3ccd2}}
.ac-art h2{{font-size:clamp(1.4rem,2.4vw,1.9rem);letter-spacing:-.03em;margin:3.2rem 0 1.2rem}}
.ac-art ul{{list-style:none;margin:0;padding:0;display:grid;gap:.9rem}}
.ac-art li{{background:var(--ink-2);border-left:3px solid var(--c);border-radius:0 12px 12px 0;padding:1.1rem 1.4rem;color:#c9d2d8}}
.ac-art li b{{display:block;font:600 1.05rem/1.3 var(--t);color:var(--white);margin-bottom:.3rem}}
.ac-art article>p{{color:#c9d2d8}}
.ac-cta{{display:flex;flex-wrap:wrap;gap:.8rem;margin-top:3rem}}
.ac-src{{margin-top:2rem;font-size:.86rem;color:var(--muted)}}
.ac-src a{{color:var(--blue)}}
footer{{background:#0d1317;overflow:hidden;padding-top:3rem}}
.giant{{color:var(--white);margin:0 0 -1.5vw;opacity:.06}}
.giant svg{{width:100%;height:auto}}
.copy{{display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;padding:1.4rem 0;font-size:.82rem;color:var(--grey);border-top:1px solid var(--line)}}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  {LOGO}
  {ARROW}
</svg>
<header class="ac-top">
{stripe}
<div class="wrap nav"><a class="brand" href="{accueil}" aria-label="ELYUM"><svg role="img" aria-label="ELYUM" viewBox="40 55 1110 300"><use href="#logo"/></svg></a><nav class="ac-langs" aria-label="{e(d['langs'])}">{langs}</nav></div>
</header>
<main class="wrap ac-art">
<article>
<div class="label"><b>{art['date']}</b> {e(d['kicker'])} · NIST</div>
<h1>{e(d['title'])}</h1>
<p class="ac-chapo">{d['chapo']}</p>
<h2>{e(d['h_cal'])}</h2>
<ul>{items}</ul>
<h2>{e(d['h_rep'])}</h2>
<p>{d['rep']}</p>
<h2>{e(d['h_why'])}</h2>
<p>{d['why']}</p>
<div class="ac-cta"><a class="btn" href="{retour}"><span>{e(d['back'])}</span> <svg><use href="#arrow"/></svg></a></div>
<p class="ac-src">{d['src']} <a href="{art['source']}" target="_blank" rel="noopener">{e(art['source_titre'])}</a></p>
</article>
</main>
<footer>
<div class="wrap giant" aria-hidden="true"><svg viewBox="40 55 1110 300"><use href="#logo"/></svg></div>
<div class="wrap copy"><span>© 2026 ELYUM SAS</span><span>{e(COPY[l])}</span></div>
</footer>
</body>
</html>
"""


for src in sorted(RACINE.glob('*.json')):
    slug = src.stem
    art = json.loads(src.read_text(encoding='utf-8'))
    manque = [l for l in LANGS if l not in art]
    if manque:
        raise SystemExit(f'{src.name} : langues manquantes {manque}')
    for l in LANGS:
        (WWW / nom(slug, l)).write_text(page(slug, art, l), encoding='utf-8')
    print(f'{slug} : {len(LANGS)} pages')
