# Pagina-register

Wie bezit welk zoekwoordcluster, welke intentie bedient een pagina, en wat moet
de bezoeker er doen. Dit legt vast wat de code **niet** weet.

Alles wat wél afleidbaar is — URL, title, description, canonical, taal,
indexatiestatus, hreflang-partner, H1, interne links, laatste wijziging — staat
in `shared/routeMeta.ts`, in de prerender-fragmenten en in git. Dat hoort hier
niet nog eens te staan, want twee bronnen lopen altijd uit elkaar.

## De regel

**Eén zoekintentie heeft één eigenaar.** Claimt een nieuwe pagina een cluster
dat hieronder al eigendom is, dan is het geen nieuwe pagina maar een wijziging
aan de bestaande — tenzij aantoonbaar een andere intentie wordt bediend.
Schrijf die afweging op in de kolom Opmerkingen.

## Onderhoud

- Bijwerken in dezelfde commit als de wijziging.
- `npm run register:check` faalt als een indexeerbare route hier ontbreekt.
- Intentie: **T** transactioneel · **C** commercieel (vergelijkt) ·
  **I** informatief · **N** navigerend · **L** lokaal.
- Doelgroep: **WG** werkgever/opdrachtgever · **WZ** werkzoekende ·
  **B** beide.

Laatst volledig nagelopen: 25 augustus 2026.

---

## Kern en merk

| URL | Intentie | Keywordcluster (eigenaar) | Doel | CTA | Opmerkingen |
|---|---|---|---|---|---|
| `/` | T+N | uitzendbureau amsterdam (horeca, events, logistiek); horeca uitzendbureau amsterdam | WG | Personeel aanvragen | **Bezit dit cluster.** Oktober 2026: title verbreed naar "Uitzendbureau Amsterdam: horeca, events en logistiek" op verzoek van Max (EXTRA is meer dan horeca). 23-11-2026: op akkoord van Max omgedraaid naar "Horeca uitzendbureau Amsterdam, events en logistiek", omdat de positie op "horeca uitzendbureau amsterdam" na de verbreding zakte; events en logistiek staan er nog in. Meetpunt: positie op "horeca uitzendbureau amsterdam" en "uitzendbureau amsterdam" in Search Console, terugkijken na zes weken. Deeltitel (og:title) is "EXTRA | Het uitzendbureau dat werkt". De botsing met `/horeca-uitzendbureau-amsterdam` is opgelost door die pagina op de vergelijkende intentie te richten; prioriteit daar naar 0.9. Bedient nog wel twee doelgroepen even zwaar; de conversieaudit adviseert werkgever primair. |
| `/horeca-uitzendbureau-amsterdam` | C | horeca uitzendbureau amsterdam kiezen (vergelijkend) | WG | Personeel aanvragen | Gericht op de vergelijkende zoekvraag: H1 "Zo kies je een horeca uitzendbureau in Amsterdam" plus vijf toetsvragen. Mag niet terug naar de generieke term, want dan botst hij weer met `/`. De blog `/blog/betrouwbaar-horeca-uitzendbureau-kiezen` richt zich sinds 23-11-2026 op de Wtta (meta title en focus) en linkt hierheen voor het kiezen zelf. Meetpunt: positie op "beste uitzendbureau (amsterdam)" in Search Console, terugkijken na acht weken. |
| `/horeca-uitzendbureau-amsterdam-werkwijze` | I | werkwijze uitzendbureau horeca | B | Personeel aanvragen | **Overlapt met `/onze-werkwijze`** — zelfde stappenplan. Eén moet 301'en. |
| `/onze-werkwijze` | I | hoe werkt het / werkwijze | B | Personeel aanvragen | Zie hierboven. Deze URL is korter en generieker; voorkeur om deze te houden. |
| `/over-extra` | N | over extra uitzendbureau | B | Contact | Merkpagina. E-E-A-T-drager. 02-12-2026: volledige namen van het team, geschiedenis (2017 KC-service, 2021 EXTRA, 2023 EXTRA B.V.) en links naar LinkedIn en het Google-profiel. |
| `/ons-team` | N | team extra | B | Contact | Ondersteunt E-E-A-T. Wordt nu nergens vanaf commerciële pagina's gelinkt. |
| `/contact` | N | contact extra | B | Bellen / formulier | Formulier werkte tot 24-08 niet; gerepareerd in de branch `contactfix`. 23-11-2026: "horeca uitzendbureau Amsterdam" uit de title gehaald, want de pagina kreeg 1.472 vertoningen op plek 20 en concurreerde zo met `/`. |
| `/klantcases-horeca` | C | klantcases horeca / referenties | WG | Personeel aanvragen | Bevat quotes, geen echte cases met resultaat. Grootste bewijskans van de site. |
| `/nen-4400-1-certificering` | I | nen 4400-1 uitzendbureau | WG | Personeel aanvragen | Sterkste juridische argument tegenover zzp-platforms. Verdient een link vanaf elke sectorpagina. 02-12-2026: blok "Zo controleer je onze registratie" (register SNA, verklaring 1-10-2026 als pdf, Wtta-aanmelding 2-11-2026, ABU-cao zonder lidmaatschap); de homepage linkt hiernaartoe. |
| `/extraatje` | I | extraatje beloningssysteem | B | Aanmelden | Publieke tegenhanger van het interne `/rewards`. Blogs linken hierheen, nooit naar `/rewards`. |
| `/blog` | N | blog / kennisbank | B | — | Overzicht. Individuele artikelen staan niet in dit register; die volgen de blogskill en `docs/BLOG-KALENDER.md`. |
| `/hotels` | N | uitzendbureau voor hotels (hub) | B | Kiezen: personeel of werk | Branchepagina (okt 2026). Verdeelt naar `/hotelpersoneel-inhuren` en `/horeca-vacatures-amsterdam`; claimt "hotelpersoneel inhuren" en "hotel vacatures" niet. |
| `/evenementen` | N | uitzendbureau voor events (hub) | B | Kiezen: personeel of werk | Branchepagina (okt 2026). Verdeelt naar `/eventpersoneel-inhuren` en `/events-werk`. `/events` blijft de interne brochure (noindex). |
| `/logistiek` | N | uitzendbureau voor logistiek (hub) | B | Kiezen: personeel of werk | Branchepagina (okt 2026). Verdeelt naar `/logistiek-personeel-inhuren` en `/logistiek-werk`. 02-12-2026: H1 "Logistiek uitzendbureau in Amsterdam", de Dailycool-vacatures in plaats van "Binnenkort", Budbee-cijfers in plaats van hotelreviews. |
| `/selectieproces` | I | hoe selecteert een uitzendbureau / selectieproces personeel | WG | Personeel aanvragen | Beoordeel zelf (okt 2026): campagnes, AI-recruiter Job, scorekaarten. Gelinkt vanaf de inhuurpagina's. |

## Werkgevers — sector

| URL | Intentie | Keywordcluster (eigenaar) | Doel | CTA | Opmerkingen |
|---|---|---|---|---|---|
| `/hotelpersoneel-inhuren` | T | hotelpersoneel inhuren | WG | Personeel aanvragen | Sterkste sectorpagina. Zwaartepunt housekeeping en front office. 23-11-2026: H1 begint met het zoekwoord ("hotelpersoneel inhuren"), de speelse regel staat eronder. Meetpunt: positie op "hotelpersoneel inhuren" (was plek 42 gemiddeld voor de pagina). |
| `/housekeeping-personeel-inhuren` | T | housekeeping personeel inhuren | WG | Personeel aanvragen | Functiepagina onder `/hotelpersoneel-inhuren` (okt 2026). Naast de blog `/blog/housekeeping-personeel-inhuren`, die vergelijkt (informatief) en hierheen linkt. Sinds 23-11-2026 richt die blog zich op "housekeeping uitbesteden" (meta title en focus), zodat hij niet meer op "housekeeping personeel inhuren" met deze pagina concurreert. |
| `/front-office-personeel-inhuren` | T | front office personeel inhuren | WG | Personeel aanvragen | Functiepagina (okt 2026). Werkzoekendenvariant is `/front-office-vacatures-amsterdam`. |
| `/fb-personeel-inhuren` | T | f&b personeel inhuren | WG | Personeel aanvragen | Functiepagina (okt 2026). Raakt aan `bediening inhuren`; deze pagina is hotel-F&B (restaurant, ontbijt, roomservice), `/bediening-inhuren` blijft de eigenaar van "bediening". |
| `/banqueting-personeel-inhuren` | T | banqueting personeel inhuren | WG | Personeel aanvragen | Functiepagina (okt 2026). |
| `/keukenpersoneel-inhuren` | T | keukenpersoneel / chefs inhuren | WG | Personeel aanvragen | Functiepagina (okt 2026). Werkzoekendenvariant is `/chef-vacatures-amsterdam`. |
| `/afwassers-inhuren` | T | afwassers en keukenhulp inhuren | WG | Personeel aanvragen | Functiepagina (okt 2026). Longtail. |
| `/eventpersoneel-inhuren` | T | eventpersoneel inhuren | WG | Personeel aanvragen | **Bezit dit cluster**, ook "evenementen personeel inhuren". `/evenementen-personeel-inhuren` is in oktober 2026 met een 301 hierin opgegaan (0 vertoningen in 12 maanden volgens Search Console). Sinds november 2026 ook de sectie "Personeel voor grote evenementen" (congressen, beurzen, gala's, festivals): bewust een sectie hier en geen eigen pagina, om het cluster bij één URL te houden. Engelse tegenhanger volgt met de Engelse ronde. 23-11-2026: H1 begint met het zoekwoord ("eventpersoneel inhuren"), de speelse regel staat eronder. Meetpunt: positie op "eventpersoneel inhuren" (was plek 52 gemiddeld voor de pagina). |
| `/logistiek-personeel-inhuren` | T | logistiek personeel inhuren | WG | Personeel aanvragen | Sectorpagina logistiek (okt 2026): orderpickers, heftruckchauffeurs, inpakkers. Tot de livegang van design 3.0 een noindex-stijlpilot. Werkzoekenden: `/logistiek-werk`. |
| `/cateringpersoneel-inhuren` | T | cateringpersoneel inhuren | WG | Personeel aanvragen | 23-11-2026: H1 begint met het zoekwoord ("cateringpersoneel inhuren"), de speelse regel staat eronder. Meetpunt: positie op "cateringpersoneel inhuren" (was plek 37 gemiddeld voor de pagina). |
| `/horecapersoneel-restaurants` | T | restaurantpersoneel inhuren | WG | Personeel aanvragen | Claimt ook "bediening inhuren" — overlapt met `/bediening-inhuren`. |
| `/horeca-personeel-gezocht` | T | horeca personeel gezocht | WG | Personeel aanvragen | 1094 regels, echte inhoud. Hreflang-partner van `/en/hospitality-staff-amsterdam`. |
| `/personeelsaanvraag` | T | personeel aanvragen (conversie) | WG | Bel mij terug | **De conversiepagina.** Geen SEO-doel; mag nooit een keyword van een landingspagina afsnoepen. |

## Werkgevers — overig en dubbel

| URL | Intentie | Keywordcluster (eigenaar) | Doel | CTA | Opmerkingen |
|---|---|---|---|---|---|
| `/horeca-personeel-amsterdam` | T+L | horeca personeel amsterdam | WG | Personeel aanvragen | **Voorgestelde eigenaar** van het cluster "horeca personeel". `/horeca-personeel` en `/flexibel-horeca-personeel` zouden hierheen moeten 301'en — pas na controle in Search Console. |
| `/horeca-personeel` | T | — (kandidaat voor samenvoeging) | WG | Personeel aanvragen | Scaffold van ~230 woorden, zelfde template als de twee hieronder. |
| `/flexibel-horeca-personeel` | T | — (kandidaat voor samenvoeging) | WG | Personeel aanvragen | Idem. |
| `/horeca-personeel-inhuren` | T | horeca personeel inhuren | WG | Personeel aanvragen | Ligt dicht tegen `/horeca-personeel-amsterdam` aan; scheiding is "inhuren" versus "personeel". Zwak onderscheid, in de gaten houden. |
| `/bediening-inhuren` | T | bediening inhuren | WG | Personeel aanvragen | Cluster wordt ook geclaimd door `/horecapersoneel-restaurants` en `/eventpersoneel-inhuren`. |
| `/tijdelijk-horeca-personeel` | T | tijdelijk horecapersoneel | WG | Personeel aanvragen | Eigen intentie (tijdelijkheid), verdedigbaar naast de rest. |
| `/last-minute-horecapersoneel` | T | last-minute en spoed horecapersoneel (uitval, onverwachte drukte) | WG | Bellen (085 401 2373), daarna Bel mij terug | Nieuw november 2026, uit het contentpakket van Wrkt Digital. Strikt spoed en uitval: de algemene flexvraag blijft bij `/tijdelijk-horeca-personeel`. Belooft niet meer dan de rest van de site (24/7 bereikbaar, in veel gevallen binnen 48 uur) en noemt de spoedtoeslag van 20%. Nog geen Engelse versie. Meetpunt: telefoonklikken en aanvragen vanaf deze pagina, en zichtbaarheid op de vragen over last-minute uitval in Promptwatch. |
| `/uitzenden-of-zzp` | I/C | uitzendkracht versus zzp'er inhuren (het cluster "wat kost horecapersoneel inhuren" is sinds november 2026 van `/blog/kosten-horecapersoneel-inhuren`) | WG | Personeel aanvragen | Nieuw 23-09-2026. Bedient de twee clusters die hierboven als kans stonden. Informatief, dus **niet** op "horeca personeel inhuren" mikken; dat is van `/horeca-personeel-inhuren`. Naast `/blog/zzp-inhuren-horeca`, dat het nieuws van 2026 behandelt en niet de keuze. Bewust zonder tarief: het uurtarief volgt uit de inlenersbeloning. Meetpunt: positie op "uitzendkracht of zzp" en "wat kost horecapersoneel inhuren", terugkijken na acht weken. |

## Werkzoekenden

| URL | Intentie | Keywordcluster (eigenaar) | Doel | CTA | Opmerkingen |
|---|---|---|---|---|---|
| `/horeca-vacatures-amsterdam` | T | horeca vacatures amsterdam | WZ | Aanmelden | 23-11-2026: title noemde het eigen zoekwoord niet ("Extra werk in de horeca Amsterdam"); nu "Horeca vacatures Amsterdam". Meetpunt: positie op "horeca vacatures amsterdam" (was 24,8). |
| `/horeca-werk-amsterdam` | T+L | horeca werk amsterdam | WZ | Aanmelden | |
| `/horeca-werk` | T | horeca werk | WZ | Aanmelden | Landelijke variant naast de Amsterdamse. Zwak onderscheid. |
| `/housekeeping-vacatures-amsterdam` | T | housekeeping vacatures | WZ | Aanmelden | |
| `/housekeeping-werk` | T | housekeeping werk | WZ | Aanmelden | Naast de vacaturevariant; scheiding "vacatures" versus "werk" is dun maar bestaat sitebreed. |
| `/chef-vacatures-amsterdam` | T | chef vacatures amsterdam | WZ | Aanmelden | |
| `/front-office-vacatures-amsterdam` | T | front office vacatures | WZ | Aanmelden | |
| `/events-werk` | T | werk bij events / evenementen werk | WZ | Aanmelden | Werkpagina events (okt 2026). Vacatures via `/vacatures?branche=events`. |
| `/logistiek-werk` | T | logistiek werk / magazijnwerk | WZ | Aanmelden | Werkpagina logistiek (okt 2026). Vacatures via `/vacatures?branche=logistiek`. |
| `/vacatures` | T | horeca vacatures (overzicht) | WZ | Solliciteren | Overzicht plus `/vacatures/:slug`. Detailpagina's krijgen 4 ringlinks. |
| `/aanmelden` | T | aanmelden uitzendbureau (conversie) | WZ | Aanmelden | Conversiepagina, geen SEO-doel. Engelse ingang via `?lang=en`. |
| `/bijbaan-amsterdam` | T+L | bijbaan amsterdam | WZ | Aanmelden | |
| `/dagbetaling` | I | dagbetaling horeca | WZ | Aanmelden | Sterk onderscheidend onderwerp; ook bruikbaar als blogcluster-pillar. |
| `/werken-in-de-horeca` | I | werken in de horeca | WZ | Aanmelden | Brede informatieve instap. |

## Juridisch

| URL | Intentie | Keywordcluster (eigenaar) | Doel | CTA | Opmerkingen |
|---|---|---|---|---|---|
| `/privacybeleid` | N | — | B | — | Geen SEO-doel. |
| `/voorwaarden` | N | — | B | — | Geen SEO-doel. |
| `/cookiebeleid` | N | — | B | — | Moet bijgewerkt worden zodra de cookiebanner live gaat. |

## Engels

De Engelse pagina's spiegelen de Nederlandse via `HREFLANG_GROUPS`. Het cluster
is steeds de Engelse zoekterm, niet de vertaling van de Nederlandse.

| URL | Intentie | Keywordcluster (eigenaar) | Doel | CTA | Opmerkingen |
|---|---|---|---|---|---|
| `/en` | T+N | hospitality staffing agency amsterdam | WG | Request staff | Engelse homepage. |
| `/en/hospitality-staff-amsterdam` | T | hospitality staff amsterdam | WG | Request staff | Partner van `/horeca-personeel-gezocht`. |
| `/en/hotel-staffing-amsterdam` | T | hotel staff amsterdam | WG | Request staff | |
| `/en/event-staff-amsterdam` | T | event staff amsterdam | WG | Request staff | |
| `/en/catering-staff-amsterdam` | T | catering staff amsterdam | WG | Request staff | |
| `/en/restaurant-staff-amsterdam` | T | restaurant staff amsterdam | WG | Request staff | |
| `/en/about` | N | about extra | B | Contact | |
| `/en/our-team` | N | extra team | B | Contact | |
| `/en/contact` | N | contact extra amsterdam | B | Contact | |
| `/en/client-stories` | C | hospitality staffing client stories | WG | Request staff | |
| `/en/how-we-work` | I | how hospitality staffing works | B | Request staff | |
| `/en/rewards` | I | hospitality staff rewards | WZ | Apply | Partner van `/extraatje`. |
| `/en/hospitality-jobs` | T | hospitality jobs amsterdam | WZ | Apply | |
| `/en/hospitality-work` | T | hospitality work amsterdam | WZ | Apply | |
| `/en/housekeeping-jobs` | T | housekeeping jobs amsterdam | WZ | Apply | |
| `/en/chef-jobs` | T | chef jobs amsterdam | WZ | Apply | |
| `/en/front-office-jobs` | T | front office jobs amsterdam | WZ | Apply | |
| `/en/request-staff` | T | request hospitality staff | WG | Call me back | Design 3.0 (okt 2026). Partner van `/personeelsaanvraag`. Formulier; geen eigen zoekcluster naast de sectorpagina's. |
| `/en/housekeeping-staff` | T | hire housekeeping staff | WG | Request staff | Partner van `/housekeeping-personeel-inhuren`. |
| `/en/front-office-staff` | T | hire front office staff | WG | Request staff | Partner van `/front-office-personeel-inhuren`. |
| `/en/food-and-beverage-staff` | T | hire f&b staff | WG | Request staff | Partner van `/fb-personeel-inhuren`. |
| `/en/banqueting-staff` | T | hire banqueting staff | WG | Request staff | Partner van `/banqueting-personeel-inhuren`. |
| `/en/kitchen-staff` | T | hire chefs and kitchen staff | WG | Request staff | Partner van `/keukenpersoneel-inhuren`. |
| `/en/dishwashers` | T | hire dishwashers kitchen porters | WG | Request staff | Partner van `/afwassers-inhuren`. |
| `/en/waiting-staff` | T | hire waiting staff | WG | Request staff | Partner van `/bediening-inhuren`. |
| `/en/logistics-staff-amsterdam` | T | logistics staff amsterdam | WG | Request staff | Partner van `/logistiek-personeel-inhuren`. |
| `/en/how-we-select` | I | how a staffing agency selects staff | WG | Request staff | Partner van `/selectieproces`. |
| `/en/jobs` | T | jobs amsterdam hospitality (overzicht) | WZ | Apply | Partner van `/vacatures`. Vacatures zelf zijn Nederlandstalig (CMS). |
| `/en/event-jobs` | T | event jobs amsterdam | WZ | Apply | Partner van `/events-werk`. |
| `/en/logistics-jobs` | T | logistics jobs amsterdam | WZ | Apply | Partner van `/logistiek-werk`. |
| `/en/apply` | T | apply hospitality work amsterdam | WZ | Apply | Partner van `/aanmelden`. Vervangt `/aanmelden?lang=en`. |
| `/en/part-time-jobs-amsterdam` | T | part-time jobs amsterdam | WZ | Apply | Partner van `/bijbaan-amsterdam`. |
| `/en/daily-pay` | I | daily pay jobs amsterdam | WZ | Apply | Partner van `/dagbetaling`. |
| `/en/working-in-hospitality` | I | working in hospitality | WZ | Apply | Partner van `/werken-in-de-horeca`. |
| `/en/nen-4400-1-certification` | N | nen 4400-1 staffing agency | B | Contact | Partner van `/nen-4400-1-certificering`. |
| `/en/privacy-policy` | N | — | B | — | Vertaling met disclaimer: de Nederlandse tekst is leidend. |
| `/en/terms-and-conditions` | N | — | B | — | Vertaling met disclaimer: de Nederlandse tekst is leidend. |
| `/en/cookie-policy` | N | — | B | — | Vertaling met disclaimer: de Nederlandse tekst is leidend. |

---

## Clusters zonder eigenaar

Zoekvraag die commercieel relevant is en nu door geen enkele pagina wordt
bediend. Dit is de kandidatenlijst voor nieuwe pagina's — mét de
pre-flight-check erbij.

| Cluster | Intentie | Waarom relevant |
|---|---|---|
| hotelpersoneel schiphol | T+L | Alleen doen als daar echt geleverd wordt; Radisson Blu Schiphol is al klant. |

## Bewust niet in het register

`/BHG-group`, `/xebia` (klantpagina's, `noindex, follow`), `/cv-upload`,
`/sollicitatieformulier` (intern intakeformulier, sinds oktober 2026 alleen voor
ingelogde collega's; werkzoekenden gaan naar `/aanmelden`),
`/aanvraag-ontvangen`, de brochures en alle dashboard- en app-routes. Die
hebben geen zoekdoel en dus geen cluster.
