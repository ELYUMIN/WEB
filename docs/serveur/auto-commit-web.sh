#!/bin/sh
# Copie de référence du script de synchronisation installé sur le serveur le 09/12/2026 (il n'est PAS exécuté depuis le dépôt).
#   cp ~/auto-commit-web.sh ~/auto-commit-web.sh.avant-pull           # sauvegarde de la version actuelle
#   cp docs/serveur/auto-commit-web.sh ~/auto-commit-web.sh && chmod +x ~/auto-commit-web.sh
# Lancé toutes les 10 min par cron (crontab : */10 * * * * /home/adm2/auto-commit-web.sh). Voir docs/AMELIORATION-CONTINUE.md §6.
#  1. enregistre et envoie les modifications faites directement sur le serveur (comme avant) ;
#  2. NOUVEAU : récupère main depuis GitHub (PR fusionnées), qui passe alors en ligne ;
#  3. en cas de conflit, annule et laisse tout en l'état (ligne CONFLIT dans le journal) ;
#  4. ne fait rien si le dossier publié n'est pas sur main.
cd /var/www/test.elyum.eu/WEB || exit 1
date "+%F %T" > .git/auto-commit.last   # trace du dernier passage
LOG=.git/auto-push.log
exec 9>.git/auto-commit.lock; flock -n 9 || exit 0   # évite deux passages en même temps

branch=$(git symbolic-ref --short -q HEAD)
if [ "$branch" != "main" ]; then
  # le dossier publié doit rester sur main : on ne touche à rien et on le signale (une fois par heure)
  [ "$(date +%M)" -lt 10 ] && echo "== $(date '+%F %T') ATTENTION : le dossier publié est sur la branche « $branch », synchronisation suspendue" >> "$LOG"
  exit 0
fi

git fetch -q origin main 2>>"$LOG"
local_changes=$(git status --porcelain)
behind=$(git rev-list --count HEAD..origin/main 2>/dev/null || echo 0)
ahead=$(git rev-list --count origin/main..HEAD 2>/dev/null || echo 0)
[ -z "$local_changes" ] && [ "$behind" = 0 ] && [ "$ahead" = 0 ] && exit 0

{
  echo "== $(date '+%F %T') (auto)"
  if [ -n "$local_changes" ]; then
    git add -A
    git -c user.name="Barbreau Melvin" -c user.email="adm2@elyum.eu" -c core.hooksPath=/dev/null \
      commit -q -m "Mise à jour automatique du $(date '+%d/%m/%Y %H:%M')"
  fi
  if [ "$(git rev-list --count HEAD..origin/main)" != 0 ]; then
    if git -c user.name="Barbreau Melvin" -c user.email="adm2@elyum.eu" -c core.hooksPath=/dev/null \
         pull -q --rebase origin main 2>&1; then
      echo "récupéré depuis GitHub : $(git log -1 --format='%h %s' origin/main)"
    else
      git rebase --abort 2>/dev/null
      echo "CONFLIT : main de GitHub n'a pas pu être intégré ; site inchangé, résolution manuelle nécessaire"
    fi
  fi
  [ "$(git rev-list --count origin/main..HEAD)" != 0 ] && git push -q origin main 2>&1
} >> "$LOG" 2>&1
exit 0
