# ELYUM : site web

Dépôt de référence du site vitrine d'**ELYUM** (projet E.T.D.L, *European Trustworthy Distributed Ledger*).

- **Site de test :** https://test.elyum.eu
- **Langues :** français (langue par défaut), anglais, allemand, italien, espagnol, néerlandais, portugais, russe, chinois et japonais.
- **Technique :** pages statiques en HTML, CSS et JavaScript, sans framework ni étape de compilation, plus un petit script PHP pour le formulaire de contact. Le dossier `www/` est publié tel quel.

---

## Contenu du dépôt

```
WEB/
├── www/                          ← ce que le serveur publie
│   ├── index.html                ← le site (une seule page) : HTML, CSS et JS
│   ├── livre-blanc.html          ← livre blanc, version web en français
│   ├── livre-blanc-xx.html       ← même document dans les autres langues (en, de, it…)
│   ├── contact.php               ← envoi du formulaire de contact vers contact@elyum.eu
│   ├── candidature.php           ← envoi des candidatures (CV en pièce jointe) vers recrutement@elyum.eu
│   └── assets/
│       ├── i18n.js               ← traductions du site (toutes les langues sauf le français)
│       ├── fonts/                ← polices Sora (titres) et Cantarell (texte), hébergées ici
│       ├── siege/                ← photos du carrousel « Notre futur siège social »
│       ├── favicon.svg
│       ├── ELYUM-livre-blanc-ETDL-xx.pdf   ← livre blanc en PDF, une version par langue
│       └── ELYUM-livre-blanc-ETDL.pdf      ← copie de la version française (ancien lien)
│
├── linkedin/                     ← carrousel LinkedIn (non publié sur le site)
│   ├── carrousel.html            ← les 10 diapos (textes et mise en page)
│   ├── build.py                  ← génère le PDF
│   └── ELYUM-carrousel-linkedin.pdf
│
├── tools/                        ← contrôles, audit navigateur, serveur MCP (non publiés)
│   ├── validate.sh               ← suite de validation (= CI)
│   ├── check-i18n.mjs, check-links.mjs, audit.mjs, regression.mjs (mise en page comparée)
│   └── mcp-server.mjs            ← serveur MCP « elyum-web » pour les agents
│
├── docs/
│   ├── AMELIORATION-CONTINUE.md  ← processus issue → PR → mise en ligne, rôles, MCP
│   └── serveur/                  ← copie de référence du script de synchronisation du serveur
│
├── .claude/                      ← skills et agents pour Claude Code (versionnés)
├── .mcp.json, .cursor/mcp.json   ← serveurs MCP du projet (Claude Code, Cursor)
├── .github/                      ← CI (validate.yml), modèles d'issues et de PR
├── CLAUDE.md, AGENTS.md          ← règles pour les agents
│
├── livre-blanc-source/           ← sources du livre blanc (non publiées)
│   ├── i18n/xx.json              ← les textes, un fichier par langue
│   ├── template.html             ← structure des 12 pages
│   ├── style.css                 ← mise en page A4 et version web
│   ├── build.py                  ← génère les pages web et les PDF
│   └── LISEZMOI.md
│
└── README.md
```

## Le site (`www/index.html`)

Le site tient en une seule page, découpée en sections. Chaque section a une ancre, utilisée par le menu et le pied de page :

| Ancre | Section |
|---|---|
| `#etdl` | Présentation d'E.T.D.L |
| `#comprendre` | Comprendre la tokenisation |
| `#offres` | Offres |
| `#investir` | Investir |
| `#apropos` | La société |
| `#equipe` | L'équipe |
| `#siege` | Notre futur siège social (projet, carrousel photo) |
| `#actualites` | Actualités, dont le lien de téléchargement du livre blanc |
| `#carrieres` | Carrières |
| `#faq` | Questions fréquentes |
| `#contact` | Formulaire de contact, coordonnées, mentions légales |

### Formulaire de contact

Le formulaire envoie directement le message à **contact@elyum.eu** : le visiteur n'a pas besoin d'ouvrir sa messagerie. L'envoi passe par `www/contact.php` (PHP, déjà actif sur le serveur).

- **E-mail reçu :** expéditeur « Site ELYUM » (`formulaire@test.elyum.eu`), objet `Site test.elyum.eu : <profil>, <nom>`. Le bouton *Répondre* répond directement au visiteur.
- **Téléphone :** un menu d'indicatifs (65 pays, noms dans la langue du site) est présélectionné selon la langue. Si le visiteur tape un numéro international (+41…, 0041…), le pays se sélectionne tout seul. Le numéro arrive au format international, par exemple `+33 6 76 95 81 98 (FR)` ; le 0 national est retiré, sauf pour l'Italie et Saint-Marin.
- **Anti-spam :** champ piège invisible, délai minimum de 3 secondes, 5 messages par heure et par adresse IP. Un robot reçoit une fausse confirmation, et rien n'est envoyé.
- **Sécurité :** les champs sont contrôlés et tronqués, et les retours à la ligne sont interdits dans les en-têtes (pas d'injection). Seules les pages du site peuvent appeler le script.
- **Mode d'envoi par défaut :** livraison directe aux serveurs de réception d'OVH (MX de elyum.eu), sans mot de passe.
- **Mode d'envoi recommandé :** pour une meilleure délivrabilité, créer une boîte OVH dédiée (par exemple `formulaire@elyum.eu`), puis le fichier `/var/www/test.elyum.eu/contact-smtp.ini`. Ce fichier est hors du dépôt et hors du site publié, et ne doit jamais être commité :

  ```ini
  user = "formulaire@elyum.eu"
  pass = "mot de passe de la boîte"
  ; server = "ssl://ssl0.ovh.net:465"   (valeur par défaut)
  ```

  Le script l'utilise automatiquement dès qu'il existe. Protéger le fichier : `chmod 640`, groupe `www-data`.

### Modifier un texte

1. **En français :** modifier directement le texte dans `www/index.html`. L'élément porte un attribut `data-i18n="clé"`.
2. **Dans les autres langues :** chercher la même clé dans `www/assets/i18n.js` et la modifier dans chaque bloc de langue (`en:`, `de:`…).

Toute clé utilisée dans `index.html` doit exister dans les 9 autres langues. Sinon, le texte reste en français quand on change de langue.

### Langue

- Le visiteur choisit sa langue avec le bouton 🌐 en haut à droite. Son choix est retenu par le navigateur.
- On peut aussi donner la langue dans l'adresse, par exemple `https://test.elyum.eu/?lang=de`.
- Les liens vers le livre blanc (Actualités et pied de page) suivent automatiquement la langue choisie.

### Photos du siège

- Les photos de `www/assets/siege/` sont redimensionnées à 1600 px et leurs métadonnées (EXIF) sont supprimées.
- Les personnes visibles sont floutées.
- Pour ajouter une photo : appliquer le même traitement, puis ajouter un bloc `<figure class="hq-s">` dans la section `#siege` et sa légende (`hq.cN`) dans `i18n.js`.

## Le livre blanc

Le document existe en 10 langues, chacune en version web et en PDF A4 de 12 pages. Les deux sont générés à partir des mêmes textes.

```bash
cd WEB
python3 livre-blanc-source/build.py www            # régénère toutes les langues
python3 livre-blanc-source/build.py www fr en      # seulement certaines langues
```

- **Outils nécessaires :** `chromium` et `poppler-utils`.
- **Débordements :** si un texte devient trop long pour sa page, le script réduit légèrement la typographie de cette page.
- **Résultat :** le script affiche le nombre de pages de chaque PDF, qui doit rester à 12.
- **Ce qui est volontairement absent :** chiffres du business plan, détails techniques brevetables, noms de l'équipe (sauf le fondateur). Le document est public.

## Le carrousel LinkedIn

Le dossier `linkedin/` contient une présentation du site en 10 diapos au format LinkedIn (portrait 1080 × 1350 px).

- **Publier :** sur LinkedIn, *Commencer un post* → *Ajouter un document* → choisir `linkedin/ELYUM-carrousel-linkedin.pdf`, puis donner un titre au document.
- **Modifier :** changer le texte dans `linkedin/carrousel.html`, puis lancer `python3 linkedin/build.py`.
- **Volontairement absent :** l'objectif de rentabilité de la section Investir. Un rendement chiffré dans une publication publique s'apparente à de la sollicitation d'investisseurs.

## Travailler avec des agents (amélioration continue)

Le dépôt est équipé pour que des agents (Claude Code, Cursor…) améliorent le site, sous contrôle humain :

- **Règles :** [CLAUDE.md](CLAUDE.md) et [AGENTS.md](AGENTS.md). Rien ne part en ligne sans pull request fusionnée par un humain.
- **Processus :** [docs/AMELIORATION-CONTINUE.md](docs/AMELIORATION-CONTINUE.md) : issue, branche, PR, CI, revue, mise en ligne, vérification.
- **Fonctionnement en diagrammes :** [docs/FONCTIONNEMENT.md](docs/FONCTIONNEMENT.md) : issues, Claude, agents, contrôles GitHub, mise en ligne sur test puis elyum.eu.
- **Agents :** `@elyum-web-dev` réalise une issue jusqu'à la PR ; `@elyum-web-auditeur` contrôle le site en ligne et ouvre des issues ; `@elyum-web-communication` publie les actualités et textes dans les 10 langues et prépare les messages LinkedIn ; `@elyum-web-traducteur` s'occupe uniquement des langues (traductions, terminologie, typographie, livre blanc traduit) ; `@elyum-web-qualite` contrôle chaque PR avant fusion et le candidat avant la production.
- **Serveurs MCP :** `elyum-web` (outils du site : validation, audit, captures, génération des PDF) et `github` (issues, PR).
  Chaque poste a besoin de Node 18+, PHP 8, Chromium et d'un jeton GitHub dans `GITHUB_PERSONAL_ACCESS_TOKEN`.
- **Contrôles :** `tools/validate.sh` (aussi lancé par la CI GitHub à chaque PR), `node tools/audit.mjs local` et `node tools/regression.mjs git:origin/main local` (mise en page comparée à main).

## Mise en ligne et sauvegarde

Le serveur publie directement le dossier `www/` de ce dépôt. Une modification enregistrée sur le serveur est donc **en ligne immédiatement**.

GitHub est mis à jour automatiquement :

- **À chaque commit :** il est envoyé sur GitHub.
- **Toutes les 10 minutes :** une tâche planifiée (cron, script `~/auto-commit-web.sh`) enregistre les fichiers modifiés et les envoie, avec le message « Mise à jour automatique du … ».
- **Journal des envois :** `.git/auto-push.log`.

Pour une modification importante, mieux vaut faire un commit à la main avec un message clair, plutôt que d'attendre le commit automatique :

```bash
cd /var/www/test.elyum.eu/WEB
git add -A
git commit -m "Ce qui a changé et pourquoi"
```

Les demandes de modification se suivent dans les *issues* GitHub. Citer leur numéro dans le message de commit, par exemple `Réf. #1`.

## Fournir les éléments qui manquent (textes, logos, photos)

Plusieurs rubriques attendent des informations que seul le responsable peut donner : dirigeants, fiches de poste, historique, partenaires, offres. Elles sont signalées par l'étiquette `humain` dans les issues.

**La liste à remplir** est sur le serveur, hors du dépôt et hors du site publié : `/var/www/test.elyum.eu/RESSOURCES/005_A_FOURNIR/A_FOURNIR.txt`. Chaque sujet y a son numéro d'issue et son sous-dossier.

Une fois les éléments fournis, prévenez l'agent : « j'ai rempli le fichier A_FOURNIR » ou « j'ai répondu sur l'issue #n ». Il prépare la pull request et lance le contrôle qualité. La mise en ligne n'a lieu qu'à votre fusion.

Ce que vous écrivez, dans le fichier ou dans un commentaire d'issue, vaut **décision écrite** : l'agent le recopie dans la PR.

**Ce dépôt est public** : tout ce qui est déposé sur GitHub, y compris un fichier joint à un commentaire, est visible par tous, et le reste après suppression. Selon la nature de l'élément, passez donc par GitHub ou par le serveur.

### Ce qui peut passer par GitHub

- **Textes :** réponses, dates, missions d'un poste, texte d'une annonce.
- **Fichiers publics :** un logo de partenaire avec son autorisation, une fiche de poste déjà publiée.

Pour répondre sur une issue :

1. Ouvrez l'issue concernée, par exemple https://github.com/ELYUMIN/WEB/issues/37.
2. Écrivez votre réponse dans la zone de commentaire, en bas de la page.
3. Pour joindre un fichier, glissez-le dans la zone de commentaire, ou cliquez sur « Paste, drop, or click to add files ». GitHub ajoute le lien tout seul.
4. Cliquez sur **Comment**.

Ne déposez pas de fichier directement dans le dépôt, ni avec « Add file » ni dans `www/`. Tout ce qui est dans `www/` est publié sur le site. Les fichiers entrent dans le dépôt par une PR préparée par l'agent.

### Ce qui ne passe jamais par GitHub

- les photos de personnes ;
- les CV et les données personnelles ;
- les accords écrits signés ;
- les documents internes.

Déposez-les sur le serveur, dans le sous-dossier du sujet, sous `RESSOURCES/005_A_FOURNIR/`, par exemple `34_dirigeants/`. Pour l'envoi, utilisez SFTP (FileZilla, WinSCP) ou `scp` :

```bash
scp photo.jpg adm2@<serveur>:/var/www/test.elyum.eu/RESSOURCES/005_A_FOURNIR/34_dirigeants/
```

Une photo n'est publiée qu'avec l'autorisation écrite du responsable et l'accord écrit de chaque personne visible. Avant publication, l'agent la réduit et retire ses métadonnées (EXIF, position GPS).

## Points ouverts

- Les traductions ont été faites par IA. Il faut les faire relire par des locuteurs natifs, en priorité pour le chinois, le japonais et le russe.
- Les mentions légales gardent l'adresse du siège inscrite au KBIS, tant que le transfert vers l'Atelier des Projets (Saint-Gély-du-Fesc) n'est pas enregistré.
- Les photos 05 et 11 du siège sont en basse résolution (384 × 512 px).
- L'historique Git contient encore d'anciennes versions des photos du siège, non floutées.
