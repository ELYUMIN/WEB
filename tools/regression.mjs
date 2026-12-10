#!/usr/bin/env node
/*
 * Compare la mise en page de deux versions du site : détecte ce qu'un audit ne voit pas (une section qui grandit,
 * un bouton qui s'éloigne de son formulaire, un titre qui change de taille…).
 * Pour chaque langue et chaque largeur : la page est parcourue jusqu'en bas (toutes les animations d'apparition
 * jouées), puis on mesure la hauteur de chaque section et la position des éléments repères (titres, boutons,
 * champs, tableaux, cartes) par rapport au haut de leur section.
 *
 * Usage : node tools/regression.mjs <référence> <candidat> [--lang fr,ja] [--largeurs 1400,390] [--tolerance 2] [--json]
 *   <référence>, <candidat> : une URL (https://elyum.eu/), « local » (le dossier www/ de ce dépôt)
 *                             ou « git:<réf> » (www/ d'un commit ou d'une branche, par exemple git:origin/main).
 * Exemples :
 *   node tools/regression.mjs git:origin/main local            # ma branche par rapport à main
 *   node tools/regression.mjs https://elyum.eu/ https://test.elyum.eu/   # ce qui va partir en production
 * Code de sortie : 0 si aucune différence au-delà de la tolérance, 1 sinon (une différence n'est pas forcément
 * une erreur : elle doit correspondre exactement à ce que la modification annonce).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPreview, openBrowser } from './audit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const positionnels = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && args[i - 1] !== '--json'));
if (positionnels.length < 2) { console.error('Usage : node tools/regression.mjs <référence> <candidat> [--lang fr,ja] [--largeurs 1400,390] [--tolerance 2] [--json]'); process.exit(2); }
const [refArg, candArg] = positionnels;
const langues = opt('lang', 'fr,ja').split(',');
const largeurs = opt('largeurs', '1400,390').split(',').map(Number);
const tol = Number(opt('tolerance', '2'));
const json = args.includes('--json');

/* Repères mesurés dans chaque section (position par rapport au haut de la section) */
const REPERES = 'h1,h2,h3,.label,.btn,table,form > *,.field,.consent,.tile,.feat,.fact,.row,.value,.gov > div,.timeline > div,details,.invest-grid > div';

/* Transforme un argument en adresse servie (et une fonction pour l'arrêter) */
async function servir(arg) {
  if (/^https?:\/\//.test(arg)) return { url: arg.endsWith('/') ? arg : arg + '/', nom: arg, stop: () => {} };
  if (arg === 'local') { const p = await startPreview(); return { ...p, nom: 'local (www/)' }; }
  if (arg.startsWith('git:')) {
    const ref = arg.slice(4);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elyum-regression-'));
    const tar = execFileSync('git', ['-C', ROOT, 'archive', ref, 'www'], { maxBuffer: 1 << 28 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
    const p = await startPreview(path.join(dir, 'www'));
    return { url: p.url, nom: `${ref} (${execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', ref]).toString().trim()})`, stop: () => { p.stop(); fs.rmSync(dir, { recursive: true, force: true }); } };
  }
  throw new Error('Argument inconnu : ' + arg + ' (URL, « local » ou « git:<réf> »)');
}

/* Mesure une page : sections (hauteur) et repères (position dans leur section) */
async function mesurer(url, lang, largeur) {
  const hauteur = largeur < 800 ? 844 : 900;
  const b = await openBrowser(largeur, hauteur);
  try {
    await b.send('Runtime.enable');
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });   // animations finies tout de suite
    await b.send('Page.navigate', { url: `${url}?lang=${lang}` }); await sleep(3500);
    const ev = async x => { const r = await b.send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
    const H = await ev('document.documentElement.scrollHeight');
    for (let y = 0; y < H; y += Math.round(hauteur * .6)) { await ev(`scrollTo({top:${y},behavior:'instant'})`); await sleep(80); }
    await sleep(1500); await ev(`scrollTo({top:0,behavior:'instant'})`); await sleep(500);
    return await ev(`(() => {
      const nomSection = (s, k) => s.id || (s.tagName.toLowerCase() + (s.className ? '.' + String(s.className).split(' ')[0] : '') + '#' + k);
      const out = { page: Math.round(document.documentElement.scrollHeight), sections: {}, reperes: {} };
      const blocs = [...document.querySelectorAll('body > header, main > section, body > section, body > footer, main > footer')];
      blocs.forEach((s, k) => {
        const n = nomSection(s, k), r = s.getBoundingClientRect();
        out.sections[n] = Math.round(r.height);
        const vus = {};
        s.querySelectorAll(${JSON.stringify(REPERES)}).forEach(e => {
          if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return;   // invisible
          if (e.closest('dialog')) return;
          const base = e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.getAttribute('data-i18n') ? '[' + e.getAttribute('data-i18n') + ']' : (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/)[0] : ''));
          vus[base] = (vus[base] || 0) + 1;
          const er = e.getBoundingClientRect();
          out.reperes[n + ' › ' + base + (vus[base] > 1 ? ' (' + vus[base] + ')' : '')] = [Math.round(er.top - r.top), Math.round(er.height)];
        });
      });
      return out; })()`);
  } finally { b.kill(); }
}

const ref = await servir(refArg), cand = await servir(candArg);
const rapport = { reference: ref.nom, candidat: cand.nom, tolerance: tol, cas: [] };
let total = 0;
try {
  for (const largeur of largeurs) for (const lang of langues) {
    const [a, b] = await Promise.all([mesurer(ref.url, lang, largeur), mesurer(cand.url, lang, largeur)]);
    const diffs = [];
    if (Math.abs(a.page - b.page) > tol) diffs.push(`page : hauteur ${a.page} → ${b.page} px (${b.page - a.page > 0 ? '+' : ''}${b.page - a.page})`);
    for (const s of new Set([...Object.keys(a.sections), ...Object.keys(b.sections)])) {
      if (!(s in a.sections)) diffs.push(`section ${s} : NOUVELLE (${b.sections[s]} px)`);
      else if (!(s in b.sections)) diffs.push(`section ${s} : DISPARUE`);
      else if (Math.abs(a.sections[s] - b.sections[s]) > tol) diffs.push(`section ${s} : hauteur ${a.sections[s]} → ${b.sections[s]} px (${b.sections[s] - a.sections[s] > 0 ? '+' : ''}${b.sections[s] - a.sections[s]})`);
    }
    let bouges = 0;
    for (const k of new Set([...Object.keys(a.reperes), ...Object.keys(b.reperes)])) {
      const x = a.reperes[k], y = b.reperes[k];
      if (!x) diffs.push(`  + ${k} (nouveau)`);
      else if (!y) diffs.push(`  − ${k} (disparu)`);
      else if (Math.abs(x[0] - y[0]) > tol || Math.abs(x[1] - y[1]) > tol) {
        bouges++;
        if (bouges <= 25) diffs.push(`  ~ ${k} : position ${x[0]} → ${y[0]}, hauteur ${x[1]} → ${y[1]}`);
      }
    }
    if (bouges > 25) diffs.push(`  … et ${bouges - 25} autre(s) repère(s) déplacé(s)`);
    total += diffs.length;
    rapport.cas.push({ lang, largeur, differences: diffs });
  }
} finally { ref.stop(); cand.stop(); }

if (json) console.log(JSON.stringify(rapport, null, 2));
else {
  console.log(`Mise en page : ${rapport.candidat} comparé à ${rapport.reference} (tolérance ${tol} px)`);
  for (const c of rapport.cas) {
    console.log(`\n[${c.lang}, ${c.largeur} px] ` + (c.differences.length ? `${c.differences.length} différence(s)` : 'identique'));
    c.differences.forEach(d => console.log('  ' + d));
  }
  console.log(total ? '\nDIFFÉRENCES : à confronter à ce que la modification annonce.' : '\nAUCUNE DIFFÉRENCE DE MISE EN PAGE');
}
process.exit(total ? 1 : 0);
