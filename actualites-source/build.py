#!/usr/bin/env python3
"""Génère les pages article des actualités (www/actu-<slug>[-<lang>].html), une par langue.

Source : actualites-source/<slug>.json (10 langues). Usage : python3 actualites-source/build.py
Aucune dépendance externe : polices et favicon servis depuis www/assets (règle 7).
"""
import html, json, pathlib

RACINE = pathlib.Path(__file__).resolve().parent
WWW = RACINE.parent / 'www'
LANGS = ['fr', 'en', 'de', 'it', 'es', 'nl', 'pt', 'ru', 'zh', 'ja']
SITE = 'https://elyum.eu/'


def nom(slug, l):
    return f'actu-{slug}.html' if l == 'fr' else f'actu-{slug}-{l}.html'


def page(slug, art, l):
    d = art[l]
    e = html.escape
    alt = '\n'.join(f'<link rel="alternate" hreflang="{x}" href="{SITE}{nom(slug, x)}">' for x in LANGS)
    alt += f'\n<link rel="alternate" hreflang="x-default" href="{SITE}{nom(slug, "fr")}">'
    cur = ' aria-current="true"'
    langs = ''.join(
        f'<a href="{nom(slug, x)}" hreflang="{x}"{cur if x == l else ""}>{x.upper()}</a>'
        for x in LANGS)
    items = ''.join(f'<li><b>{e(a)}</b> {b}</li>' for a, b in d['items'])
    retour = f'index.html?lang={l}#actualites'
    return f'''<!DOCTYPE html>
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
<style>
@font-face{{font-family:"Cantarell";src:url(assets/fonts/cantarell-400.woff2) format("woff2");font-weight:400}}
@font-face{{font-family:"Cantarell";src:url(assets/fonts/cantarell-700.woff2) format("woff2");font-weight:700}}
@font-face{{font-family:"Titre";src:local("Nohemi"),url(assets/fonts/sora-var.woff2) format("woff2");font-weight:100 800}}
:root{{--ink:#12191e;--blue:#309bb8;--yellow:#e6a92e;--muted:#5f6b73;--line:#dde3e6;--paper:#f4f6f7}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--paper);color:var(--ink);font:400 17px/1.65 "Cantarell",system-ui,sans-serif}}
a{{color:#1f7a93}}
h1,h2{{font-family:"Titre",system-ui,sans-serif;font-weight:600;letter-spacing:-.02em;line-height:1.15}}
.ac-top{{background:var(--ink);color:#fff;padding:18px 24px;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;justify-content:space-between}}
.ac-top a{{color:#fff;text-decoration:none}}
.ac-logo{{font:700 20px "Titre",sans-serif;letter-spacing:.12em}}
.ac-langs{{display:flex;flex-wrap:wrap;gap:4px 10px;font:600 13px "Titre",sans-serif;letter-spacing:.08em}}
.ac-langs a{{opacity:.6}}
.ac-langs a[aria-current]{{opacity:1;color:var(--yellow)}}
.ac-art{{max-width:760px;margin:0 auto;padding:48px 24px 64px}}
.ac-meta{{font:600 13px "Titre",sans-serif;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}}
.ac-art h1{{font-size:clamp(30px,5vw,44px);margin:12px 0 20px}}
.ac-chapo{{font-size:20px;color:#2b363d}}
.ac-art h2{{font-size:24px;margin:36px 0 12px}}
.ac-art ul{{padding:0;list-style:none;border-left:3px solid var(--yellow)}}
.ac-art li{{padding:8px 0 8px 18px}}
.ac-art li b{{display:block;font-family:"Titre",sans-serif}}
.ac-src{{margin-top:40px;padding-top:20px;border-top:1px solid var(--line);font-size:15px;color:var(--muted)}}
.ac-back{{display:inline-block;margin-top:28px;font-weight:700}}
</style>
</head>
<body>
<header class="ac-top"><a class="ac-logo" href="{retour}">ELYUM</a><nav class="ac-langs" aria-label="{e(d['langs'])}">{langs}</nav></header>
<main class="ac-art">
<article>
<div class="ac-meta">{art['date']} · {e(d['kicker'])}</div>
<h1>{e(d['title'])}</h1>
<p class="ac-chapo">{d['chapo']}</p>
<h2>{e(d['h_cal'])}</h2>
<ul>{items}</ul>
<h2>{e(d['h_rep'])}</h2>
<p>{d['rep']}</p>
<h2>{e(d['h_why'])}</h2>
<p>{d['why']}</p>
<p class="ac-src">{d['src']} <a href="{art['source']}" target="_blank" rel="noopener">{e(art['source_titre'])}</a></p>
</article>
<a class="ac-back" href="{retour}">{e(d['back'])}</a>
</main>
</body>
</html>
'''


for src in sorted(RACINE.glob('*.json')):
    slug = src.stem
    art = json.loads(src.read_text(encoding='utf-8'))
    manque = [l for l in LANGS if l not in art]
    if manque:
        raise SystemExit(f'{src.name} : langues manquantes {manque}')
    for l in LANGS:
        (WWW / nom(slug, l)).write_text(page(slug, art, l), encoding='utf-8')
    print(f'{slug} : {len(LANGS)} pages')
