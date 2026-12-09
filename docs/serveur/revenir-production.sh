#!/bin/sh
# Copie de référence : retour arrière de elyum.eu (compte root, lancé À LA MAIN, PAS depuis le dépôt).
#   install -o root -g root -m 755 docs/serveur/revenir-production.sh /usr/local/sbin/elyum-revenir-production
# Usage : elyum-revenir-production            remet la sauvegarde prise avant la dernière publication
#         elyum-revenir-production 20261210-1405   remet cette sauvegarde (voir ls /var/www/elyum.eu/sauvegardes)
# Bloque aussi la publication automatique (fichier /var/lib/elyum-publication/BLOQUER) : la supprimer une fois le problème corrigé par une PR.
set -eu
RACINE=/var/lib/elyum-publication
PROD=/var/www/elyum.eu/www
SAUV=/var/www/elyum.eu/sauvegardes
LOG=/var/log/elyum-publication.log

if [ $# -ge 1 ]; then
  copie="$SAUV/$1"
else
  copie=$(sed -n 's/^sauvegarde=//p' "$RACINE/production.info" 2>/dev/null)
fi
[ -n "$copie" ] && [ -f "$copie/index.html" ] || { echo "Sauvegarde introuvable : ${copie:-aucune}" >&2; ls -1 "$SAUV" >&2; exit 1; }

touch "$RACINE/BLOQUER"
rsync -a --delete --delay-updates "$copie/" "$PROD/"
echo "$(date '+%F %T') retour arrière manuel vers $copie ; publication automatique BLOQUÉE" >> "$LOG"
echo "elyum.eu remis à l'état de $copie. Publication automatique bloquée : rm $RACINE/BLOQUER pour la relancer."
