#!/usr/bin/env bash
# SEO december: zet de site-aanpassingen uit het SEO-rapport op de officiële site (EXTRA-website).
#
#   git fetch -q origin seo-december && bash <(git show origin/seo-december:scripts/seo-live.sh)
#
# 1. Alleen in productie (niet in EXTRA-test), met een schone werkmap (replit.nix en de eigen boekhouding mogen).
# 2. Legt de huidige stand vast (voor-seo.txt en de lokale branch voor-seo).
# 3. Neemt de commit "SEO december" over: teksten, fragmenten, footer, NEN-pagina, /logistiek, reviewgetal.
# 4. Controleert dat shared/schema.ts, server/ensureSchema.ts en migrations/ precies gelijk blijven.
# 5. Test: typecheck (het aantal fouten mag niet stijgen), de huistests van de site en npm run build.
# 6. Toont wat scripts/seo-december-db.ts in de productiedatabase zou aanpassen (alleen kijken).
#    Faalt er iets, dan zet het script alles zelf terug en staat er niets klaar.
# Terugzetten na publicatie: de vorige publicatie in Replit, of git reset --keep voor-seo.
set -u
[ "${TESTOMGEVING:-}" = "1" ] && { echo "Dit is EXTRA-test. Dit script is voor de officiële site. Er is niets veranderd."; exit 1; }
cd "$(git rev-parse --show-toplevel)" || exit 1
TAK=seo-december
DOEL=$(git rev-parse -q --verify "origin/$TAK~1") || { echo "Stop: tak $TAK niet gevonden. Er is niets veranderd."; exit 1; }
case "$(git log -1 --format=%s "$DOEL")" in
  "SEO december:"*) ;;
  *) echo "Stop: de commit op $TAK is niet de verwachte samenvoeging. Er is niets veranderd."; exit 1;;
esac
echo "Actieve branch: $(git symbolic-ref --short -q HEAD || echo '(geen)')"
echo "Nu: $(git log --oneline -1 HEAD)"
echo "Over te nemen: $(git log --oneline -1 "$DOEL")"
if git merge-base --is-ancestor "$DOEL" HEAD; then
  echo "De SEO-aanpassingen staan er al. Er is niets veranderd."; exit 0
fi
ANDERS=$(git status --porcelain --untracked-files=no | grep -v -E ' (replit\.nix|voor-[a-z-]+\.txt|getest-[a-z-]+\.txt)$' || true)
[ -z "$ANDERS" ] || { echo "Stop: er zijn lokale wijzigingen:"; echo "$ANDERS"; echo "Er is niets veranderd."; exit 1; }

VOOR=$(git rev-parse HEAD)
LOG=$(mktemp -d /tmp/seo-XXXXXX)
tsc_fouten() { npx tsc --noEmit --pretty false --tsBuildInfoFile "$LOG/tsbuildinfo-$1" 2>&1 | grep "error TS" | sed -E 's/\([0-9]+,[0-9]+\)//' | sort > "$LOG/tsc-$1.txt"; wc -l < "$LOG/tsc-$1.txt" | tr -d ' '; }
echo "Typecheck vooraf tellen (duurt even)..."
TSC_VOOR=$(tsc_fouten voor)
echo "  typecheck vooraf: $TSC_VOOR fouten"
echo "$VOOR" > voor-seo.txt
git branch -f voor-seo "$VOOR"
echo "Vastgelegd voor terugzetten: $VOOR (branch voor-seo)"
NAAM=$(git config user.name || echo EXTRA); MAIL=$(git config user.email || echo noreply@doehetextra.nl)
terug() { git merge --abort 2>/dev/null; git reset -q --keep "$VOOR"; echo "Teruggezet naar $VOOR. Niet publiceren."; exit 1; }
if git merge-base --is-ancestor "$VOOR" "$DOEL"; then
  git merge -q --ff-only "$DOEL" || { echo "Stop: overnemen lukt niet."; terug; }
else
  echo "Productie is sinds de samenvoeging veranderd; er wordt samengevoegd."
  git -c user.name="$NAAM" -c user.email="$MAIL" merge -q --no-ff --no-edit "$DOEL" || { echo "Stop: conflict bij samenvoegen."; terug; }
fi
echo "Overgenomen: $(git log --oneline -1 HEAD)"
git diff --quiet "$VOOR" HEAD -- shared/schema.ts server/ensureSchema.ts migrations || { echo "Stop: de databasestructuur zou veranderen. Dat hoort niet."; terug; }
echo "  databasestructuur: ongewijzigd"
TESTS="reviews googlereviews uurloon jsonld levendelinks fragment prerender serverhtml llms streepjes vacatureweergave vacatureinvoer sitemapdatum"
for t in $TESTS; do
  npm run -s "$t:test" > "$LOG/test-$t.txt" 2>&1 || { tail -20 "$LOG/test-$t.txt"; echo "Stop: $t:test faalt."; terug; }
done
echo "  huistests: geslaagd ($(echo $TESTS | wc -w) reeksen)"
echo "Typecheck na het overnemen..."
TSC_NA=$(tsc_fouten na)
echo "  typecheck: $TSC_NA fouten (ervoor $TSC_VOOR)"
[ "$TSC_NA" -le "$TSC_VOOR" ] || { echo "Stop: de typecheck heeft meer fouten dan ervoor. Nieuw:"; comm -13 "$LOG/tsc-voor.txt" "$LOG/tsc-na.txt" | head -40; terug; }
echo "Build..."
npm run -s build > "$LOG/build.txt" 2>&1 || { tail -30 "$LOG/build.txt"; echo "Stop: de build faalt."; terug; }
echo "  build: geslaagd"
rm -rf "$LOG"
echo
echo "Wat er straks in de productiedatabase verandert (voorvertoning, er wordt niets geschreven):"
npx tsx scripts/seo-december-db.ts 2>&1 | sed 's/^/  /'
echo
echo "Klaar. Nu:"
echo "1. Database, Production: Back up production database."
echo "2. Publiceer in Replit. Het migratiescherm hoort leeg te zijn. Staat er DROP of delete in: niet goedkeuren."
echo "3. Daarna in deze Shell: npx tsx scripts/seo-december-db.ts --ja"
echo "   (de blog en de Marriott-vacature in de database, met back-up per rij)."
