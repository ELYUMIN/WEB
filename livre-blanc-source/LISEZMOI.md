# Livre blanc E.T.D.L : sources

- `i18n/<langue>.json` : les textes (fr = référence, 10 langues, mêmes clés partout).
- `template.html` : la structure des 12 pages. `style.css` : la mise en page A4.
- `build.py` : génère `www/livre-blanc*.html` et `www/assets/ELYUM-livre-blanc-ETDL-<langue>.pdf`.
  Si une page déborde dans une langue, sa typographie est resserrée automatiquement.

Après modification d'un texte :

    python3 livre-blanc-source/build.py www          # toutes les langues
    python3 livre-blanc-source/build.py www fr en    # seulement certaines

Nécessite chromium et poppler-utils (pdfinfo).
