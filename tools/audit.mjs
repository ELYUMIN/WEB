#!/usr/bin/env node
/*
 * Audit d'une page dans Chromium sans interface (protocole DevTools, aucune dépendance npm).
 * Relève : erreurs et avertissements de console, exceptions JavaScript, requêtes en échec (4xx/5xx, réseau),
 * images cassées, débordement horizontal, éléments qui dépassent de l'écran, ancres mortes,
 * clés de traduction manquantes, ponctuation CJK orpheline. Peut aussi faire une capture d'écran.
 *
 * Usage : node tools/audit.mjs [URL|local] [--lang fr,en,…] [--largeur 1400] [--hauteur 900]
 *                              [--capture fichier.png] [--section contact] [--json]
 *   URL   : par défaut https://test.elyum.eu/ ; « local » lance un aperçu PHP de www/ (php -S) le temps de l'audit.
 *   Chromium : variable CHROME_BIN, sinon chromium / chromium-browser / google-chrome trouvé dans le PATH.
 * Ne remplit et n'envoie jamais le formulaire de contact.
 */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function chromeBin() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const b of ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']) {
    try { execFileSync('which', [b], { stdio: 'ignore' }); return b; } catch {}
  }
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(mac)) return mac;
  throw new Error('Chromium introuvable : installez-le ou indiquez son chemin dans CHROME_BIN.');
}

const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

/* Aperçu local de www/ avec le serveur intégré de PHP (exécute aussi contact.php). */
export async function startPreview(dossier = path.join(ROOT, 'www')) {
  const port = await freePort();
  const srv = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', dossier], { stdio: 'ignore', detached: true });
  for (let i = 0; i < 40; i++) {
    try { await fetch(`http://127.0.0.1:${port}/`); return { url: `http://127.0.0.1:${port}/`, stop: () => { try { process.kill(-srv.pid, 'SIGKILL'); } catch {} } }; }
    catch { await sleep(150); }
  }
  try { process.kill(-srv.pid, 'SIGKILL'); } catch {}
  throw new Error('Impossible de lancer l\'aperçu local (php -S). PHP est-il installé ?');
}

/* Ouvre Chromium et renvoie une petite interface DevTools (transport par tube : marche avec Node 18). */
export async function openBrowser(width, height) {
  const ch = spawn(chromeBin(), ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-pipe',
    `--window-size=${width},${height}`, 'about:blank'], { detached: true, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const kill = () => { try { process.kill(-ch.pid, 'SIGKILL'); } catch {} };
  let id = 0, sid, buf = '';
  const pending = {}, listeners = [];
  ch.stdio[4].on('data', c => {
    buf += c.toString();
    let i;
    while ((i = buf.indexOf('\0')) >= 0) {
      const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
      if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } else listeners.forEach(f => f(m));
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const i = ++id;
    const t = setTimeout(() => { delete pending[i]; reject(new Error('délai dépassé : ' + method)); }, 30000);
    pending[i] = m => { clearTimeout(t); m.error ? reject(new Error(method + ' : ' + m.error.message)) : resolve(m.result); };
    ch.stdio[3].write(JSON.stringify({ id: i, method, params, sessionId: sid }) + '\0');
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  sid = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 800 });
  return { send, on: f => listeners.push(f), kill };
}

const INSPECT = `(() => {
  const lang = document.documentElement.lang, I = window.I18N || {};
  const visible = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return {
    titre: document.title, langue: lang,
    imagesCassees: [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.currentSrc || i.src),
    debordementHorizontal: document.documentElement.scrollWidth > innerWidth ? document.documentElement.scrollWidth - innerWidth : 0,
    horsEcran: [...document.querySelectorAll('body *')].filter(e => {
      if (!visible(e) || getComputedStyle(e).position === 'fixed') return false;
      if (e.closest('[class*=track],[class*=ticker],[class*=marquee],.hq,.sector svg,.sector use')) return false;
      let p = e.parentElement; while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'hidden' || o === 'clip' || o === 'auto' || o === 'scroll') return false; p = p.parentElement; }
      return e.getBoundingClientRect().right > innerWidth + 1;
    }).slice(0, 10).map(e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\\s+/).join('.') : '')),
    ancresMortes: [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1 && !document.getElementById(h.slice(1))),
    traductionsManquantes: lang && lang !== 'fr' && I[lang] ? [...new Set([...document.querySelectorAll('[data-i18n]')].map(e => e.dataset.i18n))].filter(k => I[lang][k] == null) : [],
    ponctuationOrpheline: [...document.querySelectorAll('.split .w')].filter(w => /^[。、，．！？：；」』）】〉》”’]/.test(w.textContent) && (!w.previousElementSibling || w.getBoundingClientRect().top > w.previousElementSibling.getBoundingClientRect().top + 5)).map(w => w.closest('.split').textContent.slice(0, 40)),
  };
})()`;

/**
 * Audite une URL. Options : width, height, capture (chemin PNG ou true pour obtenir le PNG en base64), section (id à afficher).
 */
export async function auditPage(url, { width = 1400, height = 900, capture = null, section = null, attente = 5000 } = {}) {
  const b = await openBrowser(width, height);
  const out = { url, largeur: width, console: [], exceptions: [], requetesEnEchec: [] };
  const reqs = {};
  b.on(m => {
    const p = m.params;
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type)) out.console.push(`${p.type} : ${p.args.map(a => a.value ?? a.description).join(' ')}`);
    if (m.method === 'Runtime.exceptionThrown') out.exceptions.push(`${p.exceptionDetails.exception?.description || p.exceptionDetails.text} (${p.exceptionDetails.url || ''}:${p.exceptionDetails.lineNumber})`);
    if (m.method === 'Log.entryAdded' && p.entry.level !== 'verbose') out.console.push(`${p.entry.level} [${p.entry.source}] : ${p.entry.text}${p.entry.url ? ' ' + p.entry.url : ''}`);
    if (m.method === 'Network.requestWillBeSent') reqs[p.requestId] = p.request.url;
    if (m.method === 'Network.responseReceived' && p.response.status >= 400) out.requetesEnEchec.push(`HTTP ${p.response.status} ${p.response.url}`);
    if (m.method === 'Network.loadingFailed' && !p.canceled) out.requetesEnEchec.push(`${p.errorText} ${reqs[p.requestId]}`);
  });
  try {
    for (const d of ['Runtime', 'Log', 'Network', 'Page']) await b.send(d + '.enable');
    const t0 = Date.now();
    await b.send('Page.navigate', { url });
    await sleep(attente);
    const ev = async expr => (await b.send('Runtime.evaluate', { expression: expr, returnByValue: true })).result.value;
    // défile toute la page pour déclencher les animations et le chargement différé
    const H = await ev('document.documentElement.scrollHeight');
    for (let y = 0; y < H; y += Math.round(height * 0.8)) { await ev(`scrollTo(0, ${y})`); await sleep(100); }
    await sleep(1200);
    Object.assign(out, await ev(INSPECT));
    out.dureeMs = Date.now() - t0;
    if (capture) {
      // Défilement instantané (behavior:'instant') : le défilement doux de la page (scroll-behavior:smooth) dure plus
      // de 1,2 s, et la page peut encore bouger juste après (fin d'animation). On recommence donc jusqu'à ce que la
      // position tienne ; sinon la capture est prise en plein défilement (haut de page caché sous l'en-tête).
      const vise = section
        ? `document.getElementById(${JSON.stringify(section)})?.scrollIntoView({block:'start', behavior:'instant'}), scrollBy({top: -(document.querySelector('.top')?.offsetHeight || 0) - 16, behavior:'instant'}), scrollY`
        : `scrollTo({top: 0, behavior: 'instant'}), scrollY`;
      for (let k = 0; k < 6; k++) { const y = await ev(vise); await sleep(300); if (await ev('scrollY') === y) break; }
      if (section) await ev(`document.querySelectorAll('.fade,.split').forEach(e => e.classList.add('in'))`);
      await sleep(1200);
      const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
      if (capture === true) out.captureBase64 = data;
      else { fs.mkdirSync(path.dirname(path.resolve(capture)), { recursive: true }); fs.writeFileSync(capture, Buffer.from(data, 'base64')); out.capture = capture; }
    }
  } finally { b.kill(); }
  out.ok = !out.console.some(c => /^error/.test(c)) && !out.exceptions.length && !out.requetesEnEchec.length && !out.imagesCassees?.length
        && !out.debordementHorizontal && !out.ancresMortes?.length && !out.traductionsManquantes?.length && !out.ponctuationOrpheline?.length;
  return out;
}

/** Audite plusieurs langues (et lance l'aperçu local si base === 'local'). */
export async function auditSite({ base = 'https://test.elyum.eu/', langues = ['fr'], width = 1400, height = 900, capture = null, section = null } = {}) {
  let preview = null;
  if (base === 'local') { preview = await startPreview(); base = preview.url; }
  try {
    const res = [];
    for (const l of langues) {
      const u = new URL(base); if (l) u.searchParams.set('lang', l);
      res.push(await auditPage(u.toString(), { width, height, capture: capture && langues.length > 1 && capture !== true ? capture.replace(/\.png$/, `-${l}.png`) : capture, section }));
    }
    return res;
  } finally { preview?.stop(); }
}

export function resume(r) {
  const lignes = [`${r.ok ? 'OK ' : 'PROBLÈMES'}  ${r.url}  (${r.largeur} px, ${r.dureeMs ?? '?'} ms)`];
  const bloc = (t, l) => l?.length && lignes.push(`  ${t} :`, ...l.map(x => '    - ' + x));
  bloc('console', r.console); bloc('exceptions JavaScript', r.exceptions); bloc('requêtes en échec', r.requetesEnEchec);
  bloc('images cassées', r.imagesCassees); bloc('éléments hors écran', r.horsEcran); bloc('ancres mortes', r.ancresMortes);
  bloc('traductions manquantes', r.traductionsManquantes); bloc('ponctuation CJK orpheline', r.ponctuationOrpheline);
  if (r.debordementHorizontal) lignes.push(`  défilement horizontal : ${r.debordementHorizontal} px de trop`);
  if (r.capture) lignes.push(`  capture : ${r.capture}`);
  return lignes.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const base = a[0] && !a[0].startsWith('--') ? a[0] : 'https://test.elyum.eu/';
  const res = await auditSite({
    base, langues: (opt('--lang') || 'fr').split(','), width: +(opt('--largeur') || 1400), height: +(opt('--hauteur') || 900),
    capture: opt('--capture') || null, section: opt('--section') || null,
  });
  console.log(a.includes('--json') ? JSON.stringify(res, null, 2) : res.map(resume).join('\n'));
  process.exit(res.every(r => r.ok) ? 0 : 1);
}
