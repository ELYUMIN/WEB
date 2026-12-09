#!/usr/bin/env node
/*
 * Vérifie que chaque texte du site existe dans les 10 langues.
 *  - clés utilisées dans www/index.html (data-i18n="…") et dictionnaire FR du script (const FR = {…})
 *  - traductions de www/assets/i18n.js (window.I18N, une entrée par langue)
 *  - textes du livre blanc : livre-blanc-source/i18n/xx.json (mêmes clés dans chaque langue)
 * Usage : node tools/check-i18n.mjs [--json]     Code de sortie 1 s'il manque une traduction.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const LANGS = ['fr', 'en', 'de', 'it', 'es', 'nl', 'pt', 'ru', 'zh', 'ja'];

export function checkI18n(root = ROOT) {
  const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
  const used = new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]));
  const frBlock = html.match(/const FR = \{([\s\S]*?)\n  \};/);
  if (frBlock) for (const m of frBlock[1].matchAll(/'([a-z0-9._-]+)':/gi)) used.add(m[1]);
  for (const m of html.matchAll(/[^\w$.]t\('([a-z][a-z0-9._]*)'\)/g)) used.add(m[1]);   // appels t('clé') du script

  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'www/assets/i18n.js'), 'utf8'), sandbox);
  const I18N = sandbox.window.I18N || {};

  const site = {};
  for (const l of LANGS.filter(l => l !== 'fr')) {
    const dict = I18N[l];
    if (!dict) { site[l] = { absente: true }; continue; }
    const manquantes = [...used].filter(k => dict[k] == null || dict[k] === '');
    const inutilisees = Object.keys(dict).filter(k => !used.has(k));
    site[l] = { manquantes, inutilisees };
  }

  const wpDir = path.join(root, 'livre-blanc-source/i18n');
  const wp = {};
  if (fs.existsSync(wpDir)) {
    const ref = JSON.parse(fs.readFileSync(path.join(wpDir, 'fr.json'), 'utf8'));
    for (const l of LANGS) {
      const f = path.join(wpDir, `${l}.json`);
      if (!fs.existsSync(f)) { wp[l] = { absente: true }; continue; }
      let d;
      try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { wp[l] = { erreur: 'JSON invalide : ' + e.message }; continue; }
      wp[l] = { manquantes: Object.keys(ref).filter(k => d[k] == null || d[k] === ''), enTrop: Object.keys(d).filter(k => !(k in ref)) };
    }
  }

  const erreurs = [];
  for (const [l, r] of Object.entries(site)) {
    if (r.absente) erreurs.push(`site ${l} : langue absente de i18n.js`);
    else if (r.manquantes.length) erreurs.push(`site ${l} : ${r.manquantes.length} clé(s) manquante(s) : ${r.manquantes.join(', ')}`);
  }
  for (const [l, r] of Object.entries(wp)) {
    if (r.absente) erreurs.push(`livre blanc ${l} : fichier ${l}.json absent`);
    else if (r.erreur) erreurs.push(`livre blanc ${l} : ${r.erreur}`);
    else if (r.manquantes.length) erreurs.push(`livre blanc ${l} : ${r.manquantes.length} clé(s) manquante(s) : ${r.manquantes.join(', ')}`);
  }
  const avertissements = Object.entries(site).filter(([, r]) => r.inutilisees?.length)
    .map(([l, r]) => `site ${l} : ${r.inutilisees.length} clé(s) inutilisée(s) : ${r.inutilisees.join(', ')}`)
    .concat(Object.entries(wp).filter(([, r]) => r.enTrop?.length).map(([l, r]) => `livre blanc ${l} : clé(s) en trop : ${r.enTrop.join(', ')}`));

  return { ok: erreurs.length === 0, clesSite: used.size, erreurs, avertissements };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = checkI18n();
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`Traductions : ${r.clesSite} clés utilisées par le site, ${LANGS.length} langues.`);
    r.erreurs.forEach(e => console.log('  ERREUR ' + e));
    r.avertissements.forEach(a => console.log('  attention ' + a));
    console.log(r.ok ? 'OK : aucune traduction manquante.' : `ÉCHEC : ${r.erreurs.length} problème(s).`);
  }
  process.exit(r.ok ? 0 : 1);
}
