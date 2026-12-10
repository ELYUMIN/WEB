# CLAUDE.md : guide de travail du dépôt `WEB` (site ELYUM)

À lire en premier par tout agent ou toute session qui travaille dans ce dépôt.

> **Outillage agents, versionné dans le dépôt.**
> - **Skills** dans `.claude/skills/` : charger `elyum-web` d'abord (carte et règles), puis la skill du sujet :
>   `elyum-web-qa` (contrôles), `elyum-web-i18n` (traductions), `elyum-web-contenu` (textes et règles éditoriales).
> - **Agents** dans `.claude/agents/` : `@elyum-web-dev` réalise une amélioration de bout en bout ;
>   `@elyum-web-auditeur` contrôle le site et ouvre des issues, sans rien modifier ;
>   `@elyum-web-communication` publie actualités et textes dans les 10 langues et prépare les messages LinkedIn ;
>   `@elyum-web-traducteur` s'occupe uniquement des langues : traductions, terminologie, typographie, livre blanc traduit ;
>   **`@elyum-web-qualite` contrôle chaque PR avant fusion et le candidat avant la production** (statut `qualite` exigé).
> - **Serveur MCP `elyum-web`** (`tools/mcp-server.mjs`, déclaré dans `.mcp.json`) : validation, audit en navigateur,
>   captures d'écran, génération du livre blanc et du carrousel.
>
> Quand vous apprenez quelque chose de durable (un piège, une règle), mettez à jour la skill concernée dans la même PR.

## Ce qu'est ce dépôt

La **source de vérité du site vitrine d'ELYUM** (projet E.T.D.L), publié sur https://test.elyum.eu.

- Site statique d'une seule page (`www/index.html`) en 10 langues, plus `www/contact.php` pour le formulaire de contact
  et `www/candidature.php` pour les candidatures (CV en pièce jointe, vers recrutement@elyum.eu).
- Le serveur publie **directement** le dossier `www/` de la branche `main`. Fusionner dans `main`, c'est **mettre en ligne**.
- **Production** : https://elyum.eu reçoit `main` automatiquement, 2 h après une validation et un audit réussis de
  test.elyum.eu (docs/AMELIORATION-CONTINUE.md §8). Fusionner, c'est donc aussi publier en production ce jour-là.
- Le processus complet (issue → branche → PR → revue → mise en ligne → vérification) est dans
  **[docs/AMELIORATION-CONTINUE.md](docs/AMELIORATION-CONTINUE.md)**. La présentation générale est dans [README.md](README.md).

## Valider avant chaque pull request (OBLIGATOIRE)

```bash
tools/validate.sh                                  # = la CI : traductions, liens, syntaxe JS/PHP/JSON, garde-fous
node tools/audit.mjs local --lang fr,en,ja         # audit navigateur de VOTRE version (aperçu PHP local)
node tools/audit.mjs local --lang fr --largeur 390 --hauteur 844   # idem sur téléphone
```

Avec MCP, les outils `valider`, `auditer_site` (cible `local`) et `capture_ecran` font la même chose.
Une PR dont la validation échoue n'est pas prête : corrigez, ou dites clairement ce qui échoue et pourquoi.
Une modification visible se vérifie aussi avec `node tools/regression.mjs git:origin/main local` (mise en page
comparée à main). Avant la fusion, toute PR passe par **`@elyum-web-qualite`**, qui pose le statut `qualite`.

## Règles non négociables

1. **Rien ne part en ligne sans pull request relue et fusionnée par un humain.** Un agent travaille dans une
   branche `type/sujet` (`fix/…`, `feat/…`, `contenu/…`, `i18n/…`, `docs/…`) et ouvre une PR. Il ne fusionne pas,
   il ne pousse pas sur `main`, il ne modifie pas les fichiers du serveur.
2. **Les 10 langues avancent ensemble.** Tout texte ajouté ou modifié en français l'est aussi dans
   `www/assets/i18n.js` pour les 9 autres langues (voir la skill `elyum-web-i18n`). Une traduction faite par
   un agent est signalée dans la PR comme **à faire relire par un locuteur natif**.
3. **Contenu réglementé : décision humaine.** Ne jamais ajouter ni modifier, sans demande explicite et écrite
   du responsable : un rendement, un chiffre financier, une promesse d'investissement (risque de
   démarchage financier, AMF), les mentions légales, la politique de données personnelles, les noms ou
   photos de personnes. En cas de doute, ouvrir une issue étiquetée `humain` au lieu de modifier.
4. **Aucun secret dans Git.** Le mot de passe SMTP vit dans `/var/www/test.elyum.eu/contact-smtp.ini`, hors du
   dépôt. Rien dans `www/` qui ne doive être public (pas de `.md`, `.py`, `.sh`, journaux) : tout y est servi tel quel.
5. **Ne jamais envoyer de vrai message par le formulaire de contact ni de candidature** pendant un test : il arrive dans la boîte
   de l'entreprise. Utiliser le champ piège (`site=test`) qui fait répondre « ok » sans envoyer.
6. **Ne jamais changer de branche dans le dossier publié** `/var/www/test.elyum.eu/WEB` : il sert le site en ligne.
   Sur le serveur, travailler dans un *worktree* séparé (docs/AMELIORATION-CONTINUE.md §6).
7. **Pas de dépendance externe ajoutée au site** (CDN, police distante, script de mesure d'audience, cookie) :
   tout est hébergé ici, sans cookie, et les mentions légales l'affirment.

## Gestes réservés à l'humain

Fusionner une PR (= mise en ligne) ; modifier la configuration du serveur (Apache, PHP, cron et script de
synchronisation, messagerie, DNS, certificats) ; créer ou changer `contact-smtp.ini` ; publier à la main sur le domaine de production `elyum.eu`, installer ou modifier sa publication automatique, la débloquer (docs/AMELIORATION-CONTINUE.md §8) ; régler la
protection de branche GitHub ; valider tout contenu réglementé (règle 3) ; obtenir le consentement des personnes
photographiées.

## Conventions

- **Commits** en français, courts, au format `Sujet : ce qui change` (par exemple
  `Formulaire : indicatif international pour le téléphone`), le corps explique le pourquoi. Citer l'issue : `Réf. #12`.
- **PR** : remplir le modèle (`.github/pull_request_template.md`) : objet, changements, validation faite (sorties),
  captures avant/après si le rendu change, points à faire vérifier par un humain.
- **Code** : HTML/CSS/JS sans framework ni étape de compilation ; commentaires en français ; ne pas introduire de
  bibliothèque. Garder le style existant (variables CSS `--blue`, `--ink`…, helpers `$` et `$$`, fonction `t()`).
- **Rendre compte fidèlement** : si un contrôle a échoué ou n'a pas été fait, le dire, avec la sortie.

## Pièges connus

- Chromium sans interface ne descend pas sous 500 px de fenêtre : utiliser l'émulation (`tools/audit.mjs --largeur 390`).
- Un ancêtre avec `backdrop-filter` ou `transform` devient le bloc conteneur des éléments `position:fixed`
  (c'est ce qui cassait le menu mobile) : poser ces effets sur un pseudo-élément.
- Les titres `.split` sont découpés en mots, et en caractères en chinois et japonais : la ponctuation doit rester
  collée au caractère voisin (`splitEl` dans `index.html`).
  En français, l'espace avant `? ! : ;` dans un titre `.split` est un `&nbsp;` : le découpage ne coupe que sur les
  espaces ordinaires, donc la ponctuation reste collée au mot (l'espace fine `&#8239;` est presque invisible dans la police des titres).
- L'extension PHP `mbstring` n'est pas installée sur le serveur : ne pas utiliser `mb_*` dans `contact.php` ni `candidature.php`.
- La classe **`in`** est réservée : le script l'ajoute à chaque bloc qui apparaît au défilement (`.fade.in`, `.split.in`…).
  Ne jamais l'utiliser comme nom de composant (une règle `.in{…}` s'appliquerait à toute la page). Préfixer les classes
  d'un nouveau composant (`ap-…` pour la candidature).
- Le livre blanc se régénère avec `livre-blanc-source/build.py` ; chaque PDF doit rester à 12 pages.
