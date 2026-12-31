---
name: elyum-web-contenu
description: >-
  Règles éditoriales et réglementaires du site ELYUM : ton, sources, ce qu'un agent peut rédiger seul et ce qui exige
  une décision humaine (rendement, chiffres financiers, investissement, mentions légales, données personnelles,
  personnes et photos). À charger avant de rédiger ou modifier un texte : FAQ, actualités, offres, section Investir,
  carrières, équipe, siège, mentions légales, livre blanc, carrousel LinkedIn.
---

# elyum-web-contenu : écrire juste, et savoir s'arrêter

## Ce qu'un agent peut faire seul (dans une PR relue)

- Corriger une faute, une coquille, une incohérence entre langues, un lien.
- Clarifier une phrase sans en changer le sens ni les chiffres.
- Rédiger une FAQ, une actualité ou une offre d'emploi **à partir d'éléments fournis dans l'issue** (pas inventés).
- Améliorer l'accessibilité : textes alternatifs, libellés, `aria-*`.

## Ce qui exige une décision humaine écrite (sinon : issue étiquetée `humain`)

| Sujet | Pourquoi |
|---|---|
| Rendement, rentabilité, valorisation, prix de part, tout chiffre du plan d'affaires | Publicité pour un investissement : encadrée (AMF). Le seul chiffre publié, « > 200 % sur 7 ans », est accompagné d'un avertissement qui doit rester **juste en dessous** et dans toutes les langues |
| Tarifs (0,08 € / 0,04 € par token…) | Engagement commercial |
| Mentions légales, adresse du siège, données personnelles, cookies | Obligations légales. L'adresse du KBIS reste tant que le transfert n'est pas enregistré |
| Noms, rôles, photos de personnes | Consentement (RGPD, droit à l'image). Les photos du siège sont floutées et sans EXIF. **Aucune photo** (personnes, événements, partenaires) n'est publiée sans l'autorisation écrite du responsable du site (décision du 16/12/2026, issue #5) |
| Partenaires, clients, labels, références réglementaires (MiCA, DLT Pilot, BCE…) | Une affirmation fausse engage la société |
| Promesses de calendrier (dates de lancement, de mise en production) | Engagement public |

Ne **jamais** ajouter le chiffre de rentabilité à un support où l'avertissement ne peut pas suivre (carrousel
LinkedIn, extrait, méta-description).

## Ton et forme

- Clair, factuel, sans superlatifs vides (« révolutionnaire », « unique au monde »). Phrases courtes.
- Vouvoiement. Le visiteur cible : institutions financières, dépositaires de données sensibles, secteur public, investisseurs.
- Chaque chiffre de contexte cite sa source (par exemple « Source : BCE, 2024 »), comme dans les sections existantes.
- Termes techniques expliqués une fois (permissionné, preuve à divulgation nulle, post-quantique) ; la section
  `#comprendre` sert de pédagogie, s'y référer plutôt que de réexpliquer.
- Écrire en français d'abord, puis traduire (skill `elyum-web-i18n`).

## Format d'une actualité (`#actualites` dans `www/index.html`)

Une actualité est une ligne `.row` dans `<div class="rows">`, **la plus récente en premier** :

```html
<div class="row fade" style="--c:var(--blue)"><span class="meta">10.12.2026<br>ELYUM</span><div data-i18n="n5"><h3>Titre court</h3><p>Une ou deux phrases factuelles.</p></div><span></span></div>
```

- **Clé** : `nN`, avec N = le plus grand numéro existant + 1 (jamais réutiliser une clé retirée). Sa valeur, en
  français dans le HTML et dans les 9 langues dans `www/assets/i18n.js`, contient `<h3>…</h3><p>…</p>`.
- **Méta** (colonne de gauche) : une date `JJ.MM.AAAA<br>ELYUM` (identique dans toutes les langues, sans clé), ou un
  mot traduit avec sa clé `nNm` (« Publication », « Eurosystème »…).
- **Avec lien** : `<a class="row fade" href="…">` et `<span class="go"><svg><use href="#arrow"/></svg></span>` à la place
  du `<span></span>` final ; lien externe : `target="_blank" rel="noopener"`. Un fichier à télécharger est hébergé dans
  `www/assets/`, jamais ailleurs.
- **Couleur** `--c` : alterner `--blue`, `--yellow`, `--lavender`, `--azur` pour que deux lignes voisines diffèrent.
- **Longueur** : titre de 6 mots au plus ; texte de 30 mots au plus (les langues allemande et russe allongent de 30 %).
- **Nombre** : 6 lignes au plus ; la ligne LinkedIn « Suivre ELYUM Innovation » reste en dernier.
- **Page article dédiée** (pour un lien LinkedIn avec son propre aperçu) : écrire `actualites-source/<slug>.json`
  (10 langues), lancer `python3 actualites-source/build.py`, qui produit `www/actu-<slug>[-<lang>].html` ; la ligne
  d'actualité pointe vers `actu-<slug>.html` avec `data-art="<slug>"` (le script choisit la page de la langue).

## Supports dérivés

- **Livre blanc** (`livre-blanc-source/`) : public. Ni chiffres du plan d'affaires, ni détails brevetables, ni noms de
  l'équipe sauf le fondateur.
- **Carrousel LinkedIn** (`linkedin/carrousel.html`) : reprend le site en 10 diapos ; pas de rendement chiffré ; la
  dernière diapo renvoie vers le site et contact@elyum.eu. Régénérer avec `python3 linkedin/build.py`.
- Un texte modifié sur le site et repris dans le livre blanc ou le carrousel : signaler dans la PR s'il faut aussi
  mettre à jour ces supports (et le faire si l'issue le demande).
