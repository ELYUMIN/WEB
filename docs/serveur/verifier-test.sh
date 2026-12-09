#!/bin/sh
# Copie de référence : vérification du site de test avant publication sur elyum.eu (compte adm2, PAS exécutée depuis le dépôt).
#   cp docs/serveur/verifier-test.sh ~/verifier-test.sh && chmod +x ~/verifier-test.sh
#   crontab -e (compte adm2) :  5-59/10 * * * * /home/adm2/verifier-test.sh
# Voir docs/AMELIORATION-CONTINUE.md §8.
#
# Toutes les 10 min, 5 min après la synchronisation de test.elyum.eu :
#  1. si test.elyum.eu sert exactement main de GitHub (contenu relu) et que ce commit n'a pas encore été vérifié,
#     lance la validation et l'audit navigateur de https://test.elyum.eu (10 langues sur ordinateur, 2 sur téléphone) ;
#  2. si tout est vert, écrit le « candidat » (commit + heure de vérification) que le script root
#     publier-production.sh publiera sur elyum.eu une fois le délai écoulé ;
#  3. après une publication, audite https://elyum.eu et signale tout problème (ligne ALERTE).
# Ce script ne publie rien : il n'a pas le droit d'écrire dans /var/www/elyum.eu.
set -u
DEPOT=${ELYUM_DEPOT:-/var/www/test.elyum.eu/WEB}
ETAT=${ELYUM_ETAT:-/var/www/test.elyum.eu/publication}
URL_TEST=${ELYUM_URL_TEST:-https://test.elyum.eu/}
URL_PROD=${ELYUM_URL_PROD:-https://elyum.eu/}
PUBLIE=${ELYUM_PUBLIE:-/var/lib/elyum-publication/production.info}   # écrit par le script root, lu ici
LOG=${ELYUM_LOG:-$DEPOT/.git/auto-push.log}         # même journal que la synchronisation : lisible par l'outil MCP etat_depot

mkdir -p "$ETAT" || exit 1
exec 9>"$ETAT/.verification.lock"; flock -n 9 || exit 0   # le script root prend aussi ce verrou
cd "$DEPOT" || exit 1
note() { echo "== $(date '+%F %T') PROD : $*" >> "$LOG"; }

audit() {  # audit navigateur complet d'une adresse ; sortie détaillée dans le fichier $2
  node tools/audit.mjs "$1" --lang fr,en,de,it,es,nl,pt,ru,zh,ja > "$2" 2>&1 &&
  node tools/audit.mjs "$1" --lang fr,ja --largeur 390 --hauteur 844 >> "$2" 2>&1
}

# --- 3. Contrôle de la production après une publication (une fois par commit publié) ---
prod=$(sed -n 's/^commit=//p' "$PUBLIE" 2>/dev/null)
if [ -n "$prod" ] && [ "$prod" != "$(cat "$ETAT/production.auditee" 2>/dev/null)" ]; then
  if audit "$URL_PROD" "$ETAT/audit-production.txt"; then
    note "elyum.eu publié en ${prod%"${prod#???????}"} : audit OK"
  else
    note "ALERTE : elyum.eu (${prod%"${prod#???????}"}) échoue à l'audit, voir $ETAT/audit-production.txt ; retour arrière : elyum-revenir-production"
  fi
  echo "$prod" > "$ETAT/production.auditee"
fi

# --- 1. Seul un contenu relu part en production : test doit servir exactement main de GitHub ---
[ "$(git symbolic-ref --short -q HEAD)" = main ] || exit 0
[ -z "$(git status --porcelain)" ] || exit 0
head=$(git rev-parse HEAD)
if [ "$head" != "$(git rev-parse origin/main)" ]; then
  # modification directe sur le serveur, non relue : on ne propose rien
  [ -f "$ETAT/candidat.info" ] && { rm -f "$ETAT/candidat.info"; note "test diffère de main sur GitHub : publication suspendue"; }
  exit 0
fi
[ "$head" = "$(cat "$ETAT/test.verifie" 2>/dev/null)" ] && exit 0   # déjà vérifié (réussi ou non)

# Nouveau contenu sur test : l'ancien candidat ne vaut plus, le délai repart de zéro
rm -f "$ETAT/candidat.info"
court=$(git rev-parse --short HEAD)
if tools/validate.sh > "$ETAT/verification-test.txt" 2>&1 && audit "$URL_TEST" "$ETAT/audit-test.txt"; then
  # écrit puis renomme : le script root ne lit jamais un fichier à moitié écrit
  printf 'commit=%s\nverifie=%s\n' "$head" "$(date +%s)" > "$ETAT/candidat.tmp" && mv "$ETAT/candidat.tmp" "$ETAT/candidat.info"
  note "test.elyum.eu en $court : validation et audit OK, candidat à la publication sur elyum.eu"
else
  note "test.elyum.eu en $court : ÉCHEC des contrôles, pas de publication (voir $ETAT/verification-test.txt et audit-test.txt)"
fi
echo "$head" > "$ETAT/test.verifie"
exit 0
