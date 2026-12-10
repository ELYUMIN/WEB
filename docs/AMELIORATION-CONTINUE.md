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
  Contrôle qualité @elyum-web-qualite ── mesures refaites, mise en page comparée à main → statut « qualite »
     │  sans statut « qualite » vert, GitHub refuse la fusion (§7)
     ▼
  Revue humaine ── relit le diff, les captures, les « points à vérifier »
     │  fusion dans main
     ▼
  Serveur : synchronisation automatique toutes les 10 min (git pull) → en ligne
     │
     ▼
  Vérification en ligne (audit sur https://test.elyum.eu) → issue fermée
     │  validation + audit automatiques de test, puis 2 h sans changement (§8)
     ▼
  Publication automatique sur https://elyum.eu (sauvegarde, contrôle, audit)
         pendant les 2 h : @elyum-web-qualite compare test.elyum.eu à elyum.eu et peut poser BLOQUER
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
- [ ] le **contrôle qualité** est passé : commentaire `QUALITÉ : OK` et statut `qualite` vert de `@elyum-web-qualite` ;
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
| **`@elyum-web-communication`** (agent) | à partir de faits fournis par un humain : actualités, textes, FAQ, offres d'emploi dans les 10 langues, carrousel LinkedIn ; propose le message LinkedIn dans la PR | inventer un fait ou un chiffre, nommer une personne, publier sur LinkedIn ou ailleurs, fusionner |
| **`@elyum-web-traducteur`** (agent) | uniquement les langues : traduit les textes français dans les 9 autres langues, corrige et harmonise (glossaire de la skill `elyum-web-i18n`), typographie, livre blanc traduit ; relit une langue et ouvre des issues | changer le sens ou le contenu du français, traduire librement un texte réglementé, toucher à la mise en page, fusionner |
| **`@elyum-web-qualite`** (agent) | contrôle **chaque PR avant fusion** et le candidat à la production : validation, audit, mise en page comparée à `main` (`tools/regression.mjs`), parcours réels, contenu réglementé ; verdict en commentaire et statut `qualite` ; peut poser `BLOQUER` | modifier le code, fusionner, approuver, retirer `BLOQUER` |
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
- « @elyum-web-communication : publie l'actualité de l'issue #15 et propose le message LinkedIn. »
- « Montre-moi la section offres en japonais sur téléphone » (outil `capture_ecran`).

## 6. Mise en ligne côté serveur

> **Installé le 09/12/2026.** Copie de référence : [`docs/serveur/auto-commit-web.sh`](serveur/auto-commit-web.sh) ;
> l'ancienne version (sans récupération de `main`) est sauvegardée sur le serveur dans `~/auto-commit-web.sh.avant-pull`.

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

> **Réglé le 09/12/2026** (ruleset « AutoSyncMain ») : PR obligatoire avec 1 approbation, contrôle `validate`,
> pas de force push ni de suppression, **liste de contournement vide**. Conséquence : les commits « Mise à jour
> automatique… » du serveur ne peuvent plus être poussés ; une modification directe sur le serveur reste sur test et
> **bloque la publication sur elyum.eu** (§8) tant qu'elle n'est pas passée par une PR. Les agents ouvrent leurs PR
> avec le compte `elyum-bot` (rôle *Write*) ; un humain approuve et fusionne avec son propre compte.
>
> **À ajouter (geste humain)** : dans ce ruleset, *Require status checks to pass* → *Add checks* → **`qualite`**.
> Ce statut est posé par l'agent `@elyum-web-qualite` sur le dernier commit de la PR (`gh api …/statuses/<sha>`).
> Tant qu'il n'est pas vert, GitHub refuse la fusion : aucune modification n'atteint test puis la production sans
> contrôle qualité. Un nouveau commit sur la PR remet le contrôle à zéro.

## 8. Publication automatique sur elyum.eu (production)

> **À installer par un humain** (compte root). Copies de référence : [`docs/serveur/verifier-test.sh`](serveur/verifier-test.sh),
> [`docs/serveur/publier-production.sh`](serveur/publier-production.sh), [`docs/serveur/revenir-production.sh`](serveur/revenir-production.sh).
> Comme pour §6, ce qui s'exécute est installé hors du dépôt : une PR ne change pas ce qui tourne en production.

### Fonctionnement

1. **Vérification de test** (`~/verifier-test.sh`, compte adm2, toutes les 10 min, 5 min après la synchronisation).
   Si test.elyum.eu sert exactement `main` de GitHub (donc du contenu relu) et que ce commit n'a pas encore été
   vérifié : `tools/validate.sh`, puis audit navigateur de https://test.elyum.eu en 10 langues sur ordinateur et en
   fr et ja sur téléphone (environ 2 min 30). Tout est vert : il écrit le **candidat** (`commit` et heure) dans
   `/var/www/test.elyum.eu/publication/candidat.info`. Un nouveau commit sur test annule le candidat et relance tout.
2. **Publication** (`elyum-publier-production`, compte root, toutes les 10 min). Il publie le candidat si :
   le délai de **2 h** depuis la vérification est écoulé ; ce commit est **exactement `main` sur GitHub**, qu'il
   récupère lui-même avec une clé en lecture seule ; aucun fichier `BLOQUER` n'existe. Il **sauvegarde** elyum.eu
   (`/var/www/elyum.eu/sauvegardes/`, 10 gardées), copie `www/` du commit (fichiers absents du dépôt supprimés),
   vérifie que https://elyum.eu sert bien la nouvelle page ; sinon il **remet la sauvegarde et bloque**.
3. **Contrôle de la production** : au passage suivant, `verifier-test.sh` audite https://elyum.eu (mêmes langues)
   et écrit `audit OK` ou une ligne `ALERTE` dans le journal.

Sécurité : le contenu publié vient du clone GitHub de root, jamais d'un dossier modifiable par adm2 (où tournent les
agents) ; root ne lit côté adm2 qu'un numéro de commit et une heure, contrôlés, et n'y écrit rien.

### Suivre, bloquer, revenir en arrière

| Geste | Commande |
|---|---|
| Suivre | outil MCP `etat_depot` ou `tail .git/auto-push.log` (lignes `PROD`) ; côté root : `/var/log/elyum-publication.log` |
| Ce qui est en ligne | `cat /var/lib/elyum-publication/production.info` |
| **Bloquer** la publication (avant la fin des 2 h) | `touch /var/www/test.elyum.eu/publication/BLOQUER` (compte adm2) |
| Débloquer | `rm /var/www/test.elyum.eu/publication/BLOQUER` et, si un échec ou un retour arrière l'a posé, `rm /var/lib/elyum-publication/BLOQUER` (root) |
| **Revenir en arrière** | `elyum-revenir-production` (root) : remet la sauvegarde d'avant la dernière publication et bloque ; ou `elyum-revenir-production AAAAMMJJ-HHMMSS` |

Un agent peut bloquer (jamais débloquer) s'il constate un problème sur test, et le signale dans une issue.
Il ne crée ni ne modifie jamais `candidat.info` à la main.

### Installation (une fois, par un humain)

```bash
# 1. Clé GitHub en lecture seule pour root
sudo ssh-keygen -t ed25519 -N '' -C 'elyum-publication (lecture)' -f /root/.ssh/elyum_web_lecture
sudo cat /root/.ssh/elyum_web_lecture.pub
#    GitHub → ELYUMIN/WEB → Settings → Deploy keys → Add deploy key : coller, NE PAS cocher « Allow write access »
sudo sh -c 'ssh-keyscan github.com >> /root/.ssh/known_hosts'

# 2. Scripts root (depuis une copie relue du dépôt, après fusion de la PR)
cd /var/www/test.elyum.eu/WEB
sudo install -o root -g root -m 755 docs/serveur/publier-production.sh /usr/local/sbin/elyum-publier-production
sudo install -o root -g root -m 755 docs/serveur/revenir-production.sh /usr/local/sbin/elyum-revenir-production

# 3. Vérification (compte adm2) : planifiée 5 min après la synchronisation
cp docs/serveur/verifier-test.sh ~/verifier-test.sh && chmod +x ~/verifier-test.sh
(crontab -l; echo '5-59/10 * * * * /home/adm2/verifier-test.sh') | crontab -

# 4. Premier essai, bloqué : vérifier sans publier
touch /var/www/test.elyum.eu/publication/BLOQUER 2>/dev/null || { mkdir -p /var/www/test.elyum.eu/publication && touch /var/www/test.elyum.eu/publication/BLOQUER; }
~/verifier-test.sh && cat /var/www/test.elyum.eu/publication/candidat.info

# 5. Publication planifiée (root), puis déblocage quand vous êtes prêt
echo '*/10 * * * * root /usr/local/sbin/elyum-publier-production' | sudo tee /etc/cron.d/elyum-publication
rm /var/www/test.elyum.eu/publication/BLOQUER
```

**À savoir avant la première publication :**
- elyum.eu n'est aujourd'hui qu'une copie manuelle du 07/12/2026, en retard sur test (ponctuation chinoise et
  japonaise non corrigée, par exemple). La première publication l'alignera sur `main`.
- `_m.html` (copie de `index.html` avec un script de mesure, reste de débogage du menu mobile) sera **supprimé**,
  comme tout fichier absent du dépôt ; il reste dans la sauvegarde.
- `contact.php` arrivera sur elyum.eu : il y lit sa configuration SMTP dans **`/var/www/contact-smtp.ini`**
  (deux dossiers au-dessus de `www/`). À créer par un humain avant la première publication, sinon le formulaire
  de elyum.eu n'enverra pas les messages par le SMTP prévu. Tester ensuite avec le champ piège (`site=test`).
