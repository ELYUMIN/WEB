---
name: elyum-web-qa
description: >-
  Contrôle qualité du site ELYUM : suite de validation (parité CI), audit dans Chromium (console, réseau,
  débordements, mobile, traductions, ponctuation CJK), captures d'écran, test sûr du formulaire de contact,
  vérification après mise en ligne. À charger pour tester une modification, préparer ou relire une pull request,
  auditer le site en ligne, ou enquêter sur une erreur d'affichage ou de console.
---

# elyum-web-qa : contrôler avant et après

## 1. Validation statique (= CI)

```bash
tools/validate.sh
```

| Étape | Outil | Échoue si |
|---|---|---|
| Traductions | `node tools/check-i18n.mjs` | une clé utilisée par la page (`data-i18n`, dictionnaire `FR`, appel `t('…')`) manque dans une langue ; une clé du livre blanc manque |
| Liens | `node tools/check-links.mjs` | un `href`/`src` local ou une ancre n'existe pas ; un PDF ou une page du livre blanc manque pour une langue |
| JS | `node --check` | erreur de syntaxe dans le `<script>` de `index.html` ou `assets/*.js` ; JSON-LD invalide |
| PHP | `php -l www/*.php` | erreur de syntaxe |
| JSON | lecture de `livre-blanc-source/i18n/*.json` | JSON invalide |
| Garde-fous | `git ls-files`, `git grep` | secret probable, fichier sensible suivi, fichier de travail (`.md`, `.py`, `.sh`…) dans `www/` |

Les « clés inutilisées » sont des avertissements, pas des erreurs.

## 2. Audit navigateur

```bash
node tools/audit.mjs local --lang fr,en,de,ja                    # votre version, aperçu PHP local
node tools/audit.mjs local --lang fr,zh --largeur 390 --hauteur 844   # téléphone
node tools/audit.mjs --lang fr,en,de,it,es,nl,pt,ru,zh,ja        # site en ligne, 10 langues
node tools/audit.mjs local --lang ja --capture /tmp/ja.png --section offres
```

Avec MCP : `auditer_site` (`cible`: `local` | `en_ligne` | URL) et `capture_ecran` (renvoie l'image).

L'audit relève : erreurs et avertissements de console, exceptions JS, requêtes 4xx/5xx ou en échec, images
cassées, défilement horizontal, éléments qui sortent de l'écran (hors zones prévues pour : bandeau défilant,
carrousels, pictogrammes des cartes d'offres), ancres mortes, traductions manquantes, ponctuation CJK orpheline.

**Quand auditer quoi.** Une modification de CSS ou de mise en page : ordinateur (1400) et téléphone (390), en fr et
dans une langue longue (de ou ru) et une langue CJK (ja ou zh). Une modification de texte : la langue touchée et
ja. Une modification de script : les 10 langues, car `applyLang` touche à tout.

**Regarder les captures.** L'audit ne voit pas tout : un texte qui déborde de sa carte, un chevauchement, un
contraste trop faible. Pour tout changement visuel, faire au moins une capture ordinateur et une capture
téléphone de la section touchée, et les joindre à la PR (avant/après si possible).

## 3. Formulaire de contact : tester sans envoyer

Un envoi réel arrive dans la boîte de l'entreprise : **interdit en test**.

- Refus côté serveur (aucun envoi) : `curl` sur `contact.php` avec un e-mail invalide (422 `invalid`), sans
  `rgpd=1` (422 `consent`), un téléphone trop court (422 `phone`), un `Origin` étranger (403), en `GET` (405).
- Parcours complet dans le navigateur : remplir le formulaire **et** le champ piège caché `site` (n'importe
  quelle valeur). Le serveur répond `{"ok":true}` sans rien envoyer, et l'écran de confirmation s'affiche.
- En aperçu local (`php -S`), `contact.php` tenterait un vrai envoi : ne soumettre qu'avec le champ piège.
- **Candidature** (`candidature.php`, vers recrutement@elyum.eu) : mêmes règles. Refus sans envoi : sans CV
  (422 `cv`), fichier qui n'est pas un vrai PDF/Word/ODT (415 `type`, le contenu est vérifié, pas seulement le nom),
  plus de 2 Mo (413 `size`), poste inconnu (422 `poste`), lien non `https://` (422 `link`). Parcours complet : champ
  piège `site` rempli. Envoyer un fichier avec `curl -F "cv=@fichier.pdf"` et les autres champs avec `--form-string`.
- Piège : dans le navigateur, l'aperçu local a pour origine `http://127.0.0.1:…`, que les deux scripts refusent (403) ;
  l'écran « merci » ne se teste donc qu'en ligne (avec le piège) ou en simulant la réponse (DevTools `Fetch.fulfillRequest`).
- Pour vérifier le message construit (pièces jointes) sans rien envoyer : copie du script qui livre à un faux serveur
  SMTP local, dans le dossier temporaire de la session, jamais dans `www/`.

## 4. Mise en page : comparer deux versions

L'audit ne voit pas une mise en page qui change (exemple réel : une règle `.in{…}` a décalé toutes les sections,
audit vert). `tools/regression.mjs` mesure la hauteur de chaque section et la position des repères (titres,
boutons, champs, tableaux, cartes), page parcourue jusqu'en bas, animations jouées :

```bash
node tools/regression.mjs git:origin/main local                        # ma branche par rapport à main
node tools/regression.mjs git:origin/main local --lang fr,de,ja --largeurs 1400,390
node tools/regression.mjs https://elyum.eu/ https://test.elyum.eu/     # ce qui partira en production
```

Code 0 = identique ; 1 = différences, **chacune doit correspondre à ce que la modification annonce**. Une section non
concernée qui bouge est un défaut. La CI exécute la comparaison sur chaque PR (job `mise-en-page`, informatif : le
rapport est dans le résumé de l'exécution). Le verdict revient à `@elyum-web-qualite`.

## 5. Après la fusion

La synchronisation du serveur prend au plus 10 minutes (outil `etat_depot` ou `.git/auto-push.log` : la ligne
`CONFLIT` signale un problème à remonter à un humain). Puis : `node tools/audit.mjs --lang …` sur le site en
ligne, `node tools/check-links.mjs --en-ligne`, et noter le résultat dans l'issue avant de la fermer.

## Pièges

- Chromium sans interface refuse les fenêtres de moins de 500 px : `audit.mjs` émule la largeur, ce qui est la bonne
  méthode. Les vieux scripts `--window-size=390,…` donnent un faux rendu.
- Le site anime les titres et les blocs au défilement : `audit.mjs` fait défiler toute la page avant d'inspecter, et
  force l'apparition (`.in`) avant une capture de section.
- Capture décalée (haut de page caché sous l'en-tête) : la page a `scroll-behavior:smooth`, et le retour en haut
  durait plus que l'attente avant la capture. `audit.mjs` défile désormais en `behavior:'instant'` et recommence
  jusqu'à ce que la position tienne. Avant de conclure à un défaut de mise en page vu sur une capture, le mesurer
  (`getBoundingClientRect` à l'ouverture de la page) : c'était un faux défaut le 10/12/2026.
- `pkill -f motif` tue aussi votre propre shell si le motif figure dans la commande : écrire `pkill -f "[c]hromium"`.
- Une URL `data:` contenant `#` est coupée au `#` : l'encoder (`encodeURIComponent`).
