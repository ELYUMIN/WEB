#!/bin/sh
# Copie de référence : publication automatique sur elyum.eu (compte root, PAS exécutée depuis le dépôt).
#   install -o root -g root -m 755 docs/serveur/publier-production.sh /usr/local/sbin/elyum-publier-production
#   /etc/cron.d/elyum-publication :  */10 * * * * root /usr/local/sbin/elyum-publier-production
# Mise en place complète (clé de lecture GitHub, premier essai) : docs/AMELIORATION-CONTINUE.md §8.
#
# Publie www/ de main sur /var/www/elyum.eu/www quand toutes ces conditions sont réunies :
#  - verifier-test.sh (compte adm2) a validé et audité test.elyum.eu pour ce commit ;
#  - le délai est écoulé depuis cette vérification (2 h : le temps de regarder test et de bloquer) ;
#  - ce commit est exactement main sur GitHub (branche protégée : PR relue et fusionnée par un humain) ;
#  - aucun blocage : fichiers BLOQUER absents (dans /var/www/test.elyum.eu/publication et /var/lib/elyum-publication).
# Sécurité : le contenu publié vient du clone de ce script (récupéré depuis GitHub avec une clé en lecture seule),
# jamais d'un dossier modifiable par adm2 ; seuls le numéro de commit et l'heure sont lus côté adm2.
set -u
umask 022
ETAT=/var/www/test.elyum.eu/publication          # côté adm2, LU seulement : candidat.info, BLOQUER
RACINE=/var/lib/elyum-publication                # côté root : production.info, BLOQUER, clone GitHub (jamais d'écriture chez adm2)
PROD=/var/www/elyum.eu/www
SAUV=/var/www/elyum.eu/sauvegardes               # une sauvegarde par publication, les 10 dernières sont gardées
CLONE=$RACINE/WEB.git                                    # clone nu de GitHub, propre à root
CLE=/root/.ssh/elyum_web_lecture                 # clé de déploiement GitHub en LECTURE SEULE
DEPOT_GITHUB=git@github.com:ELYUMIN/WEB.git
URL_PROD=https://elyum.eu/
DELAI=7200                                       # secondes entre la vérification de test et la publication
LOG=/var/log/elyum-publication.log

log() { echo "$(date '+%F %T') $*" >> "$LOG"; }
exec 8>/run/elyum-publication.lock; flock -n 8 || exit 0
mkdir -p "$RACINE"
[ -e "$ETAT/BLOQUER" ] || [ -e "$RACINE/BLOQUER" ] && exit 0
[ -f "$ETAT/candidat.info" ] || exit 0
exec 9<"$ETAT/.verification.lock" && flock -n 9 || exit 0   # pas pendant une vérification

# Lecture stricte du candidat (fichier écrit par adm2 : on n'accepte qu'un numéro de commit et une date)
commit=$(sed -n 's/^commit=\([0-9a-f]\{40\}\)$/\1/p' "$ETAT/candidat.info")
verifie=$(sed -n 's/^verifie=\([0-9]\{1,12\}\)$/\1/p' "$ETAT/candidat.info")
[ -n "$commit" ] && [ -n "$verifie" ] || { log "candidat.info illisible, ignoré"; exit 1; }
[ "$commit" = "$(sed -n 's/^commit=//p' "$RACINE/production.info" 2>/dev/null)" ] && exit 0   # déjà en ligne
[ $(( $(date +%s) - verifie )) -ge "$DELAI" ] || exit 0

# Le commit doit être exactement main sur GitHub, récupéré ici même
export GIT_SSH_COMMAND="ssh -i $CLE -o IdentitiesOnly=yes -o BatchMode=yes"
[ -d "$CLONE" ] || git clone -q --bare "$DEPOT_GITHUB" "$CLONE" || { log "ÉCHEC : clone GitHub impossible"; exit 1; }
git --git-dir="$CLONE" fetch -q origin +refs/heads/main:refs/heads/main || { log "ÉCHEC : récupération GitHub impossible"; exit 1; }
[ "$commit" = "$(git --git-dir="$CLONE" rev-parse refs/heads/main)" ] || exit 0   # main a bougé : test sera revérifié
court=$(git --git-dir="$CLONE" rev-parse --short "$commit")

# Extraction de www/ du commit, sauvegarde, puis copie (les fichiers changent d'un coup à la fin : --delay-updates)
tmp=$(mktemp -d) || exit 1
trap 'rm -rf "$tmp"' EXIT
git --git-dir="$CLONE" archive "$commit" www | tar -x -C "$tmp" && [ -f "$tmp/www/index.html" ] ||
  { log "ÉCHEC : extraction de www/ en $court"; exit 1; }
copie="$SAUV/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$SAUV" && cp -a "$PROD" "$copie" || { log "ÉCHEC : sauvegarde impossible, rien publié"; exit 1; }
rsync -rt --delete --delay-updates --chmod=D755,F644 "$tmp/www/" "$PROD/" || {
  rsync -a --delete "$copie/" "$PROD/"; log "ÉCHEC : copie interrompue en $court, sauvegarde remise"; exit 1; }

# Contrôle immédiat : la page répond et c'est bien la nouvelle ; sinon retour à la sauvegarde
sleep 2
if curl -fsS --max-time 20 "$URL_PROD" -o "$tmp/page.html" && cmp -s "$tmp/page.html" "$PROD/index.html"; then
  printf 'commit=%s\npublie=%s\nsauvegarde=%s\n' "$commit" "$(date +%s)" "$copie" > "$RACINE/production.info"
  log "publié : $court ($(git --git-dir="$CLONE" log -1 --format=%s "$commit")), sauvegarde $copie"
else
  rsync -a --delete "$copie/" "$PROD/"
  touch "$RACINE/BLOQUER"
  log "ÉCHEC : elyum.eu ne répond pas correctement après publication de $court ; sauvegarde remise, publication BLOQUÉE"
  exit 1
fi
ls -1d "$SAUV"/*/ 2>/dev/null | head -n -10 | xargs -r rm -rf   # garde les 10 dernières sauvegardes
exit 0
