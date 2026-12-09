# Amélioration continue du site avec des agents

Comment une idée ou un défaut devient une modification en ligne, qui fait quoi, et comment les agents
(Claude Code, Cursor, …) s'y branchent par MCP. Les règles de fond sont dans [CLAUDE.md](../CLAUDE.md).

> **Règle d'or.** Le site en ligne est le dossier `www/` de `main`. Rien n'y arrive sans **pull request**
> validée par la CI, relue et fusionnée par un humain.

## 1. Le cycle

```
  Constat (humain, agent auditeur, visiteur)
     │
     ▼
  Issue GitHub  ── modèle « Amélioration », « Bug » ou « Traduction », étiquettes ci-dessous
     │  prête ? (§2) → étiquette agent-pret
     ▼
  Agent @elyum-web-dev : branche type/sujet → modification → validation → PR (« Réf. #n »)
     │
     ▼
  CI GitHub (tools/validate.sh) ── doit être verte
     │
     ▼
  Revue humaine ── relit le diff, les captures, les « points à vérifier »
     │  fusion dans main
     ▼
  Serveur : synchronisation automatique toutes les 10 min (git pull) → en ligne
     │
     ▼
  Vérification en ligne (audit sur https://test.elyum.eu) → issue fermée
```

### Étiquettes

| Étiquette | Sens |
|---|---|
| `bug` | Quelque chose ne marche pas ou s'affiche mal |
| `amelioration` | Nouvelle fonction, meilleur rendu, meilleur texte |
| `traduction` | Texte manquant, faux ou à faire relire dans une langue |
| `contenu` | Texte, chiffres, pages : peut demander une validation humaine |
| `agent-pret` | L'issue remplit la définition de « prêt » : un agent peut la prendre |
| `humain` | Décision ou geste réservé à un humain (réglementaire, serveur, personnes, secrets) |
| `audit` | Ouverte par l'agent auditeur |

## 2. Prêt à démarrer (Definition of Ready)

Un agent ne prend une issue que si :

- [ ] le **problème ou l'objectif** est décrit (le « pourquoi ») ;
- [ ] le **périmètre** est clair : pages, sections, langues concernées, et ce qui est hors sujet ;
- [ ] les **critères d'acceptation** sont vérifiables (« le menu s'ouvre après défilement sur téléphone ») ;
- [ ] aucun **contenu réglementé** n'est en jeu sans décision écrite du responsable (CLAUDE.md, règle 3) ;
- [ ] l'étiquette `agent-pret` est posée.

## 3. Terminé (Definition of Done)

« Code écrit » n'est pas « terminé ». Une amélioration est terminée quand :

- [ ] la PR est **fusionnée** dans `main` après revue humaine ;
- [ ] la **CI est verte** (`tools/validate.sh`) ;
- [ ] l'**audit navigateur** est propre en aperçu local, sur ordinateur (1400 px) et téléphone (390 px),
      au moins en français et dans une langue non latine (ja ou zh) si des textes changent ;
- [ ] les **10 langues** sont à jour, et les traductions faites par un agent sont signalées pour relecture ;
- [ ] la modification est **vérifiée en ligne** après synchronisation (audit `en_ligne`), résultat noté dans l'issue ;
- [ ] la **documentation** est à jour si le fonctionnement change (README, CLAUDE.md, skill) ;
- [ ] le compte rendu est **fidèle** : un contrôle raté ou sauté est dit, avec la sortie.

Une PR ouverte qui attend une revue n'est pas « terminée » : l'issue reste ouverte.

## 4. Rôles

| Rôle | Fait | Ne fait pas |
|---|---|---|
| **Responsable du site** (humain) | priorise les issues, pose `agent-pret`, relit et fusionne les PR, décide du contenu réglementé, gère le serveur et les secrets | — |
| **`@elyum-web-dev`** (agent) | prend une issue prête, crée la branche, modifie, valide, ouvre la PR, vérifie en ligne après fusion | fusionner, pousser sur `main`, toucher au serveur, inventer du contenu réglementé |
| **`@elyum-web-auditeur`** (agent) | contrôle le site en ligne (console, liens, traductions, mobile), ouvre ou complète des issues `audit` | modifier des fichiers, ouvrir des PR |
| **Relecteur natif** (humain) | relit une langue et corrige `www/assets/i18n.js` ou `livre-blanc-source/i18n/xx.json` par PR | — |

Un audit périodique (par exemple chaque semaine) suffit à alimenter la boucle : l'auditeur ouvre les issues, le
responsable trie, l'agent de développement traite.

## 5. Brancher les agents (MCP)

Deux serveurs MCP sont déclarés dans le dépôt : `.mcp.json` pour Claude Code, `.cursor/mcp.json` pour Cursor.

| Serveur | Type | Rôle |
|---|---|---|
| `elyum-web` | local, stdio (`node tools/mcp-server.mjs`) | outils du site : `guide_projet`, `valider`, `verifier_traductions`, `verifier_liens`, `auditer_site`, `capture_ecran`, `generer_livre_blanc`, `generer_carrousel_linkedin`, `etat_depot` |
| `github` | distant, HTTP (serveur MCP officiel de GitHub) | lire et écrire les issues, branches et PR de `ELYUMIN/WEB` |

### Mise en place (une fois par poste)

1. Cloner le dépôt : `git clone https://github.com/ELYUMIN/WEB.git` ; installer Node 18+, PHP 8 et Chromium/Chrome.
2. Créer un **jeton GitHub à granularité fine** limité au dépôt `ELYUMIN/WEB`, avec les droits :
   *Contents* lecture/écriture, *Issues* lecture/écriture, *Pull requests* lecture/écriture, *Metadata* lecture.
   Ne **pas** lui donner le droit d'administration : la fusion et la protection de branche restent humaines.
3. Le mettre dans l'environnement, jamais dans un fichier du dépôt :
   `export GITHUB_PERSONAL_ACCESS_TOKEN=github_pat_…` (dans `~/.bashrc`, `~/.zshrc` ou le gestionnaire de secrets de Cursor).
4. Ouvrir le dossier dans Claude Code (`claude`) ou Cursor : les serveurs sont proposés à l'ouverture ; les accepter.
   Vérifier avec `/mcp` (Claude Code) ou *Settings → MCP* (Cursor).

Les outils `elyum-web` ne publient rien, ne poussent rien et n'envoient aucun e-mail. Seuls `generer_livre_blanc`
et `generer_carrousel_linkedin` écrivent des fichiers, dans la branche de travail.

### Exemples de demandes

- « @elyum-web-auditeur : audite le site en ligne dans les 10 langues, sur ordinateur et téléphone, et ouvre une issue par problème trouvé. »
- « @elyum-web-dev : traite l'issue #14. »
- « Montre-moi la section offres en japonais sur téléphone » (outil `capture_ecran`).

## 6. Mise en ligne côté serveur

> **État au 09/12/2026 : à installer.** Le script actuellement en service ne fait que l'étape 1 : il ne
> récupère pas encore les PR fusionnées. La nouvelle version est prête dans
> [`docs/serveur/auto-commit-web.sh`](serveur/auto-commit-web.sh), avec ses deux commandes d'installation en tête du
> fichier. Tant qu'elle n'est pas installée, une PR fusionnée n'arrive en ligne qu'après un `git pull` fait à la main
> sur le serveur.

Le serveur (`/var/www/test.elyum.eu/WEB`) est un clone de travail de `main`. La tâche planifiée
`~/auto-commit-web.sh`, lancée toutes les 10 minutes :

1. enregistre et pousse sur GitHub les modifications faites directement sur le serveur (commit « Mise à jour automatique… ») ;
2. **récupère `main` depuis GitHub** (`git pull --rebase`), donc les PR fusionnées, qui sont en ligne immédiatement après ;
3. en cas de conflit, annule la récupération, ne touche à rien et l'écrit dans `.git/auto-push.log` (ligne `CONFLIT`) :
   un humain résout à la main.

Le script installé est sur le serveur, **hors du dépôt** : une PR ne peut donc pas modifier ce qui s'exécute
automatiquement sur le serveur (la copie de `docs/serveur/` n'est qu'une référence, à installer à la main).

**Agents sur le serveur.** Le dossier publié doit rester sur `main` : changer de branche dedans changerait le site en
ligne (le script suspend alors la synchronisation). Un agent qui travaille sur le serveur utilise un autre dossier :
`git -C /var/www/test.elyum.eu/WEB worktree add ../WEB-travail -b fix/sujet origin/main`, puis supprime ce dossier
après la PR (`git worktree remove ../WEB-travail`). Pour suivre : `tail -f .git/auto-push.log`, ou l'outil MCP `etat_depot`.

> Les modifications directes sur le serveur restent possibles (corrections urgentes), mais elles contournent la
> revue : à réserver aux urgences, et à signaler ensuite dans une issue.

## 7. Protection de `main` (à régler une fois, sur GitHub)

*Settings → Rules → Rulesets → New branch ruleset* sur `main` : exiger une pull request avant fusion et exiger
le contrôle `validate` vert. Le serveur pousse ses commits automatiques avec une **clé de déploiement SSH**
(`~/.ssh/github_elyum_web`) : ajouter *Deploy keys* à la liste de contournement (*Bypass list*) du ruleset, sinon
ses envois seront refusés. Autre choix : renoncer aux modifications directes sur le serveur.
