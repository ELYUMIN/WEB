#!/usr/bin/env node
/*
 * Vérifie les liens des pages publiées (www/*.html), sans réseau :
 *  - chaque href/src local pointe vers un fichier qui existe dans www/ ;
 *  - chaque ancre (#section) existe dans la page visée ;
 *  - les liens du livre blanc construits par le script (assets/ELYUM-livre-blanc-ETDL-xx.pdf) existent pour les 10 langues.
 * Option --en-ligne [URL] : vérifie aussi le code HTTP des fichiers sur le site publié (par défaut https://test.elyum.eu).
 * Usage : node tools/check-links.mjs [--en-ligne [URL]] [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, LANGS } from './check-i18n.mjs';

const WWW = path.join(ROOT, 'www');

export async function checkLinks({ enLigne = null } = {}) {
  const pages = fs.readdirSync(WWW).filter(f => f.endsWith('.html'));
  const ids = Object.fromEntries(pages.map(p => [p, new Set([...fs.readFileSync(path.join(WWW, p), 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))]));
  const erreurs = [], cibles = new Set();
  for (const p of pages) {
    const html = fs.readFileSync(path.join(WWW, p), 'utf8');
    for (const [, attr, raw] of html.matchAll(/\s(href|src)="([^"]*)"/g)) {
      const u = raw.replace(/&amp;/g, '&');
      if (!u || /^(https?:|mailto:|tel:|data:|javascript:)/.test(u) || u.includes('${')) continue;
      const [file, anchor] = u.split('#');
      const target = file === '' ? p : decodeURIComponent(file.split('?')[0]);
      if (file !== '') {
        if (!fs.existsSync(path.join(WWW, target))) { erreurs.push(`${p} : ${attr}="${raw}" → fichier introuvable`); continue; }
        cibles.add(target);
      }
      if (anchor && target.endsWith('.html') && ids[target] && !ids[target].has(anchor)) erreurs.push(`${p} : lien "${raw}" → ancre #${anchor} absente de ${target}`);
    }
  }
  for (const l of LANGS) {
    for (const f of [`assets/ELYUM-livre-blanc-ETDL-${l}.pdf`, l === 'fr' ? 'livre-blanc.html' : `livre-blanc-${l}.html`]) {
      if (!fs.existsSync(path.join(WWW, f))) erreurs.push(`livre blanc ${l} : ${f} absent (lien construit par le script de la page)`);
      else cibles.add(f);
    }
  }
  const http = [];
  if (enLigne) {
    const base = enLigne.replace(/\/$/, '');
    for (const f of ['', ...cibles]) {
      try {
        const r = await fetch(`${base}/${f}`, { method: 'HEAD', redirect: 'follow' });
        if (r.status !== 200) http.push(`${base}/${f} → HTTP ${r.status}`);
      } catch (e) { http.push(`${base}/${f} → ${e.message}`); }
    }
  }
  return { ok: erreurs.length === 0 && http.length === 0, pages: pages.length, fichiersVerifies: cibles.size, erreurs, http };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--en-ligne');
  const enLigne = i < 0 ? null : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : 'https://test.elyum.eu');
  const r = await checkLinks({ enLigne });
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`Liens : ${r.pages} pages, ${r.fichiersVerifies} fichiers référencés${enLigne ? `, vérifiés aussi sur ${enLigne}` : ''}.`);
    [...r.erreurs, ...r.http].forEach(e => console.log('  ERREUR ' + e));
    console.log(r.ok ? 'OK : aucun lien cassé.' : `ÉCHEC : ${r.erreurs.length + r.http.length} lien(s) cassé(s).`);
  }
  process.exit(r.ok ? 0 : 1);
}
