#!/usr/bin/env bash
# Zet alleen het pitchdeck van Albert Heijn Vos op de officiële site (EXTRA-website), niets anders.
#
#   git fetch -q origin deck-ah-vos && bash <(git show origin/deck-ah-vos:scripts/deck-ah-vos-live.sh)
#
# 1. Alleen in productie (niet in EXTRA-test), met een schone werkmap (replit.nix mag gewijzigd zijn).
# 2. Legt de huidige stand vast (voor-ah-vos.txt en de lokale branch voor-ah-vos).
# 3. Neemt precies één commit over (cherry-pick): de map client/public/pitchdeck/ah-vos en één regel in
#    shared/pitchdecks.ts, plus één test. Geen database, geen andere code.
# 4. Test: npm run pitchdecks:test, de typecheck (het aantal fouten mag niet stijgen) en npm run build.
#    Faalt er iets, dan zet het script alles zelf terug en staat er niets klaar.
# Terugzetten na publicatie: git reset --keep voor-ah-vos, of de vorige publicatie in Replit.
set -u
[ "${TESTOMGEVING:-}" = "1" ] && { echo "Dit is EXTRA-test. Dit script is voor de officiële site. Er is niets veranderd."; exit 1; }
cd "$(git rev-parse --show-toplevel)" || exit 1
TAK=deck-ah-vos
DECK=$(git rev-parse -q --verify "origin/$TAK~1") || { echo "Stop: tak $TAK niet gevonden. Er is niets veranderd."; exit 1; }
VERWACHT="client/public/pitchdeck/ah-vos/ah-vos.css
client/public/pitchdeck/ah-vos/extraatje.webp
client/public/pitchdeck/ah-vos/index.html
client/public/pitchdeck/ah-vos/mascotte.webp
client/public/pitchdeck/ah-vos/max.webp
client/public/pitchdeck/ah-vos/pitch.css
client/public/pitchdeck/ah-vos/selectie.css
client/public/pitchdeck/ah-vos/stijl3.css
shared/pitchdecks.test.ts
shared/pitchdecks.ts"
[ "$(git diff --name-only "$DECK~1" "$DECK")" = "$VERWACHT" ] || { echo "Stop: de commit raakt andere bestanden dan verwacht. Er is niets veranderd."; exit 1; }
echo "Actieve branch: $(git symbolic-ref --short -q HEAD || echo '(geen)')"
echo "Nu: $(git log --oneline -1 HEAD)"
ANDERS=$(git status --porcelain --untracked-files=no | grep -v -E ' replit\.nix$' || true)
[ -z "$ANDERS" ] || { echo "Stop: er zijn lokale wijzigingen:"; echo "$ANDERS"; echo "Er is niets veranderd."; exit 1; }
[ -f shared/pitchdecks.ts ] || { echo "Stop: shared/pitchdecks.ts ontbreekt hier. Er is niets veranderd."; exit 1; }
if git ls-files --error-unmatch client/public/pitchdeck/ah-vos/index.html >/dev/null 2>&1; then
  echo "Het deck staat er al. Er is niets veranderd. Publiceer gewoon in Replit."; exit 0
fi
[ -e client/public/pitchdeck/ah-vos ] && { echo "Stop: de map client/public/pitchdeck/ah-vos bestaat al (niet in git). Er is niets veranderd."; exit 1; }

VOOR=$(git rev-parse HEAD)
LOG=$(mktemp -d /tmp/ahvos-XXXXXX)
tsc_fouten() { npx tsc --noEmit --pretty false --tsBuildInfoFile "$LOG/tsbuildinfo-$1" 2>&1 | grep -c "error TS"; }
echo "Typecheck vooraf tellen..."
TSC_VOOR=$(tsc_fouten voor)
echo "$VOOR" > voor-ah-vos.txt
git branch -f voor-ah-vos "$VOOR"
echo "Vastgelegd voor terugzetten: $VOOR (branch voor-ah-vos)"
NAAM=$(git config user.name || echo EXTRA); MAIL=$(git config user.email || echo noreply@doehetextra.nl)
terug() { git cherry-pick --abort 2>/dev/null; git reset -q --keep "$VOOR"; echo "Teruggezet naar $VOOR. Niet publiceren."; exit 1; }
git -c user.name="$NAAM" -c user.email="$MAIL" cherry-pick "$DECK" >/dev/null || { echo "Stop: de commit past hier niet."; terug; }
echo "Overgenomen: $(git log --oneline -1 HEAD)"
npm run -s pitchdecks:test > "$LOG/test.txt" 2>&1 || { tail -20 "$LOG/test.txt"; echo "Stop: pitchdecks:test faalt."; terug; }
echo "  pitchdecks:test: $(tail -1 "$LOG/test.txt")"
TSC_NA=$(tsc_fouten na)
echo "  typecheck: $TSC_NA fouten (ervoor $TSC_VOOR)"
[ "$TSC_NA" -le "$TSC_VOOR" ] || { echo "Stop: de typecheck heeft meer fouten dan ervoor."; terug; }
npm run -s build > "$LOG/build.txt" 2>&1 || { tail -30 "$LOG/build.txt"; echo "Stop: de build faalt."; terug; }
echo "  build: geslaagd"
rm -rf "$LOG"
echo
echo "Klaar. Publiceer nu in Replit. Daarna staat het deck op https://www.doehetextra.nl/pitchdeck/ah-vos"
echo "Let op: keur geen publicatie goed waarin DROP of delete staat. Deze wijziging raakt de database niet."
