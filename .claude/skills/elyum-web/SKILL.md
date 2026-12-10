---
name: elyum-web
description: >-
  À charger EN PREMIER pour tout travail sur le dépôt WEB d'ELYUM (site vitrine https://test.elyum.eu, projet
  E.T.D.L, 10 langues). Donne la carte du dépôt et de la page, le chemin vers la mise en ligne, les règles non
  négociables et quelle skill sœur charger (elyum-web-qa, elyum-web-i18n, elyum-web-contenu). À déclencher dès
  qu'une tâche touche www/index.html, www/assets/i18n.js, contact.php, le livre blanc, le carrousel LinkedIn,
  les traductions, l'affichage mobile ou le formulaire de contact.
---

# elyum-web : orientation et carte

Vous travaillez dans **`ELYUMIN/WEB`**, la source de vérité du site vitrine d'ELYUM. Le site en ligne est
**le dossier `www/` de `main`** : le serveur le synchronise toutes les 10 minutes. Une fusion dans `main`, c'est
donc une mise en ligne, et elle est réservée à un humain. Vous livrez une **pull request** validée.

## Carte du dépôt

| Chemin | Contenu | Publié |
|---|---|---|
| `www/index.html` | toute la page : HTML, CSS (dans `<style>`) et JS (dans `<script>`) ; textes FR en ligne | oui |
| `www/assets/i18n.js` | `window.I18N = { en: {…}, de: {…}, … }` : les 9 autres langues | oui |
| `www/contact.php` | envoi du formulaire vers contact@elyum.eu (SMTP, anti-spam) | oui (exécuté) |
| `www/candidature.php` | candidature (CV, lettre en pièces jointes, 2 Mo par fichier) vers recrutement@elyum.eu ; rien n'est stocké sur le serveur | oui (exécuté) |
| `www/livre-blanc*.html`, `www/assets/*.pdf` | livre blanc **généré**, ne pas éditer à la main | oui |
| `www/assets/fonts/`, `siege/`, `favicon.svg` | polices auto-hébergées, photos du siège (floutées, sans EXIF) | oui |
| `livre-blanc-source/` | textes `i18n/xx.json`, `template.html`, `style.css`, `build.py` | non |
| `linkedin/` | carrousel 10 diapos : `carrousel.html` → `build.py` → PDF | non |
| `tools/` | `validate.sh`, `check-i18n.mjs`, `check-links.mjs`, `audit.mjs`, `mcp-server.mjs` | non |
| `docs/AMELIORATION-CONTINUE.md` | processus issue → PR → mise en ligne, prêt/terminé, rôles, MCP | non |

## Carte de la page (`www/index.html`)

Sections dans l'ordre, avec leur ancre : hero · `#etdl` (solution) · réseau des 10 villes · `#comprendre`
(pédagogie, défilement horizontal) · `#offres` · `#investir` · `#apropos` · `#equipe` · `#siege` (carrousel photo) ·
`#actualites` (dont le livre blanc) · `#carrieres` · `#faq` · `#contact` (formulaire, coordonnées, mentions légales)
· pied de page. Le CSS est rangé par blocs commentés (`/* ---- En-tête ---- */`, `/* Contact */`…), le HTML par
commentaires `<!-- 05 INVESTIR -->`.

Mécanismes du script (à connaître avant de modifier) :

- `$(sel, racine)` et `$$(sel, racine)` : raccourcis de `querySelector` / `querySelectorAll` (tableau).
- `t('clé')` : texte dans la langue courante. Il prend `I18N[lang]`, sinon le dictionnaire `FR` du script, sinon
  le français. `applyLang(lang)` réécrit chaque `[data-i18n]` et met à jour les liens du livre blanc (`data-wp`),
  la liste des villes (`renderCities`) et les indicatifs téléphoniques (`renderDial`).
- La langue vient de `?lang=xx`, sinon de `localStorage['elyum-lang']`, sinon c'est le français.
- `.split` : titres découpés en mots, ou en caractères en zh/ja, pour l'animation ; `.fade` : apparition au défilement.
- En-tête `.top` : fixe ; le flou est sur `.top::before`, pas sur `.top`, sinon le menu mobile fixe est piégé.

## Skills sœurs : laquelle charger

- Contrôler, tester, auditer, préparer une PR → **`elyum-web-qa`**
- Ajouter ou modifier un texte, une langue, le livre blanc → **`elyum-web-i18n`**
- Rédiger du contenu (FAQ, actualités, offres, investir, carrières, mentions) → **`elyum-web-contenu`**

## Règles non négociables (résumé de CLAUDE.md)

1. PR obligatoire, fusion humaine ; branche `type/sujet` ; jamais de push sur `main`.
2. Les 10 langues avancent ensemble ; les traductions faites par un agent sont signalées pour relecture.
3. Contenu réglementé (rendements, chiffres financiers, mentions légales, données personnelles, personnes) :
   décision humaine écrite, sinon issue `humain`.
4. Aucun secret dans Git ; rien de privé dans `www/`.
5. Jamais de vrai envoi du formulaire de contact pendant un test.
6. Ne jamais changer de branche dans le dossier publié du serveur : utiliser un worktree séparé.
7. Aucune dépendance externe (CDN, police distante, mesure d'audience, cookie).

## Avant de dire « fini »

`tools/validate.sh` vert, audit `local` propre sur ordinateur et téléphone, captures si le rendu change, PR
remplie, et une issue mise à jour. Après la fusion par l'humain : audit `en_ligne` (au plus 10 min plus tard),
puis fermer l'issue avec le résultat.
La production https://elyum.eu suit seule environ 2 h plus tard (lignes `PROD` du journal, outil `etat_depot`) :
un problème vu sur test dans ce délai → `touch /var/www/test.elyum.eu/publication/BLOQUER` et une issue ; ne jamais débloquer. Si vous avez appris un piège, ajoutez-le à `CLAUDE.md` ou à la skill.
