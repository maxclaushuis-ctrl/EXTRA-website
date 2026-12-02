#!/usr/bin/env bash
# Overstap stap 1: zet de code van de nieuwe flow op de officiële site (EXTRA-website), met ALLE schakelaars uit.
#
#   git fetch -q origin overstap-productie && bash <(git show origin/overstap-productie:scripts/overstap-live.sh)
#
# 1. Alleen in productie (niet in EXTRA-test), met een schone werkmap (replit.nix en de eigen boekhouding mogen).
# 2. Legt de huidige stand vast (voor-overstap.txt en de lokale branch voor-overstap).
# 3. Neemt de samengevoegde commit over (de productiestand plus de testtak overstap-1).
# 4. Controleert dat shared/schema.ts, server/ensureSchema.ts en migrations/ precies gelijk blijven.
# 5. Test: typecheck (het aantal fouten mag niet stijgen), de huistests van Job, Kandidaten, Sollicitanten,
#    intake, onboarding, mail en pitchdecks, en npm run build.
#    Faalt er iets, dan zet het script alles zelf terug en staat er niets klaar.
# Terugzetten na publicatie: de vorige publicatie in Replit, of git reset --keep voor-overstap.
set -u
[ "${TESTOMGEVING:-}" = "1" ] && { echo "Dit is EXTRA-test. Dit script is voor de officiële site. Er is niets veranderd."; exit 1; }
cd "$(git rev-parse --show-toplevel)" || exit 1
TAK=overstap-productie
DOEL=$(git rev-parse -q --verify "origin/$TAK~1") || { echo "Stop: tak $TAK niet gevonden. Er is niets veranderd."; exit 1; }
case "$(git log -1 --format=%s "$DOEL")" in
  Overstap:*) ;;
  *) echo "Stop: de commit op $TAK is niet de verwachte samenvoeging. Er is niets veranderd."; exit 1;;
esac
echo "Actieve branch: $(git symbolic-ref --short -q HEAD || echo '(geen)')"
echo "Nu: $(git log --oneline -1 HEAD)"
echo "Over te nemen: $(git log --oneline -1 "$DOEL")"
if git merge-base --is-ancestor "$DOEL" HEAD; then
  echo "De overstapcode staat er al. Er is niets veranderd."; exit 0
fi
ANDERS=$(git status --porcelain --untracked-files=no | grep -v -E ' (replit\.nix|voor-[a-z-]+\.txt|getest-[a-z-]+\.txt)$' || true)
[ -z "$ANDERS" ] || { echo "Stop: er zijn lokale wijzigingen:"; echo "$ANDERS"; echo "Er is niets veranderd."; exit 1; }

VOOR=$(git rev-parse HEAD)
LOG=$(mktemp -d /tmp/overstap-XXXXXX)
tsc_fouten() { npx tsc --noEmit --pretty false --tsBuildInfoFile "$LOG/tsbuildinfo-$1" 2>&1 | grep "error TS" | sed -E 's/\([0-9]+,[0-9]+\)//' | sort > "$LOG/tsc-$1.txt"; wc -l < "$LOG/tsc-$1.txt" | tr -d ' '; }
echo "Typecheck vooraf tellen (duurt even)..."
TSC_VOOR=$(tsc_fouten voor)
echo "  typecheck vooraf: $TSC_VOOR fouten"
echo "$VOOR" > voor-overstap.txt
git branch -f voor-overstap "$VOOR"
echo "Vastgelegd voor terugzetten: $VOOR (branch voor-overstap)"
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
TESTS="job kandidaat aanmeldfase afspraken aanmeldlabels kandidaatmatch sollicitant intake intaketaal foto onboardingdoorzetten opschoning planbordcv twv testdata pitchdecks mail mailopmaak aanvraagmails crmmail sales vacatureinvoer startscherm streepjes serverhtml cachekop"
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
echo "Klaar. Nu:"
echo "1. Database, Production: Back up production database."
echo "2. Publiceer in Replit. Het migratiescherm hoort leeg te zijn. Staat er DROP, delete of een kolom van"
echo "   kandidaten, sollicitaties of medewerkers in: niet goedkeuren."
echo "3. Draai daarna de vingerafdruk weer in Database, Production. Verwacht: 321, 815, 218, 0, 0 met dezelfde codes."
echo "Alle schakelaars blijven uit. Er verandert niets aan de werkwijze tot je er een aanzet."
