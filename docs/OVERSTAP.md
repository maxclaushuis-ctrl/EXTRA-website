# Overstap naar de nieuwe flow (1 januari 2027)

Akkoord Max, 30 november 2026, op de mock-up "Overstap naar de nieuwe flow, zonder iets kwijt te raken".
Gebouwd voor de testomgeving. Productie volgt pas na een apart akkoord.

## Wat er is

| Onderdeel | Wat | Waar |
| --- | --- | --- |
| Onboarding-overzicht | Drie tabs: Actie nodig, Klaar, Eerder aangenomen. Per persoon één regel met wat er nog moet en één knop | `sollicitanten/index.tsx`, `onboarding()` in `sollicitantRoutes.ts` |
| Medewerker aanmaken | Venster met taal (verplicht), opdrachtgever, contract en startdatum; template op taal, opdrachtgever en functie | `sollicitanten/KaartV2.tsx`, `intakeV2Routes.ts` |
| Opnieuw proberen | `POST /api/sollicitanten/medewerker/:id/planbord` en `/mail` | `intakeV2Routes.ts` |
| Volledige zending | Cv-nummer, ervaringscode, tags, referentie, contractgegevens; nationaliteit weg als hij onbekend is | `shared/onboardingDoorzetten.ts` |
| Cv voor Planboard | Het bestaande adres herkent ook het nieuwe nummer | `server/routes.ts` |
| Oude scores | Softskills onder Communicatieve vaardigheden, plus bediening, bar en diner. Alleen lezen | `OudeScoresKaart` in `KaartV2.tsx` |

Regels en tests: `shared/onboardingDoorzetten.ts`, `npm run onboardingdoorzetten:test`.

## Wat Planboard krijgt

Planboard is niet aangepast. Uit het onderzoek in Planboard (30 november 2026) bleek wat het echt gebruikt;
de nieuwe knop stuurt dat mee:

- `applicationId`: het kandidaatnummer plus 1.000.000.000 (`cvNummer`). Planboard haalt daarmee het cv op via
  `GET /api/planbord/applicants/<nummer>/cv`. Alleen meegestuurd als er een ophaalbaar cv is. Het adres geeft
  het cv alleen voor wie is aangenomen en als medewerker is aangemaakt.
- `intake.ervaringsduur.code`: telt mee in de EXTRA-score. Onbekende tekst wordt `onbekend`, nooit gegokt.
- `tags.talen` als code (NL, EN, DE, FR, ES) en `tags.vaardigheden`: wat iemand zelfstandig kan.
- `referentie.naam`: de uitkomst en de naam van de referent, zonder telefoonnummer en zonder verslag.
- `opdrachtgever`, `contractType`, `startDate`, `language`: uit het venster.
- `nationality`: alleen als hij bekend is. Null zou in Planboard de nationaliteit van de werkvergunningcontrole wissen.
- `profiel` (schakelaar `PLANBORD_PROFIEL`): de beoordeling van 1 tot 100. Geen sterren en geen scores (besluit Max).

Opnieuw doorzetten stuurt altijd dezelfde volledige zending: een tweede zending vervangt in Planboard de eerste.

## Wie waar staat

- **Actie nodig en Klaar**: wie via de nieuwe flow is geaccepteerd (het dossier legt vast via welke stap).
- **Eerder aangenomen**: iedereen met de status aangenomen van buiten de nieuwe flow. Geen knoppen: de server
  weigert daar een nieuwe mail of zending. Zonder gekoppelde medewerker staat er "Nakijken".
- Er wordt niets gekopieerd, verplaatst of overschreven. De oude weergaven blijven bestaan.

## Nog niet gebouwd

- Het Kandidaten-scherm: wie van vóór de overstap is, apart tonen van de nieuwe aanmeldingen.
- De weergave van de beoordeling in Planboard (voorstel ligt daar, eigen akkoord).

## Terugdraaien

De schakelaars `SOLLICITANTEN_V2` en `INTAKE_V2` weghalen en opnieuw publiceren: het dashboard is weer zoals het was.
Er is geen databasewijziging. Medewerkers en dossiers die in de nieuwe flow zijn gemaakt, blijven bewaard.
