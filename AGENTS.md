# WEB (site ELYUM) : guide agent

Site vitrine d'ELYUM (projet E.T.D.L), publié sur https://test.elyum.eu à partir du dossier `www/` de `main`.
Ce guide s'adresse à tout agent de code (Cursor, Codex, Claude Code, …). Il ne remplace rien : les règles complètes
sont dans `CLAUDE.md`, la connaissance détaillée dans `.claude/skills/` (commencer par `elyum-web`), et le
processus dans `docs/AMELIORATION-CONTINUE.md`.

## Frontières de l'agent

- Tu produis une **pull request**. Tu ne fusionnes pas, tu ne pousses pas sur `main`, tu ne touches pas au serveur :
  la fusion met le site en ligne, c'est un geste humain.
- Aucun secret dans Git, les PR ou les journaux. N'envoie jamais de vrai message par le formulaire de contact.
- Contenu réglementé (rendements, chiffres financiers, mentions légales, données personnelles, personnes) :
  tu proposes dans une issue, tu ne modifies pas sans demande écrite.
- Si l'environnement est cassé (Node, PHP ou Chromium absents, validation en échec **avant** ta modification) :
  arrête-toi et signale-le. Ne code pas par-dessus.

## Environnement

Aucune installation de paquet npm : les outils n'utilisent que Node 18+ (bibliothèque standard).

| Outil | Sert à | Obligatoire |
|---|---|---|
| Node 18+ | contrôles, audit, serveur MCP | oui |
| PHP 8 | aperçu local (`php -S`) et syntaxe de `contact.php` | oui |
| Chromium ou Chrome | audit et captures (`CHROME_BIN` pour un chemin précis) | pour l'audit |
| Python 3 + poppler-utils | génération du livre blanc et du carrousel | seulement pour ces PDF |

## Suite de validation (avant TOUTE pull request)

```bash
tools/validate.sh                                   # parité CI (.github/workflows/validate.yml)
node tools/audit.mjs local --lang fr,en,ja          # navigateur, ordinateur
node tools/audit.mjs local --lang fr --largeur 390 --hauteur 844   # navigateur, téléphone
```

Tout doit passer. Ajoute la sortie, ou son résumé, dans la description de la PR.

## Serveur MCP

`tools/mcp-server.mjs` (stdio, déclaré dans `.mcp.json` et `.cursor/mcp.json`) expose : `guide_projet`, `valider`,
`verifier_traductions`, `verifier_liens`, `auditer_site`, `capture_ecran`, `generer_livre_blanc`,
`generer_carrousel_linkedin`, `etat_depot`. Le serveur MCP GitHub (issues, PR) est déclaré à côté : il lit le
jeton dans la variable d'environnement `GITHUB_PERSONAL_ACCESS_TOKEN`.

## Topologie

```
www/                    publié tel quel (index.html, contact.php, livre-blanc*.html, assets/)
livre-blanc-source/     sources du livre blanc (textes JSON par langue, gabarit, build.py)
linkedin/               carrousel LinkedIn (carrousel.html, build.py, PDF)
tools/                  validation, audit navigateur, serveur MCP (jamais publié)
docs/                   processus d'amélioration continue
.claude/                skills et agents (versionnés) ; le reste de .claude/ est ignoré
.github/                CI, modèles d'issues et de PR
```

## Commits et pull requests

- Branche `type/sujet` (`fix/menu-mobile`, `i18n/relecture-ja`, `contenu/faq-tarifs`, …).
- Commits en français, `Sujet : ce qui change`, avec `Réf. #n` vers l'issue.
- PR petite et relisible, au modèle fourni : objet, changements, validation (sorties), captures, points humains.
