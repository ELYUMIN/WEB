#!/usr/bin/env bash
# Suite de validation du site ELYUM : à lancer avant toute pull request.
# C'est exactement ce que lance la CI GitHub (.github/workflows/validate.yml).
# Aucun réseau, aucun navigateur : l'audit dans Chromium (tools/audit.mjs) est une étape à part.
# Usage : tools/validate.sh            Code de sortie non nul au premier échec.
set -uo pipefail
cd "$(dirname "$0")/.."
fail=0
step() { printf '\n== %s\n' "$1"; }
run() { if "$@"; then :; else fail=1; echo "   -> ÉCHEC"; fi; }

step "Traductions (site et livre blanc, 10 langues)"
run node tools/check-i18n.mjs

step "Liens et fichiers référencés"
run node tools/check-links.mjs

step "Syntaxe JavaScript (scripts de www/index.html et www/assets/*.js)"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
node -e '
const fs = require("fs"); const html = fs.readFileSync("www/index.html", "utf8"); let n = 0;
for (const m of html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)) fs.writeFileSync(process.argv[1] + "/inline-" + (n++) + ".js", m[1]);
for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
console.log("   " + n + " script(s) intégré(s), JSON-LD valide");' "$tmp" || fail=1
for f in "$tmp"/*.js www/assets/*.js; do [ -e "$f" ] && { node --check "$f" || { echo "   -> ÉCHEC : $f"; fail=1; }; }; done

step "Syntaxe PHP (formulaire de contact)"
for f in www/*.php; do run php -l "$f"; done

step "JSON du livre blanc"
for f in livre-blanc-source/i18n/*.json actualites-source/*.json; do node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$f" || { echo "   -> JSON invalide : $f"; fail=1; }; done
echo "   $(ls livre-blanc-source/i18n/*.json actualites-source/*.json | wc -l) fichier(s) lu(s)"

step "Garde-fous (secrets, fichiers interdits dans www/)"
bad=$(git ls-files | grep -E '(^|/)(contact-smtp\.ini|\.env|.*\.pem|.*\.key|id_rsa.*)$' || true)
[ -n "$bad" ] && { echo "   -> fichier sensible suivi par Git : $bad"; fail=1; }
leak=$(git grep -n -I -E '(pass(word)?\s*=\s*"[^"]{6,}"|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|BEGIN (RSA |OPENSSH )?PRIVATE KEY)' -- . ':!tools/validate.sh' ':!README.md' ':!docs/*' || true)
[ -n "$leak" ] && { echo "   -> secret probable :"; echo "$leak"; fail=1; }
extra=$(git ls-files www | grep -E '\.(md|py|sh|mjs|ini|log|sql)$' || true)
[ -n "$extra" ] && { echo "   -> fichier de travail dans www/ (serait public) : $extra"; fail=1; }
[ $fail -eq 0 ] && echo "   rien à signaler"

echo
if [ $fail -eq 0 ]; then echo "VALIDATION OK"; else echo "VALIDATION EN ÉCHEC"; fi
exit $fail
