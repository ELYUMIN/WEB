#!/usr/bin/env node
/*
 * Serveur MCP « elyum-web » : les outils du dépôt WEB, exposés aux agents (Claude Code, Cursor, …).
 * Transport stdio (JSON-RPC 2.0, un message par ligne), aucune dépendance npm : Node 18+ suffit.
 * Déclaré dans .mcp.json (Claude Code) et .cursor/mcp.json (Cursor). Voir docs/AMELIORATION-CONTINUE.md.
 *
 * Les outils lisent, contrôlent et génèrent des fichiers dans le dépôt. Aucun ne publie, ne pousse sur
 * GitHub, n'envoie d'e-mail ni ne modifie le serveur : ces gestes restent humains.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { checkI18n, LANGS } from './check-i18n.mjs';
import { checkLinks } from './check-links.mjs';
import { auditSite, resume } from './audit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = '1.0.0';
const SITE = process.env.ELYUM_SITE_URL || 'https://test.elyum.eu/';

const sh = (cmd, args, timeout = 600000) => new Promise(resolve =>
  execFile(cmd, args, { cwd: ROOT, timeout, maxBuffer: 20 << 20 }, (err, stdout, stderr) =>
    resolve({ ok: !err, code: err?.code ?? 0, out: (stdout + (stderr ? '\n' + stderr : '')).trim() })));

const text = (t, isError = false) => ({ content: [{ type: 'text', text: typeof t === 'string' ? t : JSON.stringify(t, null, 2) }], isError });
const cible = c => !c || c === 'en_ligne' ? SITE : c;   // « local » est géré par auditSite
const langList = { type: 'array', items: { type: 'string', enum: LANGS }, description: 'Codes de langue ; par défaut ["fr"].' };
const cibleProp = { type: 'string', description: `« en_ligne » (${SITE}, par défaut), « local » (aperçu PHP de www/ lancé pour l'occasion : à utiliser pour tester une modification pas encore publiée) ou une URL complète.` };
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };

const TOOLS = [
  {
    name: 'guide_projet',
    title: 'Règles et carte du dépôt',
    description: 'Renvoie les règles du dépôt (CLAUDE.md) et le processus d\'amélioration continue (docs/AMELIORATION-CONTINUE.md). À appeler en premier si vous ne connaissez pas le projet.',
    inputSchema: { type: 'object', properties: {} }, annotations: RO,
    run: async () => text(['CLAUDE.md', 'docs/AMELIORATION-CONTINUE.md'].map(f => `# ===== ${f} =====\n\n` + fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n\n')),
  },
  {
    name: 'valider',
    title: 'Suite de validation (parité CI)',
    description: 'Lance tools/validate.sh : traductions, liens, syntaxe JS/PHP/JSON, garde-fous (secrets, fichiers de travail dans www/). Même contrôle que la CI GitHub ; obligatoire avant toute pull request.',
    inputSchema: { type: 'object', properties: {} }, annotations: RO,
    run: async () => { const r = await sh('bash', ['tools/validate.sh']); return text(r.out, !r.ok); },
  },
  {
    name: 'verifier_traductions',
    title: 'Traductions manquantes',
    description: 'Liste, pour chacune des 10 langues, les clés de texte du site (www/index.html, www/assets/i18n.js) et du livre blanc (livre-blanc-source/i18n/*.json) qui manquent ou ne servent plus.',
    inputSchema: { type: 'object', properties: {} }, annotations: RO,
    run: async () => { const r = checkI18n(); return text(r, !r.ok); },
  },
  {
    name: 'verifier_liens',
    title: 'Liens cassés',
    description: 'Vérifie que chaque lien et fichier référencé par les pages de www/ existe (fichiers, ancres, PDF du livre blanc). Avec en_ligne, contrôle aussi le code HTTP de chaque fichier sur le site publié.',
    inputSchema: { type: 'object', properties: { en_ligne: { type: 'boolean', description: 'Contrôler aussi le site publié (requêtes HEAD).' } } }, annotations: RO,
    run: async ({ en_ligne }) => { const r = await checkLinks({ enLigne: en_ligne ? SITE : null }); return text(r, !r.ok); },
  },
  {
    name: 'auditer_site',
    title: 'Audit dans un navigateur',
    description: 'Ouvre la page dans Chromium sans interface, la fait défiler, et relève : erreurs de console, exceptions JavaScript, requêtes en échec, images cassées, défilement horizontal, éléments hors écran, ancres mortes, traductions manquantes, ponctuation chinoise/japonaise orpheline. Ne remplit jamais le formulaire.',
    inputSchema: { type: 'object', properties: { cible: cibleProp, langues: langList, largeur: { type: 'integer', minimum: 320, maximum: 2560, description: 'Largeur d\'écran en px (390 = téléphone, 1400 = ordinateur). Défaut 1400.' }, hauteur: { type: 'integer', minimum: 480, maximum: 2000 } } },
    annotations: { ...RO, openWorldHint: true },
    run: async ({ cible: c, langues = ['fr'], largeur = 1400, hauteur = 900 }) => {
      const res = await auditSite({ base: cible(c), langues, width: largeur, height: hauteur });
      return text(res.map(resume).join('\n\n') + '\n\n' + JSON.stringify(res, null, 2), !res.every(r => r.ok));
    },
  },
  {
    name: 'capture_ecran',
    title: 'Capture d\'écran',
    description: 'Renvoie une capture PNG de la page (haut de page, ou une section précise), dans une langue et une largeur données. Pour vérifier visuellement une modification, en ligne ou en aperçu local.',
    inputSchema: { type: 'object', properties: { cible: cibleProp, langue: { type: 'string', enum: LANGS }, largeur: { type: 'integer', minimum: 320, maximum: 2560 }, hauteur: { type: 'integer', minimum: 480, maximum: 2000 },
      section: { type: 'string', description: 'Ancre de la section à afficher : etdl, comprendre, offres, investir, apropos, equipe, siege, actualites, carrieres, faq, contact.' } } },
    annotations: { ...RO, openWorldHint: true },
    run: async ({ cible: c, langue = 'fr', largeur = 1400, hauteur = 900, section }) => {
      const [r] = await auditSite({ base: cible(c), langues: [langue], width: largeur, height: hauteur, capture: true, section });
      return { content: [{ type: 'image', data: r.captureBase64, mimeType: 'image/png' }, { type: 'text', text: resume(r) }], isError: false };
    },
  },
  {
    name: 'generer_livre_blanc',
    title: 'Générer le livre blanc',
    description: 'Régénère le livre blanc (pages web www/livre-blanc*.html et PDF www/assets/ELYUM-livre-blanc-ETDL-xx.pdf) à partir de livre-blanc-source/. Modifie des fichiers publiés : à faire dans une branche, puis pull request. Chaque PDF doit rester à 12 pages.',
    inputSchema: { type: 'object', properties: { langues: { ...langList, description: 'Langues à régénérer ; toutes par défaut.' } } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    run: async ({ langues = [] }) => { const r = await sh('python3', ['livre-blanc-source/build.py', 'www', ...langues], 1800000); return text(r.out, !r.ok); },
  },
  {
    name: 'generer_carrousel_linkedin',
    title: 'Générer le carrousel LinkedIn',
    description: 'Régénère linkedin/ELYUM-carrousel-linkedin.pdf (10 diapos 1080 x 1350) à partir de linkedin/carrousel.html.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    run: async () => { const r = await sh('python3', ['linkedin/build.py']); return text(r.out, !r.ok); },
  },
  {
    name: 'etat_depot',
    title: 'État du dépôt',
    description: 'Branche courante, fichiers modifiés, avance/retard sur origin/main, 10 derniers commits et, sur le serveur, les dernières lignes du journal de synchronisation automatique.',
    inputSchema: { type: 'object', properties: {} }, annotations: RO,
    run: async () => {
      const parts = await Promise.all([sh('git', ['status', '-sb']), sh('git', ['log', '--oneline', '-10']), sh('git', ['rev-list', '--left-right', '--count', 'origin/main...HEAD'])]);
      const log = path.join(ROOT, '.git/auto-push.log');
      const journal = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').slice(-12).join('\n') : '(pas de journal : vous n\'êtes pas sur le serveur)';
      const [behind, ahead] = parts[2].out.split(/\s+/);
      return text(`## Statut\n${parts[0].out}\n\n## Par rapport à origin/main\n${ahead ?? '?'} commit(s) d'avance, ${behind ?? '?'} de retard\n\n## Derniers commits\n${parts[1].out}\n\n## Journal de synchronisation (serveur)\n${journal}`);
    },
  },
];

/* ---------- JSON-RPC sur stdio ---------- */
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const send = m => process.stdout.write(JSON.stringify(m) + '\n');
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

async function handle(msg) {
  const { id, method, params = {} } = msg;
  if (id === undefined) return;   // notifications (initialized, cancelled…) : rien à répondre
  switch (method) {
    case 'initialize':
      return reply(id, {
        protocolVersion: PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'elyum-web', title: 'Outils du site ELYUM', version: VERSION },
        instructions: 'Outils du dépôt WEB d\'ELYUM (site https://test.elyum.eu). Commencez par guide_projet si vous ne connaissez pas les règles. '
          + 'Avant toute pull request : valider, puis auditer_site sur la cible « local » (ordinateur 1400 px et téléphone 390 px). '
          + 'Ces outils ne publient rien : la mise en ligne passe par une pull request relue et fusionnée par un humain.',
      });
    case 'ping': return reply(id, {});
    case 'tools/list':
      return reply(id, { tools: TOOLS.map(({ run, ...t }) => t) });
    case 'tools/call': {
      const tool = TOOLS.find(t => t.name === params.name);
      if (!tool) return fail(id, -32602, `Outil inconnu : ${params.name}`);
      try { return reply(id, await tool.run(params.arguments || {})); }
      catch (e) { return reply(id, text(`Erreur dans ${tool.name} : ${e.message}`, true)); }
    }
    default: return fail(id, -32601, `Méthode non prise en charge : ${method}`);
  }
}

readline.createInterface({ input: process.stdin }).on('line', line => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return fail(null, -32700, 'JSON invalide'); }
  (Array.isArray(msg) ? msg : [msg]).forEach(m => handle(m).catch(e => fail(m.id ?? null, -32603, e.message)));
});
process.stdin.on('end', () => process.exit(0));
