/**
 * Job, de AI-recruiter van EXTRA: de regels van het gesprek.
 *
 * Dit bestand is puur: geen database, geen AI, geen netwerk. Het bepaalt
 * welke vraag Job stelt, wanneer hij klaar is, wanneer een planner erbij moet
 * en wat hij zegt. De AI leest alleen de antwoorden van de kandidaat uit
 * (server/job/jobAi.ts); wat Job vraagt en wanneer, staat hier vast. Zo kan
 * Job nooit iets beloven, afwijzen of verzinnen dat niet in deze regels staat.
 *
 * Bron: de mock-ups C, C2, C3, C4 en D op het canvas en het bouwplan
 * "Bouwplan Job en testomgeving" (6 november 2026).
 *
 * Harde regels uit het ontwerp:
 *  - Job wijst nooit af. Twijfel of een harde eis gaat naar de planner, met reden.
 *  - Nationaliteit bepaalt alleen óf Job naar werkautorisatie vraagt, nooit de uitkomst.
 *  - Job vraagt nooit om een foto of nummer van een identiteitsdocument.
 *  - Job vraagt alleen wat nog ontbreekt.
 *  - Alleen Nederlands en Engels. Spreekt iemand geen van beide, dan stopt Job
 *    vriendelijk en wijst de planner af met die reden.
 *  - Job plant nooit direct in: is alles in orde en het cv binnen, dan
 *    controleert eerst een collega het cv. Na Accepteren in Kandidaten
 *    kiest de kandidaat zelf een moment.
 */
import { taalWissel } from "./jobTaal";
import { geldigePunten, jaNee, keuzeWaarde, tegenspraak, tegenspraakRegel, waardeGedragen, openingVoor, profielVoor, puntenSamenvatting, puntenUitKnop, puntVraag, volgendPunt, type Punten } from "./jobProfielen";
import type { AndereTijden } from "./andereTijden";
import type { LijstSectie } from "./jobPlanning";

export type JobTaal = "nl" | "en";

export type JobStatus =
  | "bezig"        // Job stelt vragen
  | "wacht_cv"     // alles gevraagd, cv ontbreekt nog
  | "cv_controle"  // alles binnen, een collega controleert eerst het cv
  | "plannen"      // cv goedgekeurd, kandidaat mag een moment kiezen
  | "gepland"      // kennismaking staat in de agenda
  | "planner"      // een collega moet kijken (twijfel, harde eis, MENS)
  | "geen_reactie" // twee herinneringen zonder antwoord
  | "gestopt";     // STOP of afgemeld

export type Onderwerp =
  | "ervaring"
  | "functievraag"
  | "specialisatie"
  | "werkautorisatie"
  | "geldigheid"
  | "diensten"
  | "werkgebied"
  | "hotels"       // hotelfuncties: bij welke hotels (akkoord Max 9 nov 2026)
  | "sterren"      // hotelfuncties: hoeveel sterren had het beste hotel
  | "restaurant"   // keuken en bediening via Hotels, alleen restaurantervaring: wat voor restaurant (akkoord Max 10 nov 2026)
  | "werkmoment"
  | "startdatum"
  | "werkvorm"     // naast studie, naast ander werk of hoofdbaan (akkoord Max 9 nov 2026)
  | "talen"        // oud: vervangen door werkmoment en startdatum (akkoord Max 9 nov 2026)
  | "cv";

export type Werkautorisatie = "vrij" | "twv" | "onbekend" | "anders";
export type Diensten = "1-2" | "3-4" | "5+";
export type Werkmoment = "doordeweeks" | "avond_weekend" | "flexibel";
/** Sterren van het beste hotel: "3" betekent 3 of minder. */
export type Sterren = "3" | "4" | "5";
export type Startdatum = "direct" | "twee_weken" | "later";
export type Werkvorm = "studie" | "ander_werk" | "hoofdbaan";

/** Wat Job uit het gesprek verzamelt. Alles optioneel: Job vraagt wat ontbreekt. */
export interface JobVelden {
  ervaring?: string;
  ervaringNiveau?: "geen" | "starter" | "ervaren";
  functievraag?: string;
  specialisatieHint?: boolean;
  specialisatie?: "ja" | "nee";
  werkautorisatie?: Werkautorisatie;
  geldigTot?: string;
  diensten?: Diensten;
  werkgebied?: string;
  vervoer?: string;
  /** Hotelfuncties: bij welke hotels de kandidaat werkte (tekst). */
  hotels?: string;
  /** Hotelfuncties: sterren van het beste hotel. */
  sterren?: Sterren;
  /** Hotelfuncties: de kandidaat werkte nog niet in een hotel; dan geen vraag naar sterren. */
  geenHotel?: boolean;
  /** Keuken en bediening via Hotels: de ervaring lag in restaurants; dan vraagt Job wat voor restaurant. */
  restaurantWerk?: boolean;
  restaurantSoort?: string;
  /** Hotelfuncties: verduidelijkende vraag van de AI als de ervaring niet duidelijk bij de functie past. */
  verduidelijking?: string;
  /** Wanneer iemand kan werken (knoppen in het gesprek). */
  werkmoment?: Werkmoment;
  /** Wanneer iemand kan beginnen (knoppen in het gesprek). */
  startdatum?: Startdatum;
  /** Naast studie, naast ander werk of als hoofdbaan (knoppen in het gesprek). */
  werkvorm?: Werkvorm;
  talen?: string;
  /** false = spreekt geen Nederlands en geen Engels: harde no-go voor de planner. */
  nlOfEn?: boolean;
  /** Taal (shared/jobTaal.ts): aantal automatische wissels en keren dat Job zei alleen NL en EN te spreken. */
  taalWissels?: number;
  andereTaal?: number;
  /** Job 4: vragen die na herhaald onduidelijke antwoorden als onbekend staan (de kennismaking vult ze aan). */
  onbekend?: Onderwerp[];
  /** Job 4: Job heeft één keer begrensd na een gerichte belediging (gedragsregel G4). */
  begrensd?: boolean;
  /** Job 4: aantal onduidelijke antwoorden per vraag. */
  pogingen?: Partial<Record<Onderwerp, number>>;
  cvParaat?: "ja" | "nee";
  zoekt?: string;
  /** Kandidaten (KANDIDATEN_AFSPRAKEN): de kandidaat vond geen moment dat past en Job zoekt nieuwe momenten (shared/andereTijden.ts). */
  andereTijden?: AndereTijden;
  /**
   * Job 3.0 fase 1, stuurvelden (geen antwoorden van de kandidaat):
   * herinneringenUit = na STOP en terugkomen gaan automatische herinneringen niet vanzelf weer aan;
   * bestandVraag = pad van een bestand dat tijdens de vragen binnenkwam, Job vroeg of het het cv is.
   */
  herinneringenUit?: boolean;
  bestandVraag?: string;
  /**
   * Job 3.0 fase 4, cv-vragen (stuurvelden):
   * cvAfronding = het slotbericht wacht tot het cv is gelezen ("planner" of "cv_controle");
   * cvVraag = de cv-vraag die nu openstaat; cvVragen = gestelde cv-vragen met het antwoord (hoogstens twee).
   */
  cvAfronding?: "planner" | "cv_controle";
  /** Fase 2: hoe vaak Job per veld doorvroeg. */
  doorvragen?: Partial<Record<Onderwerp, number>>;
  cvVraag?: { soort: string; tekst: string };
  cvVragen?: { soort: string; vraag: string; antwoord?: string }[];
  /**
   * Vraagversie 2 (shared/jobProfielen.ts, afspraken Max 25 nov 2026): de functievragen per functie.
   * Alleen nieuwe gesprekken krijgen 2; zonder dit veld loopt het gesprek zoals het begon.
   * punten = wat de kandidaat per functiepunt vertelde (met citaat in puntBewijs); puntenGevraagd =
   * punten die Job vroeg en die beantwoord zijn (ook als het antwoord onduidelijk bleef);
   * puntGevraagd = het punt van de functievraag die nu openstaat; functievragen = aantal gestelde
   * functievragen (hoogstens drie).
   */
  vraagversie?: number;
  punten?: Punten;
  puntBewijs?: Record<string, string>;
  puntenGevraagd?: string[];
  puntGevraagd?: string;
  functievragen?: number;
  /** Vraagversie 2: hoe vaak een punt zonder bruikbaar antwoord bleef (na twee keer is het een open punt). */
  puntPogingen?: Record<string, number>;
  /** Vraagversie 2: de kandidaat zegt het werk te willen leren; dat zegt nog niets over ervaring (onbekend, niet "geen"). */
  wilLeren?: boolean;
  /** Vraagversie 2: wat de kandidaat letterlijk zei over het startmoment of de werktijden, als dat niet in een knop past. */
  startdatumTekst?: string;
  werkmomentTekst?: string;
}

/** Wat Job vooraf weet uit de aanmelding. */
export interface JobContext {
  voornaam: string;
  functie: string;
  nationalityZone: "NL" | "EU" | "NON_EU" | null;
  hasCv: boolean;
  /** De functie zoals de kandidaat hem koos op het formulier per label (bijv. "front office"). */
  functieNaam?: { nl: string; en: string };
  /** Het label waarlangs iemand binnenkwam (hotels, events of logistiek). */
  label?: "hotels" | "events" | "logistiek";
  /** Alleen als er een kennismaking gepland staat, in de taal van het gesprek. */
  afspraak?: { dag: string; tijd: string; wie: string };
  /** Job 3.0 fase 1: STOP pauzeert, terugkomen alleen bij een duidelijke wens (schakelaar JOB_V3_STOP). */
  stopV3?: boolean;
  /** Meer dan één functie aangevinkt (events): het welkom noemt dan geen functie. */
  meerFuncties?: boolean;
  /** Job 3.0 fase 4: na het cv eerst lezen, dan hoogstens twee cv-vragen (schakelaar JOB_V3_MATCH). */
  cvVragen?: boolean;
  /** Job 3.0 fase 2: begrijpen, doorvragen en vervallen vragen (schakelaar JOB_V3_BEGRIJPEN). */
  begrijpen?: boolean;
  /** De functie zoals gekozen op het formulier (functie_eerste_keus), bijvoorbeeld "dinerloper". */
  functieCode?: string;
  /** Alle gekozen functies (events, meer dan één): de eerste is de hoofdfunctie. */
  functies?: { code: string; nl: string; en: string }[];
  /** Nieuwe gesprekken starten met vraagversie 2 (schakelaar JOB_FUNCTIEVRAGEN). */
  vraagversie2?: boolean;
  /** Het loon van de vacature waaraan de aanmelding gekoppeld is, zoals op de vacature ("€20,76"). */
  vacatureLoon?: string;
}

export interface JobState {
  taal: JobTaal;
  status: JobStatus;
  velden: JobVelden;
  laatsteOnderwerp: Onderwerp | null;
  twijfels: string[];
  herinneringen: number;
  herinneringAt: string | null;
  laatsteInkomendAt: string | null;
  laatsteActiviteitAt: string;
}

export interface Uitgaand {
  tekst: string;
  /** Snelle antwoordknoppen (web) of genummerde keuzes (WhatsApp). */
  keuzes?: string[];
  /** Web: toon de cv-uploadknop. WhatsApp: de link staat in de tekst. */
  cvUpload?: boolean;
  /** Web: toon de momentenkiezer. */
  planning?: boolean;
  /** WhatsApp: een knop die een link opent (zoals "Zet in agenda"), zodat de link niet in de tekst staat. */
  link?: { tekst: string; url: string };
  /** WhatsApp: een eigen keuzelijst (bijvoorbeeld nieuwe momenten of "Wat past je beter?") in plaats van alle vrije momenten. */
  lijst?: LijstSectie[];
  /** Korte reactie van Job; wordt samengevoegd met het bericht erna (zie verwerk). */
  reactie?: boolean;
}

export type Actie =
  | { soort: "planner"; reden: string }
  | { soort: "nogo"; reden: string }
  | { soort: "cv_mail" }
  | { soort: "profiel"; velden: JobVelden }
  | { soort: "verzetten" }
  | { soort: "bevestigd" }
  /** Na STOP wil de kandidaat duidelijk verder: WhatsApp-toestemming weer aan. */
  | { soort: "hervat" }
  /** Het bestand dat tijdens de vragen binnenkwam is volgens de kandidaat zijn cv. */
  | { soort: "cv_bevestigd"; bijlage: string }
  /** Antwoord op een cv-vraag: het cv opnieuw lezen met de aanvulling. */
  | { soort: "cv_aanvulling" };

export interface Resultaat {
  state: JobState;
  berichten: Uitgaand[];
  acties: Actie[];
}

// ─── Functies ────────────────────────────────────────────────────────────────

const FUNCTIE_LABEL: Record<string, { nl: string; en: string }> = {
  horecamedewerker: { nl: "bediening en bar", en: "service and bar" },
  housekeeping: { nl: "housekeeping", en: "housekeeping" },
  chef: { nl: "de keuken", en: "the kitchen" },
  afwas: { nl: "de afwas", en: "dishwashing" },
  frontoffice: { nl: "front office", en: "front office" },
  logistiek: { nl: "logistiek", en: "logistics" },
};

export function functieLabel(functie: string, taal: JobTaal): string {
  return FUNCTIE_LABEL[functie]?.[taal] ?? functie;
}

/** Functies waarvoor ervaring nodig is; zonder ervaring beslist de planner (C2). */
export const FUNCTIES_MET_ERVARING = ["chef", "frontoffice"];

/** Vervolgvraag voor bediening en bar als de ervaring bij festivals of evenementen lag. */
const FUNCTIEVRAAG_FESTIVAL = {
  nl: "Wat deed je daar vooral: achter de bar, drankjes uitgeven of iets anders? En werkte je ook met een kassa of pin?",
  en: "What did you mostly do there: working the bar, serving drinks or something else? And did you also handle a till or card payments?",
};
const FESTIVAL = /festival|evenement|event|concert|stadion|poppodium|beurs/i;

const FUNCTIEVRAAG: Record<string, { nl: string; en: string }> = {
  horecamedewerker: {
    nl: "Werkte je vooral in de bediening, achter de bar of allebei? En serveerde je ook diners uit?",
    en: "Did you mostly work in service, behind the bar or both? And did you also serve dinners?",
  },
  housekeeping: {
    nl: "Hoeveel kamers maakte je ongeveer schoon per dienst?",
    en: "About how many rooms did you usually clean per shift?",
  },
  chef: {
    nl: "Kookte je zelfstandig op een post, of vooral als hulp? Deed je ook de mise-en-place?",
    en: "Did you cook independently on a station, or mostly as an assistant? Did you also do the mise en place?",
  },
  afwas: {
    nl: "Heb je al eens in een spoelkeuken gewerkt? Het is staand en fysiek werk; past dat bij je?",
    en: "Have you worked in a dish room before? It is standing, physical work; does that suit you?",
  },
  frontoffice: {
    nl: "Met welk reserveringssysteem heb je gewerkt, bijvoorbeeld Opera?",
    en: "Which reservation system have you worked with, for example Opera?",
  },
  logistiek: {
    nl: "Wat voor werk deed je vooral: orderpicken, inpakken of met de heftruck?",
    en: "What kind of work did you mostly do: order picking, packing or forklift?",
  },
};

/**
 * Het werk in de eerste vraag ("wat is je ervaring met ... tot nu toe?").
 * Ook variabele {{3}} van het startsjabloon job_start_v2: Meta wil geen
 * variabele aan het eind, dus de vraag zelf staat vast in het sjabloon.
 */
const ERVARING_WERK: Record<string, { nl: string; en: string }> = {
  housekeeping: { nl: "in de housekeeping", en: "in housekeeping" },
  chef: { nl: "in een keuken", en: "in a kitchen" },
  afwas: { nl: "in een keuken", en: "in a kitchen" },
  frontoffice: { nl: "op een front office", en: "at a front office" },
  logistiek: { nl: "in een magazijn of de logistiek", en: "in a warehouse or logistics" },
  horecamedewerker: { nl: "in de horeca", en: "in hospitality" },
};

/** Hotelfuncties krijgen na de ervaring de vragen over hotels en sterren in plaats van de functievraag. */
export function isHotelPad(ctx: JobContext): boolean {
  return ctx.label === "hotels" || ctx.functie === "housekeeping" || ctx.functie === "frontoffice";
}
export function ervaringWerk(functie: string, taal: JobTaal): string {
  return (ERVARING_WERK[functie] || ERVARING_WERK.horecamedewerker)[taal];
}
/** Het vrije stuk van de openingsvraag: per functie in vraagversie 2, anders zoals het was. */
export function ervaringWerkVoor(ctx: JobContext, taal: JobTaal, velden?: JobVelden): string {
  return (versie2(velden) && openingVoor(ctx, taal)) || ervaringWerk(ctx.functie, taal);
}
/** Loopt dit gesprek op vraagversie 2? */
export function versie2(v: JobVelden | null | undefined): boolean {
  return v?.vraagversie === 2;
}

// ─── Teksten ─────────────────────────────────────────────────────────────────

const T = {
  nl: {
    welkom: (v: string, f: string) => `Hi ${v},\n\nIk ben Job, de AI-recruiter van EXTRA. Leuk dat je je hebt aangemeld voor ${f}! Ik stel je een paar korte vragen.`,
    welkomAlgemeen: (v: string) => `Hi ${v},\n\nIk ben Job, de AI-recruiter van EXTRA. Leuk dat je interesse hebt om bij EXTRA te werken! Ik stel je een paar korte vragen.`,
    disclaimer: "Je praat met Job, een AI. Typ MENS voor een collega of ENGLISH om te wisselen.",
    ervaring: (werk: string) => `Vertel eens: hoeveel jaar ervaring heb je ${ERVARING_WERK[werk]?.nl ?? werk} tot nu toe?`,
    hotels: "Bij welke hotels heb je gewerkt?",
    hotelsOfRestaurants: "Waar heb je gewerkt? Noem gerust de restaurants of hotels.",
    restaurant: "Wat voor restaurant was dat?",
    restaurantKeuzes: ["Fine dining", "À la carte", "Lunch of café"],
    sterren: "Hoeveel sterren had het beste hotel waar je werkte?",
    sterrenKeuzes: ["3 of minder", "4 sterren", "5 sterren"],
    specialisatie: "Dan zet ik evenementen en banqueting erbij als specialisatie. Goed?",
    specialisatieKeuzes: ["Ja, graag", "Liever niet"],
    werkautorisatie: "Nog één praktische vraag over werken in Nederland. Wat staat er op je verblijfsdocument bij arbeid?",
    werkautorisatieKeuzes: ["Arbeid vrij toegestaan", "TWV vereist", "Weet ik niet"],
    geldigheid: "Weet je tot wanneer het geldig is?",
    diensten: "Hoeveel diensten per week zou je willen werken?",
    dienstenKeuzes: ["1 tot 2", "3 tot 4", "5 of meer"],
    werkgebied: "In welke regio wil je werken? Kies hoe ver je wilt reizen vanaf je huis, of typ een regio.",
    werkgebiedKeuzes: ["Tot 25 km", "Tot 35 km", "Tot 50 km"],
    talen: "Welke talen spreek je?",
    werkmoment: "Wanneer kun je meestal werken?",
    werkmomentKeuzes: ["Doordeweeks", "Avond en weekend", "Flexibel"],
    startdatum: "Wanneer kun je beginnen?",
    startdatumKeuzes: ["Direct", "Binnen 2 weken", "Later"],
    werkvorm: "Is dit een bijbaan of je hoofdbaan?",
    werkvormKeuzes: ["Naast mijn studie", "Naast ander werk", "Als hoofdbaan"],
    cv: "Laatste vraag: heb je je cv paraat?",
    cvKeuzes: ["Ja", "Nee"],
    cvUpload: "Upload je cv hier als pdf of Word-bestand.",
    cvUploadWa: "Stuur je cv hier in WhatsApp als pdf of Word-bestand: tik op + of het paperclipje en kies Document.",
    cvLaterWa: "Geen probleem! Stuur je cv later gewoon hier in WhatsApp als pdf of Word-bestand: tik op + of het paperclipje en kies Document. Zodra het binnen is, bekijkt een collega je aanmelding.",
    cvLater: "Geen probleem! Ik heb je een mail gestuurd met een knop om je cv te uploaden. Zodra het binnen is, bekijkt een collega je aanmelding.",
    cvLaterZonderMail: "Geen probleem! Upload je cv later gewoon hier in dit gesprek als pdf of Word-bestand. Zodra het binnen is, bekijkt een collega je aanmelding.",
    cvOntvangen: "Je cv is binnen, dank je.",
    cvBekijken: "Ik kijk er even naar.",
    cvVraagEerste: (vraag: string) => `Ik heb je cv bekeken, dank je. Een vraag daarover: ${vraag}`,
    cvVraagDank: "Dank je, dat helpt.",
    screeningKlaar: "De eerste screening is klaar.",
    cvControle: (v: string) => `Dank je, ${v}! Een collega bekijkt nu je cv. Is alles in orde, dan krijg je van mij een bericht om zelf een moment te kiezen voor je kennismaking op kantoor.`,
    cvControleWacht: "Een collega bekijkt je cv, je hoort snel van ons. Liever iemand spreken? Typ MENS.",
    uitgenodigd: (v: string, metCv = true) => `Goed nieuws, ${v}! ${metCv ? "Je cv is bekeken" : "Je bent uitgenodigd"}. Kies zelf een moment voor je kennismaking op ons kantoor aan de Herengracht 372 in Amsterdam. Neem je paspoort of ID-kaart mee.`,
    plannen: "Kies zelf een moment voor je kennismaking op ons kantoor aan de Herengracht 372 in Amsterdam.",
    plannenWa: (link: string) => `Kies zelf een moment voor je kennismaking op ons kantoor aan de Herengracht 372: ${link}`,
    idMee: "Neem je paspoort of ID-kaart mee, dan regelen we alles in één keer.",
    plannenNogmaals: "Kies hieronder een moment dat je uitkomt. Komt er geen moment uit? Typ MENS, dan helpt een collega.",
    planHerinnering: (v: string) => `Hoi ${v}, je kunt nu zelf een moment kiezen voor je kennismaking op kantoor. Kies hieronder een moment dat je uitkomt.`,
    planner: (v: string) => `Dankjewel, ${v}! Een collega van EXTRA bekijkt je aanmelding en laat je zo snel mogelijk weten hoe het verder gaat.`,
    werkautorisatieCollega: "Geen zorgen. Een collega van EXTRA kijkt met je mee en laat het je weten.",
    geenErvaringOk: "Geen probleem, veel collega's zijn zo begonnen.",
    documentMee: "Neem het document mee naar het gesprek, dan kijkt een collega het samen met je na.",
    mens: "Ik geef het door aan een collega van EXTRA. Die neemt zo snel mogelijk contact met je op.",
    wisselNl: "We gaan verder in het Nederlands.",
    alleenNlEn: "Ik spreek Nederlands en Engels. Zullen we verder gaan in het Nederlands?",
    gepland: (dag: string, tijd: string, wie: string) => `Gepland! ${dag} om ${tijd} op de Herengracht 372, met ${wie}. Neem je paspoort of ID-kaart mee.`,
    alGepland: (dag: string, tijd: string) => `Je kennismaking staat op ${dag} om ${tijd} op de Herengracht 372. Wil je een ander moment? Typ VERZETTEN. Een vraag voor een collega? Typ MENS.`,
    verzetten: "Geen probleem. Kies hieronder een nieuw moment; je oude afspraak vervalt zodra je een nieuwe kiest.",
    verzettenWa: (link: string) => `Geen probleem. Kies een nieuw moment via ${link}. Je oude afspraak vervalt zodra je een nieuwe kiest.`,
    momentKnop: "Kies een moment",
    geenMomentPast: "Geen probleem. Een collega van EXTRA neemt contact met je op om samen een moment te zoeken.",
    momentBezet: "Dat moment is net door iemand anders gekozen. Kies hieronder een ander moment.",
    geenMomentAfspraakBlijft: "Geen probleem, je huidige afspraak blijft staan. Een collega van EXTRA neemt contact met je op om samen een ander moment te zoeken.",
    agendaWa: (link: string) => `Zet het in je agenda: ${link}`,
    verzettenKnop: "Verzetten",
    agendaKnop: "Zet in agenda",
    verzettenTyp: "Lukt het toch niet? Typ VERZETTEN.",
    wachtPlanner: "Een collega van EXTRA kijkt naar je aanmelding en neemt contact met je op. Wil je iets doorgeven? Typ het gerust, dan leest een collega mee.",
    gestopt: "Je krijgt geen berichten meer van ons over deze aanmelding. Wil je later toch verder, stuur dan gerust een bericht.",
    welkomTerug: "Fijn dat je er weer bent. Wil je verder met je aanmelding?",
    welkomTerugKeuzes: ["Ja, verder", "Nee"],
    welkomTerugKort: "Fijn dat je er weer bent!",
    blijftGestopt: "Helemaal goed, je hoort niets meer van ons over deze aanmelding.",
    spraak: "Spraakberichten kan ik helaas niet beluisteren. Wil je je antwoord even typen?",
    bestandVraag: "Dank je, ik heb je bestand ontvangen. Is dit je cv?",
    bestandKeuzes: ["Ja, mijn cv", "Nee"],
    cvBinnenKort: "Je cv is binnen.",
    herinnering1: (v: string) => `Hoi ${v}, je was bijna klaar. Nog een paar korte vragen, dan bekijkt een collega je aanmelding. Zullen we verder?`,
    herinnering2: (v: string) => `Hoi ${v}, je aanmelding bij EXTRA staat nog open. Wil je verder? Stuur gerust een bericht, ik ga verder waar we gebleven waren.`,
    herinnering3: (v: string) => `Hoi ${v}, we hoorden nog niets van je over je aanmelding bij EXTRA. Wil je nog verder? Stuur gerust een bericht, dan ga ik verder waar we gebleven waren. Anders sluiten we je aanmelding over een paar dagen af.`,
    // Alleen "Verder" (besluit Max, 27 nov 2026). Wie een oud bericht met "Liever bellen" aantikt, wordt nog steeds gebeld.
    herinneringKeuzes: ["Verder"],
    // Alle vragen zijn beantwoord, alleen het cv ontbreekt (besluit Max, 27 nov 2026): de herinnering gaat alleen
    // over het cv, zonder knoppen en zonder een woord over vragen. Erachter komt de vaste uploadinstructie.
    herinneringCv1: (v: string) => `Hoi ${v}, ik heb alleen je cv nog nodig, dan bekijkt een collega je aanmelding.`,
    herinneringCv2: (v: string) => `Hoi ${v}, je cv ontbreekt nog bij je aanmelding bij EXTRA.`,
    herinneringCv3: (v: string) => `Hoi ${v}, we hebben je cv nog niet ontvangen. Zonder cv sluiten we je aanmelding over een paar dagen af.`,
    // Een bericht van de kandidaat terwijl alleen het cv nog ontbreekt.
    cvAlleen: "Ik heb alleen je cv nog nodig, verder is je aanmelding compleet.",
    cvAlleenVragen: "Je hebt alle vragen al beantwoord. Ik heb alleen je cv nog nodig.",
    afspraakHerinnering: (v: string, tijd: string, wie: string) => `Hoi ${v}, morgen om ${tijd} is je kennismaking met ${wie} bij EXTRA, Herengracht 372. Lukt het?`,
    afspraakKeuzes: ["Ik kom", "Verzetten"],
    ikKom: "Fijn, tot morgen!",
    nogo: "Thanks for your interest in EXTRA! For our work you need to speak Dutch or English. A colleague will look at your application and let you know.",
    bellen: "Een collega van EXTRA belt je zo snel mogelijk.",
  },
  en: {
    welkom: (v: string, f: string) => `Hi ${v},\n\nI'm Job, the AI recruiter at EXTRA. Great that you signed up for ${f}! I have a few quick questions for you.`,
    welkomAlgemeen: (v: string) => `Hi ${v},\n\nI'm Job, the AI recruiter at EXTRA. Great that you're interested in working at EXTRA! I have a few quick questions for you.`,
    disclaimer: "You're chatting with Job, an AI. Type HUMAN for a colleague or NEDERLANDS to switch.",
    ervaring: (werk: string) => `Tell me: how many years of experience do you have ${ERVARING_WERK[werk]?.en ?? werk} so far?`,
    hotels: "Which hotels have you worked at?",
    hotelsOfRestaurants: "Where did you work? Feel free to name the restaurants or hotels.",
    restaurant: "What kind of restaurant was it?",
    restaurantKeuzes: ["Fine dining", "À la carte", "Lunch or café"],
    sterren: "How many stars did the best hotel you worked at have?",
    sterrenKeuzes: ["3 or fewer", "4 stars", "5 stars"],
    specialisatie: "Shall I add events and banqueting as a specialisation?",
    specialisatieKeuzes: ["Yes, please", "Rather not"],
    werkautorisatie: "One practical question about working in the Netherlands. What does your residence document say about work?",
    werkautorisatieKeuzes: ["Work freely permitted", "Work permit (TWV) required", "I don't know"],
    geldigheid: "Do you know until when it is valid?",
    diensten: "How many shifts per week would you like to work?",
    dienstenKeuzes: ["1 to 2", "3 to 4", "5 or more"],
    werkgebied: "Which area would you like to work in? Choose how far you'd travel from home, or type an area.",
    werkgebiedKeuzes: ["Up to 25 km", "Up to 35 km", "Up to 50 km"],
    talen: "Which languages do you speak?",
    werkmoment: "When are you usually available?",
    werkmomentKeuzes: ["Weekdays", "Evenings and weekends", "Flexible"],
    startdatum: "When can you start?",
    startdatumKeuzes: ["Right away", "Within 2 weeks", "Later"],
    werkvorm: "Is this a side job or your main job?",
    werkvormKeuzes: ["Alongside studies", "Alongside other job", "As my main job"],
    cv: "Last question: do you have your CV ready?",
    cvKeuzes: ["Yes", "No"],
    cvUpload: "Upload your CV here as a PDF or Word file.",
    cvUploadWa: "Send your CV here in WhatsApp as a PDF or Word file: tap + or the paperclip and choose Document.",
    cvLaterWa: "No problem! Just send your CV here in WhatsApp later as a PDF or Word file: tap + or the paperclip and choose Document. As soon as it's in, a colleague will look at your application.",
    cvLater: "No problem! I've sent you an email with a button to upload your CV. As soon as it's in, a colleague will look at your application.",
    cvLaterZonderMail: "No problem! Just upload your CV later here in this chat as a PDF or Word file. As soon as it's in, a colleague will look at your application.",
    cvOntvangen: "Your CV is in, thank you.",
    cvBekijken: "Let me take a quick look.",
    cvVraagEerste: (vraag: string) => `I've looked at your CV, thanks. A question about it: ${vraag}`,
    cvVraagDank: "Thanks, that helps.",
    screeningKlaar: "The first screening is done.",
    cvControle: (v: string) => `Thanks, ${v}! A colleague is now looking at your CV. If everything is fine, I'll send you a message to choose a moment for a short meeting at our office.`,
    cvControleWacht: "A colleague is looking at your CV, you'll hear from us soon. Rather talk to someone? Type HUMAN.",
    uitgenodigd: (v: string, metCv = true) => `Good news, ${v}! ${metCv ? "We've looked at your CV" : "You're invited"}. Choose a moment for a short meeting at our office at Herengracht 372 in Amsterdam. Please bring your passport or ID card.`,
    plannen: "Choose a moment for a short meeting at our office at Herengracht 372 in Amsterdam.",
    plannenWa: (link: string) => `Choose a moment for a short meeting at our office at Herengracht 372: ${link}`,
    idMee: "Bring your passport or ID card, then we can arrange everything in one go.",
    plannenNogmaals: "Choose a moment below that suits you. None works? Type HUMAN and a colleague will help.",
    planHerinnering: (v: string) => `Hi ${v}, you can now choose a time for your meeting at our office. Pick a moment below that suits you.`,
    planner: (v: string) => `Thank you, ${v}! A colleague from EXTRA will look at your application and let you know as soon as possible.`,
    werkautorisatieCollega: "No worries. A colleague from EXTRA will check it with you and let you know.",
    geenErvaringOk: "No problem, many colleagues started that way.",
    documentMee: "Bring the document to the meeting, and a colleague will check it with you.",
    mens: "Sure, I'll pass this on to a colleague from EXTRA. They'll get in touch as soon as possible.",
    wisselNl: "Sure, we'll continue in English.",
    alleenNlEn: "Sorry, I speak Dutch and English. Let's continue in English.",
    gepland: (dag: string, tijd: string, wie: string) => `Booked! ${dag} at ${tijd} at Herengracht 372, with ${wie}. Bring your passport or ID card.`,
    alGepland: (dag: string, tijd: string) => `Your meeting is on ${dag} at ${tijd} at Herengracht 372. Want another moment? Type RESCHEDULE. A question for a colleague? Type HUMAN.`,
    verzetten: "No problem. Choose a new moment below; your old appointment is cancelled as soon as you pick a new one.",
    verzettenWa: (link: string) => `No problem. Choose a new moment via ${link}. Your old appointment is cancelled as soon as you pick a new one.`,
    momentKnop: "Choose a moment",
    geenMomentPast: "No problem. A colleague from EXTRA will contact you to find a moment together.",
    momentBezet: "Someone else just picked that moment. Please choose another one below.",
    geenMomentAfspraakBlijft: "No problem, your current appointment stays as it is. A colleague from EXTRA will contact you to find another moment together.",
    agendaWa: (link: string) => `Add it to your calendar: ${link}`,
    verzettenKnop: "Reschedule",
    agendaKnop: "Add to calendar",
    verzettenTyp: "Can't make it after all? Type RESCHEDULE.",
    wachtPlanner: "A colleague from EXTRA is looking at your application and will get in touch. Anything to add? Just type it and a colleague will read along.",
    gestopt: "You won't get any more messages from us about this application. Want to continue later after all? Just send a message.",
    welkomTerug: "Good to have you back. Do you want to continue with your application?",
    welkomTerugKeuzes: ["Yes, continue", "No"],
    welkomTerugKort: "Good to have you back!",
    blijftGestopt: "All good, you won't hear from us again about this application.",
    spraak: "I can't listen to voice messages, unfortunately. Could you type your answer?",
    bestandVraag: "Thanks, I've received your file. Is this your CV?",
    bestandKeuzes: ["Yes, my CV", "No"],
    cvBinnenKort: "Your CV is in.",
    herinnering1: (v: string) => `Hi ${v}, you were almost done. A few more quick questions, then a colleague will look at your application. Shall we continue?`,
    herinnering2: (v: string) => `Hi ${v}, your application at EXTRA is still open. Want to continue? Just send a message and I'll pick up where we left off.`,
    herinnering3: (v: string) => `Hi ${v}, we haven't heard from you about your application at EXTRA. Do you still want to continue? Just send a message and I'll pick up where we left off. Otherwise we'll close your application in a few days.`,
    herinneringKeuzes: ["Continue"],
    herinneringCv1: (v: string) => `Hi ${v}, I only need your CV, then a colleague will look at your application.`,
    herinneringCv2: (v: string) => `Hi ${v}, your CV is still missing from your application at EXTRA.`,
    herinneringCv3: (v: string) => `Hi ${v}, we haven't received your CV yet. Without a CV we'll close your application in a few days.`,
    cvAlleen: "I only need your CV, the rest of your application is complete.",
    cvAlleenVragen: "You've answered all the questions. I only need your CV.",
    afspraakHerinnering: (v: string, tijd: string, wie: string) => `Hi ${v}, tomorrow at ${tijd} you have your meeting with ${wie} at EXTRA, Herengracht 372. Does that still work?`,
    afspraakKeuzes: ["I'll be there", "Reschedule"],
    ikKom: "Great, see you tomorrow!",
    nogo: "Thanks for your interest in EXTRA! For our work you need to speak Dutch or English. A colleague will look at your application and let you know.",
    bellen: "Sure, a colleague from EXTRA will call you as soon as possible.",
  },
};

export function teksten(taal: JobTaal) {
  return T[taal];
}

// ─── Volgorde van de vragen (C4) ─────────────────────────────────────────────

/** De volgende vraag die Job moet stellen, of null als alles bekend is. */
export function volgendeOnderwerp(v: JobVelden, ctx: JobContext): Onderwerp | null {
  // Job 4: een vraag die na een paar pogingen onduidelijk bleef, staat als onbekend en komt niet terug.
  return openOnderwerpenOpVolgorde(v, ctx).find((o) => !v.onbekend?.includes(o)) ?? null;
}

/** Alle vragen die nog open staan, in de volgorde waarin Job ze stelt. */
export function openOnderwerpenOpVolgorde(v: JobVelden, ctx: JobContext): Onderwerp[] {
  const uit: Onderwerp[] = [];
  if (!v.ervaring) uit.push("ervaring");
  if (versie2(v)) {
    // Vraagversie 2: alleen de functievragen uit het profiel; geen hotels, restaurant of specialisatie meer.
    if (v.ervaring && volgendPunt(ctx, v)) uit.push("functievraag");
  } else if (isHotelPad(ctx)) {
    // Hotels: alleen een verduidelijking als de AI die nodig vond, dan hotels en sterren.
    if (v.ervaringNiveau !== "geen") {
      if (v.verduidelijking && v.functievraag === undefined) uit.push("functievraag");
      if (!v.hotels) uit.push("hotels");
      else if (!v.sterren && !v.geenHotel) uit.push("sterren");
      else if (v.geenHotel && v.restaurantWerk && !v.restaurantSoort) uit.push("restaurant");
    }
  } else if (v.functievraag === undefined && v.ervaringNiveau !== "geen" && FUNCTIEVRAAG[ctx.functie]) uit.push("functievraag");
  if (!versie2(v) && ctx.functie === "horecamedewerker" && v.specialisatieHint && !v.specialisatie) uit.push("specialisatie");
  if (ctx.nationalityZone === "NON_EU" && !v.werkautorisatie) uit.push("werkautorisatie");
  if (ctx.nationalityZone === "NON_EU" && v.werkautorisatie === "vrij" && v.geldigTot === undefined) uit.push("geldigheid");
  if (!v.diensten) uit.push("diensten");
  if (!v.werkgebied) uit.push("werkgebied");
  if (!v.werkmoment && !v.werkmomentTekst) uit.push("werkmoment");
  if (!v.startdatum && !v.startdatumTekst) uit.push("startdatum");
  if (!v.werkvorm) uit.push("werkvorm");
  if (!ctx.hasCv && !v.cvParaat) uit.push("cv");
  return uit;
}

export function vraag(onderwerp: Onderwerp, taal: JobTaal, ctx: JobContext, velden?: JobVelden): Uitgaand {
  const t = T[taal];
  switch (onderwerp) {
    case "ervaring": return { tekst: t.ervaring(ervaringWerkVoor(ctx, taal, velden)) };
    case "functievraag":
      if (versie2(velden)) {
        const pt = volgendPunt(ctx, velden!);
        if (pt) return puntVraag(pt, ctx, velden!.punten || {}, taal);
      }
      if (velden?.verduidelijking) return { tekst: velden.verduidelijking };
      if (ctx.functie === "horecamedewerker" && FESTIVAL.test(velden?.ervaring || "")) return { tekst: FUNCTIEVRAAG_FESTIVAL[taal] };
      return { tekst: FUNCTIEVRAAG[ctx.functie]?.[taal] ?? t.ervaring(ervaringWerk(ctx.functie, taal)) };
    case "specialisatie": return { tekst: t.specialisatie, keuzes: t.specialisatieKeuzes };
    case "werkautorisatie": return { tekst: t.werkautorisatie, keuzes: t.werkautorisatieKeuzes };
    case "geldigheid": return { tekst: t.geldigheid };
    case "diensten": return { tekst: t.diensten, keuzes: t.dienstenKeuzes };
    case "werkgebied": return { tekst: t.werkgebied, keuzes: t.werkgebiedKeuzes };
    case "hotels": return { tekst: restaurantGenoemd(velden?.ervaring || "") ? t.hotelsOfRestaurants : t.hotels };
    case "restaurant": return { tekst: t.restaurant, keuzes: t.restaurantKeuzes };
    case "sterren": return { tekst: t.sterren, keuzes: t.sterrenKeuzes };
    case "werkmoment": return { tekst: t.werkmoment, keuzes: t.werkmomentKeuzes };
    case "startdatum": return { tekst: t.startdatum, keuzes: t.startdatumKeuzes };
    case "werkvorm": return { tekst: t.werkvorm, keuzes: t.werkvormKeuzes };
    case "talen": return { tekst: t.talen };
    case "cv": return { tekst: t.cv, keuzes: t.cvKeuzes };
  }
}

/** Welke onderwerpen nog open staan (voor "Nog 3 vragen open" in Kandidaten). Het cv telt apart. */
export function openOnderwerpen(v: JobVelden, ctx: JobContext): { vragen: number; cv: boolean } {
  const kopie: JobVelden = { ...v };
  let vragen = 0;
  let cv = false;
  for (let i = 0; i < 12; i++) {
    const o = volgendeOnderwerp(kopie, ctx);
    if (!o) break;
    if (o === "cv") { cv = true; break; }
    vragen++;
    if (o === "ervaring") kopie.ervaring = "x";
    else if (o === "functievraag") { kopie.functievraag = "x"; kopie.functievragen = 99; delete kopie.puntGevraagd; }
    else if (o === "specialisatie") kopie.specialisatie = "nee";
    else if (o === "werkautorisatie") kopie.werkautorisatie = "vrij" as any;
    else if (o === "geldigheid") kopie.geldigTot = "x";
    else if (o === "diensten") kopie.diensten = "1-2";
    else if (o === "werkgebied") kopie.werkgebied = "x";
    else if (o === "hotels") kopie.hotels = "x";
    else if (o === "sterren") kopie.sterren = "4";
    else if (o === "restaurant") kopie.restaurantSoort = "x";
    else if (o === "werkmoment") kopie.werkmoment = "flexibel";
    else if (o === "startdatum") kopie.startdatum = "direct";
    else if (o === "werkvorm") kopie.werkvorm = "hoofdbaan";
    else if (o === "talen") kopie.talen = "x";
  }
  return { vragen, cv };
}

// ─── Wanneer moet een planner kijken? (C2, C4) ───────────────────────────────

/** Redenen waarom Job niet zelf mag inplannen. Leeg = alle criteria in orde. */
export function plannerRedenen(v: JobVelden, ctx: JobContext, twijfels: string[]): string[] {
  const r: string[] = [];
  if (ctx.nationalityZone === "NON_EU" && v.werkautorisatie && v.werkautorisatie !== "vrij") {
    const omschrijving = { twv: "TWV vereist", onbekend: "weet het niet", anders: "ander antwoord" }[v.werkautorisatie];
    r.push(`Werkautorisatie: ${omschrijving}. Controleren vóór het uitnodigen.`);
  }
  if (FUNCTIES_MET_ERVARING.includes(ctx.functie) && v.ervaringNiveau === "geen") {
    r.push(`Functie ${ctx.functie} vraagt ervaring en die ontbreekt.`);
  }
  // Vraagversie 2 (afspraken Max 25 nov 2026). Job wijst nooit af: een collega kijkt.
  if (versie2(v)) {
    const code = profielVoor(ctx, v.punten)?.code;
    const p = v.punten || {};
    const gevraagd = v.puntenGevraagd || [];
    if (code === "dinerloper") {
      // Drie borden en serveeretiquette zijn allebei vereist (gelijk aan de match).
      if (v.ervaringNiveau === "geen") r.push("Dinerloper vraagt relevante ervaring en die ontbreekt.");
      else if (p.drieBorden === "nee") r.push("Dinerloper: zegt zelf niet met drie borden tegelijk aan tafel te hebben uitgeserveerd.");
      else if (p.etiquette === "nee") r.push("Dinerloper: zegt zelf de serveeretiquette aan tafel niet te kennen.");
    }
    // Heftruck: zelf rijden is de relevante ervaring; een ontbrekend of verlopen certificaat is geen reden (besluit Max 25 nov).
    if (code === "heftruck" && (p.gereden === "geen" || v.ervaringNiveau === "geen")) r.push("Heftruck: zegt zelf nog niet op een heftruck of reachtruck te hebben gereden.");
    if (code === "host") {
      if (p.engels === "nee") r.push("Host: geeft aan gasten niet goed in het Engels te kunnen helpen.");
      else if (!p.engels && gevraagd.includes("engels")) r.push("Host: goed Engels is nog niet vastgesteld (open punt).");
    }
    // Besluit Max 25 nov 2026: goed Engels is de basis; geen Engels voor gastcontact, dan kijkt eerst een collega.
    if (code === "frontoffice" && p.engels === "nee") r.push("Front office: geeft aan gasten niet in het Engels te kunnen helpen; een uitnodiging ligt niet voor de hand.");
  }
  for (const t of twijfels) if (!r.includes(t)) r.push(t);
  return r;
}

// ─── Commando's ──────────────────────────────────────────────────────────────

export type Commando = "mens" | "english" | "nederlands" | "verzetten" | "bellen" | "ikkom" | "verder";

/**
 * Herkent de vaste woorden uit het ontwerp. Bij de vraag naar talen is
 * "Nederlands" of "Engels" een antwoord, geen verzoek om te wisselen.
 */
export function herkenCommando(tekst: string | null | undefined, onderwerp: Onderwerp | null = null, punt?: string | null): Commando | null {
  const s = (tekst || "").trim().toLowerCase().replace(/[.!?]+$/, "");
  if (!s) return null;
  // Bij een vraag over talen (ook de taalvraag van front office en host) is "Engels" of "Nederlands" een antwoord.
  const taalvraag = onderwerp === "talen" || (onderwerp === "functievraag" && !!punt && ["taal", "engels", "engelsCheck"].includes(punt));
  if (taalvraag && ["english", "engels", "nederlands", "dutch"].includes(s)) return null;
  if (["mens", "human", "collega", "medewerker", "een mens", "a human"].includes(s)) return "mens";
  if (["english", "engels", "in english", "english please"].includes(s)) return "english";
  if (["nederlands", "dutch", "in het nederlands"].includes(s)) return "nederlands";
  if (["verzetten", "reschedule", "ander moment", "another moment"].includes(s)) return "verzetten";
  if (["liever bellen", "bellen", "call me", "call me instead", "bel mij", "bel me"].includes(s)) return "bellen";
  if (["ik kom", "i'll be there", "ill be there", "ik kom!", "yes i'll be there"].includes(s)) return "ikkom";
  if (["verder", "continue", "ga verder", "doorgaan", "go on"].includes(s)) return "verder";
  return null;
}

/**
 * Agendaknop (JOB_WA_AGENDAKNOP, besluit Max 20 november 2026): de bevestiging in WhatsApp krijgt een
 * knop "Zet in agenda" in plaats van de lange link, en de knop Verzetten vervalt (typen kan nog).
 * In de testomgeving vanzelf aan, uit met =0; elders alleen met =1.
 */
export function agendaKnopAan(env: { [sleutel: string]: string | undefined; TESTOMGEVING?: string; JOB_WA_AGENDAKNOP?: string }): boolean {
  const w = env.JOB_WA_AGENDAKNOP;
  return w === "1" || (env.TESTOMGEVING === "1" && w !== "0");
}

/** De bevestiging van een afspraak in WhatsApp: met de agendaknop, of zoals voorheen met de link en de knop Verzetten. */
export function bevestigingWhatsapp(tekst: string, agendaLink: string, taal: JobTaal, knop: boolean): Uitgaand {
  const t = T[taal];
  return knop
    ? { tekst: `${tekst}\n\n${t.verzettenTyp}`, link: { tekst: t.agendaKnop, url: agendaLink } }
    : { tekst: `${tekst}\n\n${t.agendaWa(agendaLink)}`, keuzes: [t.verzettenKnop] };
}

// ─── Het gesprek ─────────────────────────────────────────────────────────────

export function nieuweState(taal: JobTaal, nu: Date): JobState {
  return {
    taal,
    status: "bezig",
    velden: {},
    laatsteOnderwerp: null,
    twijfels: [],
    herinneringen: 0,
    herinneringAt: null,
    laatsteInkomendAt: null,
    laatsteActiviteitAt: nu.toISOString(),
  };
}

/** Het eerste bericht van Job, plus de eerste vraag. */
export function start(ctx: JobContext, taal: JobTaal, nu: Date): Resultaat {
  const state = nieuweState(taal, nu);
  if (ctx.vraagversie2) state.velden.vraagversie = 2;
  const t = T[taal];
  const onderwerp = volgendeOnderwerp(state.velden, ctx)!;
  state.laatsteOnderwerp = onderwerp;
  return {
    state,
    berichten: [
      { tekst: ctx.meerFuncties ? t.welkomAlgemeen(ctx.voornaam) : t.welkom(ctx.voornaam, ctx.functieNaam?.[taal] ?? functieLabel(ctx.functie, taal)) },
      vraag(onderwerp, taal, ctx, state.velden),
    ],
    acties: [],
  };
}

/** Wat de AI (of de reserve-lezer) uit één antwoord haalde. */
export interface Lezing {
  velden: JobVelden;
  /** Taal waarin de kandidaat schreef. */
  taal: JobTaal | "anders" | null;
  /** Job twijfelt aan dit antwoord: reden voor de planner. */
  twijfel: string | null;
  /** Korte bevestiging in de taal van het gesprek, hooguit één zin. Mag leeg. */
  ack: string;
  /** Alleen na de ervaringsvraag: een vervolgvraag die past bij waar de kandidaat werkte. */
  vervolgvraag?: string;
  /**
   * Fase 2, begrijpen: een vervolgvraag die logisch aansluit op het antwoord, om een invulveld
   * goed te krijgen (bijvoorbeeld bij een kok die alleen afwaservaring noemt).
   */
  doorvraag?: { tekst: string; voor: Onderwerp };
  /** Fase 2: vragen die door dit antwoord niet meer van toepassing zijn (zoals sterren zonder hotelervaring). */
  nvt?: Onderwerp[];
  /** Job 4: het bericht is geen antwoord op de vraag (een vraag, klacht of onduidelijk): niets invullen, de vraag blijft open. */
  geenAntwoord?: boolean;
  /** Job 4: de kandidaat verbetert of vult iets eerder gezegds aan (met citaat). */
  correctie?: boolean;
  /** Waar de lezing vandaan komt: "ai" als het model het bericht las (dan slaan de regels geen ruwe tekst op). */
  bron?: "ai" | "regels";
  /** Het bericht is (ook) een eigen vraag van de kandidaat; dat telt niet als poging. */
  eigenVraag?: boolean;
}

/** Velden waar Job op mag doorvragen, en welke vragen door een antwoord kunnen vervallen. */
export const DOORVRAAG_VOOR: Onderwerp[] = ["ervaring", "functievraag", "hotels", "sterren", "restaurant", "werkgebied", "werkmoment", "startdatum", "werkvorm", "diensten"];
export const KAN_VERVALLEN: Onderwerp[] = ["hotels", "sterren", "restaurant", "functievraag", "specialisatie"];
/** Hoogstens zoveel doorvragen per veld en in totaal: het gesprek wordt nooit eindeloos. */
export const MAX_DOORVRAGEN_PER_VELD = 2;
export const MAX_DOORVRAGEN_TOTAAL = 5;

/**
 * Velden die alleen als antwoord op hun eigen vraag mogen tellen. Een AI-lezing die bij een
 * ander antwoord toch werkautorisatie, een geldigheid of "geen ervaring" invult (gezien bij "Drinken inschenken"
 * en bij "Ik heb nog niet in een hotel gewerkt"),
 * mag het gesprek nooit naar vragen over een verblijfsdocument sturen.
 */
export function alleenBijEigenVraag(v: JobVelden, vorig: Onderwerp | null, ctx: JobContext, bekend: JobVelden = {}, correctie = false): JobVelden {
  const uit: JobVelden = { ...v };
  // Job 4: een correctie of aanvulling met citaat (gecontroleerd in jobBeurt.ts) mag de ervaring wel bijwerken.
  if (correctie && vorig !== "ervaring" && uit.ervaring) {
    if (ctx.nationalityZone !== "NON_EU") { delete uit.werkautorisatie; delete uit.geldigTot; }
    if (vorig !== "specialisatie") delete uit.specialisatie;
    if (vorig !== "cv") delete uit.cvParaat;
    return uit;
  }
  // De ervaring komt uit de ervaringsvraag. Een later antwoord ("ik heb nog niet in een hotel
  // gewerkt" bij de hotelvraag) overschrijft die niet en maakt er nooit "geen ervaring" van.
  if (vorig !== "ervaring") {
    delete uit.ervaringNiveau;
    if (bekend.ervaring) delete uit.ervaring;
  }
  if (ctx.nationalityZone !== "NON_EU") { delete uit.werkautorisatie; delete uit.geldigTot; }
  else if (vorig !== "werkautorisatie" && vorig !== "geldigheid") delete uit.geldigTot;
  if (vorig !== "specialisatie") delete uit.specialisatie;
  if (vorig !== "cv") delete uit.cvParaat;
  return uit;
}

const OVER_HOTEL = /\b(hotels?|hostels?|resorts?)\b/i;
const ONTKENNING = /\b(niet|nooit|geen|not|never|no|haven'?t|hasn'?t)\b/i;

/**
 * Een tweede antwoord bij de ervaring (na een doorvraag of verduidelijking). De ervaring
 * uit het eerste antwoord ("9 jaar keukenervaring") blijft staan:
 * - Gaat het antwoord over hotels ("ik heb nog niet in een hotel gewerkt"), dan is het
 *   hotelinformatie: ervaring en ervaringsniveau blijven onaangeroerd.
 * - Anders komt het antwoord erbij in plaats van eroverheen.
 * - Het niveau "ervaren" gaat niet stilletjes omlaag; wijkt het af, dan een twijfel voor de beoordelaar.
 */
export function vervolgOpErvaring(nieuw: JobVelden, bekend: JobVelden, vorig: Onderwerp | null, tekst: string, correctie = false): { velden: JobVelden; twijfel?: string } {
  if (vorig !== "ervaring") return { velden: nieuw };
  // Een correctie vervangt de eerdere samenvatting: de oude aanname mag nergens blijven staan.
  if (correctie && bekend.ervaring && nieuw.ervaring) return { velden: nieuw };
  if (!bekend.ervaring) {
    // Eerste antwoord "ik heb nog niet in een hotel gewerkt": dat is hotelinformatie, geen "geen ervaring".
    // Zonder ander werk in het antwoord blijft de ervaring open, zodat Job er (anders verwoord) naar vraagt.
    if (nieuw.ervaringNiveau === "geen" && OVER_HOTEL.test(tekst) && ONTKENNING.test(tekst) && !/\bgeen ervaring\b|no experience/i.test(tekst)) {
      const uit: JobVelden = { ...nieuw };
      delete uit.ervaringNiveau;
      if (!ANDER_WERK.test(tekst)) delete uit.ervaring;
      if (!uit.hotels) uit.hotels = "nog niet in een hotel gewerkt";
      uit.geenHotel = true;
      return { velden: uit };
    }
    return { velden: nieuw };
  }
  const uit: JobVelden = { ...nieuw };
  if (OVER_HOTEL.test(tekst)) {
    delete uit.ervaring;
    delete uit.ervaringNiveau;
    if (ONTKENNING.test(tekst)) { if (!bekend.hotels || bekend.hotels === "-") uit.hotels = "nog niet in een hotel gewerkt"; uit.geenHotel = true; }
    else if (!bekend.hotels) uit.hotels = tekst.trim().slice(0, 300);
    return { velden: uit };
  }
  if (uit.ervaring) {
    const oud = bekend.ervaring.trim();
    const nw = uit.ervaring.trim();
    // De AI vat vaak alles samen (oud plus nieuw): dan die samenvatting; anders erbij.
    uit.ervaring = nw.toLowerCase().includes(oud.toLowerCase()) ? nw.slice(0, 2000)
      : oud.toLowerCase().includes(nw.toLowerCase()) ? oud
      : `${oud.replace(/[.\s]+$/, "")}. ${nw}`.slice(0, 2000);
  }
  let twijfel: string | undefined;
  if (bekend.ervaringNiveau === "ervaren" && uit.ervaringNiveau && uit.ervaringNiveau !== "ervaren") {
    twijfel = `Vervolgantwoord over ervaring wijkt af van het eerste antwoord: "${tekst.trim().replace(/\s+/g, " ").slice(0, 120)}"`;
    delete uit.ervaringNiveau;
  }
  return { velden: uit, twijfel };
}

/**
 * Telt "geen ervaring" echt? Niet als de opgeslagen ervaring alleen zegt dat iemand nog niet
 * in een hotel werkte (oudere gesprekken van vóór de fix in vervolgOpErvaring).
 */
export function geenErvaringTelt(v: Pick<JobVelden, "ervaringNiveau" | "ervaring"> | null | undefined): boolean {
  if (v?.ervaringNiveau !== "geen") return false;
  const t = String(v.ervaring || "");
  return !(OVER_HOTEL.test(t) && ONTKENNING.test(t) && !/\bgeen ervaring\b|no experience/i.test(t));
}

/** Antwoord op de hotelvraag dat zegt: nog niet in een hotel gewerkt. */
const GEEN_HOTEL = /^\s*(nee|no|nope|geen|nooit|never|nergens)\b|nog (niet|nooit)|niet in (een )?hotel|geen hotel|nooit in (een )?hotel|not in a hotel|no hotels?\b|never (worked )?in a hotel|haven'?t worked in a hotel|not yet/i;

/** Alleen ander werk genoemd (restaurant, café, catering...) en geen hotel. */
const ANDER_WERK = /\b(restaurants?|caf[eé]s?|eetcaf[eé]|brasserie|bistro|bar|bars|catering|cateraar|lunchroom|kantine|strandtent|snackbar|pizzeria|festivals?|evenementen|events?|zzp|zelfstandig|kantoren|ziekenhuis|zorg|winkel|supermarkt)\b/i;
/** Fase 2: een vraag die door het antwoord niet meer van toepassing is. */
export function vervalt(v: JobVelden, o: Onderwerp): void {
  if (!KAN_VERVALLEN.includes(o)) return;
  if (o === "hotels" || o === "sterren") { if (!v.hotels) v.hotels = "nog niet in een hotel gewerkt"; v.geenHotel = true; }
  if (o === "restaurant" && !v.restaurantSoort) v.restaurantSoort = "-";
  if (o === "functievraag" && v.functievraag === undefined) v.functievraag = "-";
  if (o === "specialisatie") delete v.specialisatieHint;
}

/** Noemt de tekst restaurantwerk (en geen hotel)? */
export function restaurantGenoemd(tekst: string): boolean {
  // Een hotelschool of hotelopleiding is geen hotel: alleen het woord hotel zelf telt.
  return /\b(restaurants?|brasserie|bistro|eetcaf[eé]|pizzeria|trattoria|strandtent|strand|caf[eé]s?|bar|bars|catering|lunchroom)\b/i.test(tekst) && !/\b(hotels?|hostels?|resorts?)\b/i.test(tekst);
}
/** Zegt het antwoord op de hotelvraag dat iemand (nog) niet in een hotel werkte? */
export function geenHotelervaring(tekst: string): boolean {
  if (GEEN_HOTEL.test(tekst)) return true;
  return ANDER_WERK.test(tekst) && !/hotel|hostel|resort/i.test(tekst);
}

/** "Ik wil het leren": een wens, geen ervaring. */
/** Noemt het bericht zelf ervaring (een duur, "al ... gedaan", "meer leren")? */
const HEEFT_ERVARING = /\b(\d+|een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|half|halve|paar|anderhalf|one|two|three|four|five|six|a few|several)\s+(jaar|jaren|maand|maanden|zomer|zomers|seizoen|seizoenen|years?|months?|summers?|seasons?)\b|\b(al jaren|al een tijd|doe al|maak al|werk al|heb al|ik werkte|ik heb .{0,40}gewerkt|worked|i have been|i've been|meer leren|verder leren|learn more)\b/i;
const WIL_LEREN = /\b(wil|zou graag|wil graag|ga graag)\b.{0,30}\b(leren|proberen)\b|\b(want to|would like to|i'?d like to)\b.{0,30}\b(learn|try)\b/i;
/** Zegt de kandidaat er zelf uitdrukkelijk bij dat hij het nog nooit deed? */
const EXPLICIET_GEEN = /\b(nog nooit|nooit gedaan|geen ervaring|nog niet gedaan|never (done|worked)|no experience)\b/i;

/** Lijkt een bericht op een antwoord? Geen vraag, groet, klacht of verwijzing ("dat zei ik toch"). Voor de regels zonder AI. */
export function lijktAntwoord(tekst: string): boolean {
  const t = tekst.trim();
  if (!t || t.includes("?")) return false;
  if (/^(wat|waar|wanneer|hoe|waarom|wie|kan ik|mag ik|moet ik|what|where|when|how|why|who|can i|do i)\b/i.test(t)) return false;
  // Een vraag zonder vraagteken ("Ik ben benieuwd naar het uurloon") of een onderwerp uit de kennisbank (loon, contract,
  // reiskosten) is geen antwoord op een functievraag.
  if (/\b(benieuwd|vraag me af|wil (graag )?weten|zou graag weten|i wonder|curious|want to know)\b/i.test(t)) return false;
  if (/\b(verdien|verdienen|uurloon|loon|salaris|reiskosten|pay|salary|wage|earn)\b/i.test(t)) return false;
  if (/^(hoi|hallo|hey|hi|hello|dag)\b[!.,]*$/i.test(t)) return false;
  if (/\b(zei ik toch|zeg ik net|heb ik (toch )?(net|al) gezegd|already (told|said)|i just said)\b/i.test(t)) return false;
  return true;
}

/** Geen antwoord maar verwarring: Job stelt dezelfde vraag opnieuw. */
const VERWARD = /^\s*(\?+|huh\?*|hè\?*|wat bedoel je\?*|wat\?+|sorry\?+|what do you mean\?*|what\?+)\s*$/i;

const BARWERK = /\b(bar(man|mannen|vrouw|keeper|tender|tenders|medewerker|werk|dienst)|bartend(er|ing)?|achter de bar|behind the bar)\b/i;
/** Bediening en bar: noemt de kandidaat zelf barwerk, dan is de functievraag overbodig. */
export function barwerkDuidelijk(tekst: string, ctx: JobContext): boolean {
  return ctx.functie === "horecamedewerker" && !isHotelPad(ctx) && BARWERK.test(tekst);
}

function samenvoegen(oud: JobVelden, nieuw: JobVelden): JobVelden {
  const uit: JobVelden = { ...oud };
  for (const [k, w] of Object.entries(nieuw) as [keyof JobVelden, any][]) {
    if (w === undefined || w === null || w === "") continue;
    // Punten en hun citaten komen erbij, ze vervangen de eerdere niet in hun geheel.
    if (k === "punten" || k === "puntBewijs") { (uit as any)[k] = { ...((oud as any)[k] || {}), ...w }; continue; }
    // Wat de kandidaat zelf al eerder vertelde, overschrijft Job niet met een afleiding.
    if (k === "specialisatieHint" && oud.specialisatie) continue;
    (uit as any)[k] = w;
  }
  // Een knop en eigen woorden over hetzelfde sluiten elkaar uit; de nieuwste telt. Zo ziet niemand nog "Flexibel"
  // als de kandidaat daarna zegt dat het toch alleen 's avonds kan.
  if (nieuw.werkmomentTekst && !nieuw.werkmoment) delete uit.werkmoment;
  if (nieuw.werkmoment && !nieuw.werkmomentTekst) delete uit.werkmomentTekst;
  if (nieuw.startdatumTekst && !nieuw.startdatum) delete uit.startdatum;
  if (nieuw.startdatum && !nieuw.startdatumTekst) delete uit.startdatumTekst;
  return uit;
}

/**
 * Verwerkt één bericht van de kandidaat. `lezing` is null als het bericht een
 * commando was of er geen tekst is (bijvoorbeeld alleen een bijlage).
 */
/**
 * Verwerkt één antwoord. Een korte reactie van Job ("Twee jaar achter de bar,
 * top.") komt in hetzelfde bericht als de vraag erna, zodat het gesprek niet
 * uit losse bevestigingen bestaat.
 */
export function verwerk(
  vorige: JobState,
  ctx: JobContext,
  invoer: { tekst?: string | null; cvOntvangen?: boolean },
  lezing: Lezing | null,
  nu: Date,
): Resultaat {
  const r = verwerkLos(vorige, ctx, invoer, lezing, nu);
  const uit: Uitgaand[] = [];
  for (let i = 0; i < r.berichten.length; i++) {
    const b = r.berichten[i];
    const volgende = r.berichten[i + 1];
    if (b.reactie && volgende) {
      r.berichten[i + 1] = { ...volgende, tekst: `${b.tekst} ${volgende.tekst}` };
      continue;
    }
    const { reactie: _r, ...rest } = b;
    uit.push(rest);
  }
  return { ...r, berichten: uit };
}

/** Welke keuze (index) het antwoord is, ongeacht hoofdletters en leestekens; anders -1. */
function welkeKeuze(tekst: string | null | undefined, keuzes: string[]): number {
  const n = (x: string) => x.trim().toLowerCase().replace(/[.!?,]+/g, "").replace(/\s+/g, " ");
  const s = n(tekst || "");
  return s ? keuzes.findIndex((k) => n(k) === s) : -1;
}

const WIL_VERDER = /^(ja|yes|yep|jazeker|graag|ja graag|ok|oke|oké|okay|prima|goed|verder|ga verder|doorgaan|continue|go on|start|opnieuw|weer verder)\b/i;
/** Een duidelijke wens midden in een zin ("Sorry, was druk. Ik wil toch verder"). */
const WIL_VERDER_ZIN = /\b(ik wil (toch |graag |nog )*(verder|door|doorgaan)|toch verder|wil (graag )?verder|ga (graag )?verder|i (still )?want to continue|i'?d like to continue|let'?s continue|continue after all|still interested|(toch|nog)( wel| steeds| altijd)* interesse|heb (toch |nog |wel )*interesse)\b/i;
const WIL_NIET = /^(nee|no|nope|nee dank( je| u)?|no thanks|niet meer|laat maar|stop)\b/i;

/**
 * Na STOP schrijft de kandidaat zelf (Job 3.0, hoofdstuk 7):
 * - antwoord op de knoppen "Ja, verder" of "Nee";
 * - een antwoord op de open vraag of een duidelijke wens: verder waar het was,
 *   automatische herinneringen blijven uit;
 * - iets anders: Job reageert en vraagt of de kandidaat verder wil, maar hervat niets.
 * Geeft null als het gesprek gewoon verder moet (het antwoord wordt dan normaal verwerkt).
 */
function naStop(state: JobState, ctx: JobContext, tekst: string | null | undefined, lezing: Lezing | null): Resultaat | null {
  const t = T[state.taal];
  const s = (tekst || "").trim();
  const knop = welkeKeuze(s, [...T.nl.welkomTerugKeuzes, ...T.en.welkomTerugKeuzes]);
  const hervat = () => {
    state.status = "bezig";
    state.velden.herinneringenUit = true;
  };
  const wilVerder = knop === 0 || knop === 2 || (knop < 0 && ((WIL_VERDER.test(s) && s.split(/\s+/).length <= 4) || WIL_VERDER_ZIN.test(s)));
  const antwoord = knop < 0 && beantwoordtOpenVraag(state, ctx, lezing, s);
  if (knop === 1 || knop === 3 || (knop < 0 && WIL_NIET.test(s) && !wilVerder && !antwoord)) {
    return { state, berichten: [{ tekst: t.blijftGestopt }], acties: [] };
  }
  if (wilVerder) {
    hervat();
    const onderwerp = state.laatsteOnderwerp || volgendeOnderwerp(state.velden, ctx);
    // Alle vragen waren al beantwoord: verder via de gewone stap (cv of planner).
    if (!onderwerp) return null;
    state.laatsteOnderwerp = onderwerp;
    return { state, berichten: [{ tekst: t.welkomTerugKort, reactie: true }, vraag(onderwerp, state.taal, ctx, state.velden)], acties: [{ soort: "hervat" }] };
  }
  if (antwoord) {
    hervat();
    return null;
  }
  return { state, berichten: [{ tekst: t.welkomTerug, keuzes: t.welkomTerugKeuzes }], acties: [] };
}

const GROET_OF_VRAAG = /^(hallo|hoi|hey|hi|hello|dag|goedemorgen|goedemiddag|goedenavond|good (morning|afternoon|evening)|wie is dit|who is this)\b|\?\s*$/i;

/** Vult deze lezing de vraag die openstond toen de kandidaat STOP stuurde? */
function beantwoordtOpenVraag(state: JobState, ctx: JobContext, lezing: Lezing | null, tekst?: string | null): boolean {
  if (!lezing || !state.laatsteOnderwerp || lezing.twijfel) return false;
  // Een groet of een eigen vraag is geen antwoord, ook al neemt een open vraag (zoals hotels) elke tekst aan.
  if (GROET_OF_VRAAG.test((tekst || "").trim())) return false;
  if (!Object.keys(lezing.velden || {}).length) return false;
  const na = volgendeOnderwerp(samenvoegen(state.velden, lezing.velden), ctx);
  return na !== state.laatsteOnderwerp;
}

/**
 * Een bestand kwam binnen terwijl Job nog vragen stelde (Job 3.0, fase 1): het
 * telt niet vanzelf als cv. Job vraagt het één keer; het antwoord verwerkt verwerk().
 */
export function bestandTijdensVragen(vorige: JobState, bijlage: string, nu: Date): Resultaat {
  const state: JobState = {
    ...vorige,
    velden: { ...vorige.velden, bestandVraag: bijlage },
    laatsteInkomendAt: nu.toISOString(),
    laatsteActiviteitAt: nu.toISOString(),
    herinneringen: 0,
    herinneringAt: null,
  };
  if (state.status === "geen_reactie") state.status = "bezig";
  const t = T[state.taal];
  return { state, berichten: [{ tekst: t.bestandVraag, keuzes: t.bestandKeuzes }], acties: [] };
}

/** Een spraakbericht: Job kan het niet beluisteren en vraagt om te typen; de open vraag blijft staan. */
export function spraakBericht(vorige: JobState, nu: Date): Resultaat {
  const state: JobState = { ...vorige, laatsteInkomendAt: nu.toISOString(), laatsteActiviteitAt: nu.toISOString(), herinneringen: 0, herinneringAt: null };
  if (state.status === "geen_reactie") state.status = "bezig";
  return { state, berichten: [{ tekst: T[state.taal].spraak }], acties: [] };
}

function verwerkLos(
  vorige: JobState,
  ctx: JobContext,
  invoer: { tekst?: string | null; cvOntvangen?: boolean },
  lezing: Lezing | null,
  nu: Date,
): Resultaat {
  const state: JobState = {
    ...vorige,
    velden: { ...vorige.velden },
    twijfels: [...vorige.twijfels],
    laatsteInkomendAt: nu.toISOString(),
    laatsteActiviteitAt: nu.toISOString(),
    herinneringen: 0,
    herinneringAt: null,
  };
  const berichten: Uitgaand[] = [];
  const acties: Actie[] = [];
  const t = () => T[state.taal];

  if (state.status === "gestopt" && ctx.stopV3) {
    const na = naStop(state, ctx, invoer.tekst, lezing);
    if (na) return na;
    if (state.status !== "gestopt") acties.push({ soort: "hervat" });
  } else if (state.status === "gestopt") {
    // Oud gedrag (schakelaar uit): wie na STOP weer schrijft, gaat verder waar hij was.
    state.status = "bezig";
  }

  // Een bestand kwam tijdens de vragen binnen en Job vroeg of het het cv is.
  if (state.velden.bestandVraag) {
    const bijlage = state.velden.bestandVraag;
    delete state.velden.bestandVraag;
    const keuze = welkeKeuze(invoer.tekst, [...T.nl.bestandKeuzes, ...T.en.bestandKeuzes]);
    if (keuze === 0 || keuze === 2) {
      acties.push({ soort: "cv_bevestigd", bijlage });
      ctx = { ...ctx, hasCv: true };
      berichten.push({ tekst: t().cvBinnenKort, reactie: true });
      lezing = null;
    } else if (keuze === 1 || keuze === 3) {
      lezing = null;
    } else {
      const noot = "Kandidaat stuurde tijdens de vragen een bestand en zei niet of het het cv is.";
      if (!state.twijfels.includes(noot)) state.twijfels.push(noot);
    }
  }

  const commando = herkenCommando(invoer.tekst, vorige.laatsteOnderwerp, vorige.velden.puntGevraagd);

  // Taal wisselen
  if (commando === "english" || commando === "nederlands") {
    state.taal = commando === "english" ? "en" : "nl";
    berichten.push({ tekst: commando === "english" ? T.en.wisselNl : T.nl.wisselNl });
    if (state.status === "bezig" && state.laatsteOnderwerp) berichten.push(vraag(state.laatsteOnderwerp, state.taal, ctx, state.velden));
    return { state, berichten, acties };
  }

  // Een collega
  if (commando === "mens" || commando === "bellen") {
    const reden = commando === "mens" ? "Kandidaat vroeg om een collega (MENS)." : "Kandidaat wil liever gebeld worden.";
    if (state.status !== "gepland") state.status = "planner";
    if (!state.twijfels.includes(reden)) state.twijfels.push(reden);
    berichten.push({ tekst: commando === "mens" ? t().mens : t().bellen });
    acties.push({ soort: "planner", reden });
    return { state, berichten, acties };
  }

  // "Verder" (knop uit de herinnering): stel de openstaande vraag opnieuw.
  if (commando === "verder") {
    if (state.status === "geen_reactie") state.status = "bezig";
    if ((state.status === "bezig" || state.status === "wacht_cv") && state.laatsteOnderwerp) {
      berichten.push(vraag(state.laatsteOnderwerp, state.taal, ctx, state.velden));
      return { state, berichten, acties };
    }
  }

  // Na het plannen
  if (state.status === "gepland") {
    if (commando === "verzetten") {
      state.status = "plannen";
      state.herinneringen = 0;
      state.herinneringAt = null;
      berichten.push({ tekst: t().verzetten, planning: true });
      acties.push({ soort: "verzetten" });
    } else if (commando === "ikkom") {
      berichten.push({ tekst: t().ikKom });
      acties.push({ soort: "bevestigd" });
    } else {
      // Geen vrije chat na het plannen: kort de stand van zaken.
      const a = ctx.afspraak;
      berichten.push({ tekst: a ? t().alGepland(a.dag, a.tijd) : t().wachtPlanner });
    }
    return { state, berichten, acties };
  }

  // Antwoord op een cv-vraag (fase 4): bewaren, het cv opnieuw lezen met de aanvulling.
  if (state.velden.cvVraag && invoer.tekst && !invoer.cvOntvangen) {
    const open = state.velden.cvVraag;
    if (VERWARD.test(invoer.tekst)) { berichten.push({ tekst: open.tekst }); return { state, berichten, acties }; }
    state.velden.cvVragen = (state.velden.cvVragen || []).map((v) => (v.soort === open.soort && v.antwoord === undefined ? { ...v, antwoord: invoer.tekst!.trim().slice(0, 500) } : v));
    delete state.velden.cvVraag;
    berichten.push({ tekst: t().cvVraagDank });
    acties.push({ soort: "profiel", velden: state.velden });
    acties.push({ soort: "cv_aanvulling" });
    return { state, berichten, acties };
  }

  if (state.status === "planner") {
    berichten.push({ tekst: t().wachtPlanner });
    return { state, berichten, acties };
  }
  if (state.status === "cv_controle" && !invoer.cvOntvangen) {
    berichten.push({ tekst: t().cvControleWacht });
    return { state, berichten, acties };
  }
  if (state.status === "plannen" && !invoer.cvOntvangen) {
    berichten.push({ tekst: t().plannenNogmaals, planning: true });
    return { state, berichten, acties };
  }
  if (state.status === "geen_reactie") state.status = "bezig";

  // Cv binnen
  if (invoer.cvOntvangen) {
    ctx = { ...ctx, hasCv: true };
  }

  // Antwoord uitlezen
  const vorigOnderwerp = state.laatsteOnderwerp;
  if (lezing) {
    // Taal (shared/jobTaal.ts): wisselen bij een duidelijke zin in de andere taal, hooguit één keer
    // automatisch; een knop, een kort antwoord, een naam of een getal wisselt nooit.
    const antwoord = (invoer.tekst || "").trim().toLowerCase();
    const keuzes = vorigOnderwerp ? (["nl", "en"] as const).flatMap((tl) => vraag(vorigOnderwerp, tl, ctx, state.velden).keuzes || []).map((k) => k.toLowerCase()) : [];
    const wissel = taalWissel({ huidig: state.taal, tekst: invoer.tekst || "", aiTaal: lezing.taal, keuze: keuzes.includes(antwoord), wissels: state.velden.taalWissels || 0, andereTaal: state.velden.andereTaal || 0 });
    if (wissel.soort === "wissel") {
      state.taal = wissel.taal;
      state.velden.taalWissels = (state.velden.taalWissels || 0) + 1;
      // De korte reactie van de AI stond nog in de oude taal.
      lezing = { ...lezing, ack: "" };
    }
    if (wissel.soort === "andere_taal") {
      state.velden.andereTaal = wissel.keer;
      if (wissel.keer === 1) {
        // Eerste keer een andere taal: in het Engels uitleggen en de vraag opnieuw, niets invullen.
        state.taal = "en";
        berichten.push({ tekst: T.en.alleenNlEn });
        if (vorigOnderwerp) berichten.push(vraag(vorigOnderwerp, "en", ctx, state.velden));
        return { state, berichten, acties };
      }
      // Blijft iemand in een andere taal schrijven: de bestaande regel (geen Nederlands en geen Engels).
      lezing = { ...lezing, taal: "anders", velden: { ...lezing.velden, nlOfEn: false } };
    }
    const oudeAutorisatie = state.velden.werkautorisatie;
    // Een no-go op taal alleen als het antwoord zelf geen Nederlands of Engels is
    // en echt tekst bevat: "1" of "Tot 25 km" mag nooit tot een afwijzing leiden.
    const letters = (invoer.tekst || "").replace(/[^A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u06FF\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/g, "").length;
    if (lezing.velden.nlOfEn === false && (lezing.taal !== "anders" || letters < 6)) {
      const { nlOfEn: _weg, ...rest } = lezing.velden;
      lezing = { ...lezing, velden: rest };
    }
    // Een "?" of "wat bedoel je" is geen antwoord: niets invullen, dezelfde vraag komt terug.
    const verward = VERWARD.test(invoer.tekst || "") || !!lezing.geenAntwoord;
    lezing = verward ? { ...lezing, velden: {}, ack: "", vervolgvraag: undefined } : { ...lezing, velden: alleenBijEigenVraag(lezing.velden, vorigOnderwerp, ctx, state.velden, !!lezing.correctie) };
    if (!verward) {
      const vo = vervolgOpErvaring(lezing.velden, state.velden, vorigOnderwerp, invoer.tekst || "", !!lezing.correctie);
      lezing = { ...lezing, velden: vo.velden };
      if (vo.twijfel && !state.twijfels.includes(vo.twijfel)) state.twijfels.push(vo.twijfel);
    }
    // Vraagversie 2: "ik wil het leren" zegt niets over ervaring. Ook als het model "geen ervaring" las, blijft het
    // onbekend en vraagt Job ernaar (bij housekeeping: "Heb je al eens hotelkamers schoongemaakt?").
    // Alleen als het bericht geen ervaring noemt: "Ik maak al twee jaar hotelkamers schoon en wil meer leren" is ervaring.
    const ervaringGenoemd = HEEFT_ERVARING.test(invoer.tekst || "") || ["starter", "ervaren"].includes(String(lezing.velden.ervaringNiveau || ""));
    if (versie2(state.velden) && !verward && vorigOnderwerp === "ervaring" && WIL_LEREN.test(invoer.tekst || "") && !EXPLICIET_GEEN.test(invoer.tekst || "") && !ervaringGenoemd) {
      state.velden.wilLeren = true;
      if (lezing.velden.ervaringNiveau === "geen") { const { ervaringNiveau: _g, ...rest } = lezing.velden; lezing = { ...lezing, velden: rest }; }
      // De samenvatting van het model ("nog geen ervaring, wil het leren") gaat naar de planner en de cv-analyse;
      // daarom staat er wat de kandidaat zei, met erbij dat de ervaring nog onbekend is.
      const gezegd = (invoer.tekst || "").trim().replace(/\s+/g, " ").slice(0, 200);
      lezing = { ...lezing, velden: { ...lezing.velden, ervaring: `Wil het werk leren; ervaring nog onbekend ("${gezegd}")` } };
    }
    // Vraagversie 2: alleen punten die bij het profiel horen, met een toegestane waarde.
    const tegengesproken: string[] = [];
    if (versie2(state.velden)) {
      const ruw = lezing.velden.punten;
      const punten = verward ? {} : geldigePunten(ctx, state.velden.punten || {}, ruw);
      const bewijs: Record<string, string> = {};
      // Een gelezen waarde die het bericht duidelijk tegenspreekt (Engels ja bij "Engels lukt nog niet"), komt niet in het
      // dossier: het punt blijft open en de planner ziet de letterlijke zin. Geldt ook als het model zich vergist.
      for (const k of Object.keys(punten)) {
        const zin = tegenspraak(k, punten[k], invoer.tekst || "");
        if (!zin) continue;
        const regel = tegenspraakRegel(k, punten[k], zin);
        if (!state.twijfels.includes(regel)) state.twijfels.push(regel);
        tegengesproken.push(k);
        delete punten[k];
      }
      // Ook wat eerder is opgeslagen: spreekt dit bericht het duidelijk tegen (een correctie die het model miste),
      // dan staat de oude waarde niet langer als feit in het dossier, de samenvatting of op de kaart.
      // Alleen bij een correctie of bij de vraag over dat punt: een terloopse vermelding heropent niets.
      const opgeslagen = { ...(state.velden.punten || {}) };
      const herzien = !!lezing.correctie || /\b(sorry|ik bedoel(de)?|eigenlijk|toch niet|toch wel|correctie|klopt niet|i mean|actually|correction)\b/i.test(invoer.tekst || "");
      const bijPunt: Record<string, string[]> = { taal: ["engels", "nederlands"], engelsCheck: ["engels"], drieBorden: ["drieBorden"], gereden: ["gereden"], certificaat: ["certHeftruck", "certReachtruck"] };
      const nuGevraagd = vorigOnderwerp === "functievraag" ? bijPunt[state.velden.puntGevraagd || ""] || [] : [];
      let heropend = false;
      for (const [k, oud] of Object.entries(opgeslagen)) {
        if (k in punten || tegengesproken.includes(k) || !(herzien || nuGevraagd.includes(k))) continue;
        const zin = tegenspraak(k, oud, invoer.tekst || "");
        if (!zin) continue;
        const regel = tegenspraakRegel(k, oud, zin, true);
        if (!state.twijfels.includes(regel)) state.twijfels.push(regel);
        tegengesproken.push(k);
        delete opgeslagen[k];
        heropend = true;
        if (state.velden.puntBewijs) { const { [k]: _weg, ...rest } = state.velden.puntBewijs; state.velden.puntBewijs = rest; }
      }
      if (heropend) state.velden.punten = opgeslagen;
      for (const k of Object.keys(punten)) if (lezing.velden.puntBewijs?.[k]) bewijs[k] = lezing.velden.puntBewijs[k];
      // Een vrije tekst (systeem, taken) moet uit het citaat volgen. Zegt de kandidaat "Wij gebruikten Mews" en
      // schrijft het model Opera, dan komen de woorden van de kandidaat in het dossier, niet die van het model.
      const profielNu = profielVoor(ctx, { ...(state.velden.punten || {}), ...punten });
      for (const k of Object.keys(punten)) {
        const pt = profielNu?.punten.find((x) => x.sleutel === k);
        if (pt && !pt.waarden && bewijs[k] && !waardeGedragen(punten[k], bewijs[k])) punten[k] = bewijs[k].trim().slice(0, 300);
      }
      lezing = { ...lezing, velden: { ...lezing.velden, punten, ...(Object.keys(bewijs).length ? { puntBewijs: bewijs } : {}) } };
      if (!Object.keys(bewijs).length) delete lezing.velden.puntBewijs;
      if (!Object.keys(punten).length) { delete lezing.velden.punten; delete lezing.velden.puntBewijs; }
    } else { delete lezing.velden.punten; delete lezing.velden.puntBewijs; }
    state.velden = samenvoegen(state.velden, lezing.velden);
    // Vraagversie 2: het antwoord op de functievraag die openstond.
    if (versie2(state.velden) && vorigOnderwerp === "functievraag" && state.velden.puntGevraagd) {
      const sleutel = state.velden.puntGevraagd;
      const profiel = profielVoor(ctx, state.velden.punten);
      const pt = sleutel === "voorkeur" ? null : profiel?.punten.find((x) => x.sleutel === sleutel);
      const p = state.velden.punten || {};
      // Een onduidelijk antwoord of ergernis telt als poging voor dit punt; een eigen vraag van de kandidaat niet.
      if (verward && !lezing.eigenVraag && (invoer.tekst || "").trim()) {
        const pogingen = { ...(state.velden.puntPogingen || {}) };
        pogingen[sleutel] = (pogingen[sleutel] || 0) + 1;
        state.velden.puntPogingen = pogingen;
        if ((pogingen[sleutel] || 0) >= (pt?.maxPogingen ?? 2)) {
          state.velden.puntenGevraagd = Array.from(new Set([...(state.velden.puntenGevraagd || []), sleutel]));
          delete state.velden.puntGevraagd;
        }
      }
      if (!verward) {
        // Een knop, of bij een tekstpunt het antwoord zelf als de AI het niet vastlegde.
        const knopWaarde = sleutel === "voorkeur" ? keuzeWaarde({ sleutel: "voorkeur", doel: "", vraag: { nl: "", en: "" } }, ctx, p, invoer.tekst || "")
          : pt ? keuzeWaarde(pt, ctx, p, invoer.tekst || "") : null;
        const jn = !knopWaarde && pt && !p[pt.vult || sleutel] ? jaNee(pt, invoer.tekst || "") : null;
        if (knopWaarde) state.velden.punten = { ...p, ...(pt ? puntenUitKnop(pt, p, knopWaarde) : { voorkeur: knopWaarde }) };
        else if (jn && pt) state.velden.punten = { ...p, [pt.vult || sleutel]: jn };
        // Ruwe tekst alleen zonder AI, en alleen als het bericht op een antwoord lijkt (geen vraag, groet of klacht).
        // Met AI geldt alleen wat het model met citaat vastlegde: "Wat verdien ik eigenlijk?" wordt nooit een systeem.
        else if (pt && !pt.waarden && !pt.klaarAls && !p[sleutel] && lezing.bron !== "ai" && lijktAntwoord(invoer.tekst || "")) state.velden.punten = { ...p, [sleutel]: (invoer.tekst || "").trim().slice(0, 300) };
        const pn = state.velden.punten || {};
        const ingevuldNu = sleutel === "voorkeur" ? !!pn.voorkeur : !!pt && (pt.beantwoordAls ? pt.beantwoordAls(pn) : pt.klaarAls ? pt.klaarAls(pn) : !!pn[pt.vult || sleutel]);
        const pogingen = { ...(state.velden.puntPogingen || {}) };
        if (!ingevuldNu) pogingen[sleutel] = (pogingen[sleutel] || 0) + 1;
        state.velden.puntPogingen = pogingen;
        // Housekeeping, wie het wil leren: het antwoord op "al eens hotelkamers schoongemaakt?" komt ook in de ervaring.
        if (sleutel === "eerderKamers" && ingevuldNu && state.velden.wilLeren) {
          const w = state.velden.punten?.eerderKamers;
          // De ervaring is nu bekend: "nog onbekend" verdwijnt, wat de kandidaat eerst zei blijft erbij.
          const wilTekst = (state.velden.ervaring || "").match(/ervaring nog onbekend \("(.*?)"\)/)?.[1];
          const leren = wilTekst ? `, wil het werk leren ("${wilTekst}")` : ", wil het werk leren";
          state.velden.ervaring = (w === "ja" ? `Al eens hotelkamers schoongemaakt ("${(invoer.tekst || "").trim().slice(0, 150)}")${leren}` : `Nog geen hotelkamers schoongemaakt${leren}`).slice(0, 1000);
          if (w === "nee") state.velden.ervaringNiveau = "geen";
          // "Ja" op "Heb je al eens hotelkamers schoongemaakt?" bevestigt kamers: dan niet nog eens vragen wat iemand
          // deed, wel wat nog relevant is (kamers per dienst, sterren).
          if (w === "ja" && !state.velden.punten?.soort) state.velden.punten = { ...(state.velden.punten || {}), soort: "kamers" };
        }
        // Beantwoord, of twee keer zonder bruikbaar antwoord: klaar (dan een open punt voor het gesprek).
        // Een tegengesproken antwoord sluit het punt ook: de kandidaat antwoordde, een collega kijkt naar de zin.
        const tegen = !!pt && tegengesproken.includes(pt.vult || sleutel) && !(pt.beantwoordAls ? pt.beantwoordAls(pn) : false);
        if (ingevuldNu || tegen || (pogingen[sleutel] || 0) >= (pt?.maxPogingen ?? 2)) {
          state.velden.puntenGevraagd = Array.from(new Set([...(state.velden.puntenGevraagd || []), sleutel]));
          delete state.velden.puntGevraagd;
        }
      }
    }
    if (versie2(state.velden) && state.velden.punten) {
      // Het bestaande veld voor de kaart en het profiel: een leesbare samenvatting van de punten.
      const sam = puntenSamenvatting(ctx, state.velden);
      // Leeg (alles weer open): dan ook geen oude samenvatting op de kaart.
      if (sam) state.velden.functievraag = sam; else delete state.velden.functievraag;
      // Hotelfuncties: de sterren ook in het bestaande veld, zodat de kaart ze toont.
      const st = state.velden.punten.sterren;
      if (st === "3" || st === "4" || st === "5") state.velden.sterren = st;
    }
    // Fase 2: vragen die door dit antwoord vervallen (sterren zonder hotelervaring en dergelijke).
    if (ctx.begrijpen) for (const o of lezing.nvt || []) vervalt(state.velden, o);
    // Barwerk spreekt voor zich: geen vraag meer wat iemand achter de bar deed.
    if (vorigOnderwerp === "ervaring" && barwerkDuidelijk(invoer.tekst || "", ctx) && state.velden.functievraag === undefined) {
      state.velden.functievraag = "-";
    }
    if (lezing.twijfel && !state.twijfels.includes(lezing.twijfel)) state.twijfels.push(lezing.twijfel);

    // Taal: harde no-go
    if (state.velden.nlOfEn === false) {
      state.status = "planner";
      const reden = "Spreekt geen Nederlands en geen Engels: harde no-go, planner wijst af met deze reden.";
      if (!state.twijfels.includes(reden)) state.twijfels.push(reden);
      berichten.push({ tekst: T.en.nogo });
      acties.push({ soort: "profiel", velden: state.velden });
      acties.push({ soort: "nogo", reden });
      return { state, berichten, acties };
    }

    // Korte reacties die het ontwerp voorschrijft
    // Een korte reactie alleen na een open vraag; na een knop of keuze zou hij herhalen wat al gezegd is.
    if (lezing.ack && ["ervaring", "functievraag", "hotels"].includes(vorigOnderwerp || "")) berichten.push({ tekst: lezing.ack, reactie: true });
    // Hotelfuncties: past de ervaring niet duidelijk bij de functie, dan vraagt Job eerst door.
    if (vorigOnderwerp === "ervaring" && isHotelPad(ctx) && lezing.vervolgvraag && state.velden.ervaringNiveau !== "geen") {
      state.velden.verduidelijking = lezing.vervolgvraag;
    }
    if (!oudeAutorisatie && state.velden.werkautorisatie && state.velden.werkautorisatie !== "vrij") {
      berichten.push({ tekst: t().werkautorisatieCollega, reactie: true });
    }
    if (vorigOnderwerp === "geldigheid" && state.velden.geldigTot !== undefined) {
      berichten.push({ tekst: t().documentMee, reactie: true });
    }
    if (vorigOnderwerp === "ervaring" && state.velden.ervaringNiveau === "geen" && !lezing.ack) {
      berichten.push({ tekst: t().geenErvaringOk, reactie: true });
    }
    // Een vraag die niet beantwoord kon worden, stelt Job niet eindeloos opnieuw.
    // Nog nooit in een hotel gewerkt: dan ook niet vragen naar de sterren van "het beste hotel".
    if (!verward && vorigOnderwerp === "hotels" && geenHotelervaring(invoer.tekst || "")) {
      state.velden.hotels = "nog niet in een hotel gewerkt";
      state.velden.geenHotel = true;
      // Keuken of bediening en restaurantervaring: Job vraagt wat voor restaurant, in plaats van de sterren.
      // Hotelervaring is hier al ontkend: elk genoemd restaurant telt (ook "nog niet in een hotel, vooral restaurants").
      if ((ctx.functie === "chef" || ctx.functie === "horecamedewerker") && /\b(restaurants?|brasserie|bistro|eetcaf[eé]|pizzeria|trattoria)\b/i.test(invoer.tekst || "")) state.velden.restaurantWerk = true;
    }
    if (!verward && vorigOnderwerp === "restaurant" && !state.velden.restaurantSoort) state.velden.restaurantSoort = (invoer.tekst || "").trim().slice(0, 100) || "-";
    if (!verward && vorigOnderwerp === "hotels" && !state.velden.hotels) state.velden.hotels = (invoer.tekst || "").trim().slice(0, 300) || "-";
    if (!verward && !versie2(state.velden) && vorigOnderwerp === "functievraag" && state.velden.functievraag === undefined) {
      state.velden.functievraag = (invoer.tekst || "").trim() || "-";
    }
    if (!verward && vorigOnderwerp === "geldigheid" && state.velden.geldigTot === undefined) {
      state.velden.geldigTot = (invoer.tekst || "").trim() || "onbekend";
    }
    acties.push({ soort: "profiel", velden: state.velden });
  }

  // Fase 2: een logische vervolgvraag op dit antwoord, om het invulveld goed te krijgen.
  const dv = ctx.begrijpen && lezing && !lezing.geenAntwoord && !VERWARD.test(invoer.tekst || "") ? lezing.doorvraag : undefined;
  if (dv && DOORVRAAG_VOOR.includes(dv.voor)) {
    const teller = { ...(state.velden.doorvragen || {}) };
    const totaal = Object.values(teller).reduce((a, b) => a + (b || 0), 0);
    if ((teller[dv.voor] || 0) < MAX_DOORVRAGEN_PER_VELD && totaal < MAX_DOORVRAGEN_TOTAAL) {
      teller[dv.voor] = (teller[dv.voor] || 0) + 1;
      state.velden.doorvragen = teller;
      // Het antwoord op de doorvraag hoort bij dat veld: een eerder noodantwoord wordt weer open.
      if (dv.voor === "hotels" && state.velden.hotels && !state.velden.geenHotel) delete state.velden.hotels;
      if (dv.voor === "functievraag" && !versie2(state.velden)) delete state.velden.functievraag;
      // Vraagversie 2: een doorvraag op de functievraag telt als functievraag en hoort bij hetzelfde punt.
      if (dv.voor === "functievraag" && versie2(state.velden)) {
        state.velden.functievragen = (state.velden.functievragen || 0) + 1;
        const vorigPunt = (state.velden.puntenGevraagd || []).slice(-1)[0];
        if (!state.velden.puntGevraagd && vorigPunt) {
          state.velden.puntGevraagd = vorigPunt;
          state.velden.puntenGevraagd = (state.velden.puntenGevraagd || []).filter((k) => k !== vorigPunt);
        }
      }
      state.status = "bezig";
      state.laatsteOnderwerp = dv.voor;
      berichten.push({ tekst: dv.tekst });
      return { state, berichten, acties };
    }
  }

  // Volgende stap
  const onderwerp = volgendeOnderwerp(state.velden, ctx);
  if (onderwerp) {
    state.status = "bezig";
    state.laatsteOnderwerp = onderwerp;
    // Vraagversie 2: welk punt Job nu vraagt; een nieuw punt telt als functievraag.
    if (onderwerp === "functievraag" && versie2(state.velden)) {
      const pt = volgendPunt(ctx, state.velden);
      if (pt && pt.sleutel !== state.velden.puntGevraagd) {
        state.velden.puntGevraagd = pt.sleutel;
        state.velden.functievragen = (state.velden.functievragen || 0) + 1;
      }
    }
    const v = vraag(onderwerp, state.taal, ctx, state.velden);
    if (onderwerp === "functievraag" && lezing?.vervolgvraag && !isHotelPad(ctx)) v.tekst = lezing.vervolgvraag;
    berichten.push(v);
    return { state, berichten, acties };
  }
  state.laatsteOnderwerp = null;

  // Alles gevraagd. Cv?
  if (!ctx.hasCv) {
    // Wachtte Job al op het cv (ook als de herinneringen daarna op rood kwamen), dan zegt hij niet opnieuw
    // "Geen probleem!" maar wat er nog nodig is: alleen het cv. Er komen geen vragen meer.
    const wasAl = alleenCvOpen(vorige);
    state.status = "wacht_cv";
    if (wasAl) {
      const overVragen = /\bvra(ag|gen)\b|\bquestions?\b/i.test(invoer.tekst || "");
      berichten.push({ tekst: `${overVragen ? t().cvAlleenVragen : t().cvAlleen} ${t().cvUpload}`, cvUpload: true });
    } else if (state.velden.cvParaat === "ja") {
      berichten.push({ tekst: t().cvUpload, cvUpload: true });
    } else {
      if (!wasAl) acties.push({ soort: "cv_mail" });
      berichten.push({ tekst: t().cvLater, cvUpload: true });
    }
    return { state, berichten, acties };
  }

  const redenen = plannerRedenen(state.velden, ctx, state.twijfels);
  const cvNet = !!invoer.cvOntvangen;
  // Fase 4: eerst het cv lezen; het slotbericht (of een cv-vraag) volgt als dat klaar is.
  const uitstellen = cvNet && !!ctx.cvVragen;
  if (redenen.length > 0) {
    state.status = "planner";
    if (cvNet) berichten.push({ tekst: t().cvOntvangen });
    if (uitstellen) { state.velden.cvAfronding = "planner"; berichten.push({ tekst: t().cvBekijken }); }
    else berichten.push({ tekst: t().planner(ctx.voornaam) });
    acties.push({ soort: "planner", reden: redenen.join(" ") });
    return { state, berichten, acties };
  }

  // Alles in orde, maar eerst controleert een collega het cv (Kandidaten).
  // Na Accepteren nodigt Job uit om zelf een moment te kiezen.
  state.status = "cv_controle";
  state.herinneringen = 0;
  state.herinneringAt = null;
  if (cvNet) berichten.push({ tekst: t().cvOntvangen });
  if (uitstellen) { state.velden.cvAfronding = "cv_controle"; berichten.push({ tekst: t().cvBekijken }); }
  else berichten.push({ tekst: t().cvControle(ctx.voornaam) });
  acties.push({ soort: "planner", reden: "Cv controleren, daarna uitnodigen." });
  return { state, berichten, acties };
}

/** Het uitgestelde slotbericht na het lezen van het cv. */
export function cvAfrondingTekst(soort: "planner" | "cv_controle", voornaam: string, taal: JobTaal): string {
  return soort === "planner" ? T[taal].planner(voornaam) : T[taal].cvControle(voornaam);
}

// ─── Herinneringen (C2, B2) ──────────────────────────────────────────────────

export const UUR = 60 * 60 * 1000;
export const EERSTE_HERINNERING_NA = 22 * UUR;
export const TWEEDE_HERINNERING_NA = 48 * UUR;
export const ROOD_NA = 48 * UUR;

/**
 * Het schema van de herinneringen. Het oude schema (22 uur, 48 uur later, 48 uur later rood zonder bericht)
 * blijft de standaard. Het nieuwe schema (Max, 18 november 2026) heeft drie echte herinneringen: 3 uur na de
 * laatste activiteit, 21 uur na de eerste, 48 uur na de tweede. De derde zet de aanmelding op rood.
 * Herinneringen gaan alleen tussen 7:00 en 22:00 (Nederlandse tijd). Schakelaar JOB_HERINNERING_SCHEMA.
 */
export interface HerinneringSchema { eerste: number; tweede: number; derde: number; derdeBericht: boolean; venster: boolean }
export const SCHEMA_OUD: HerinneringSchema = { eerste: EERSTE_HERINNERING_NA, tweede: TWEEDE_HERINNERING_NA, derde: ROOD_NA, derdeBericht: false, venster: false };
export const SCHEMA_NIEUW: HerinneringSchema = { eerste: 3 * UUR, tweede: 21 * UUR, derde: 48 * UUR, derdeBericht: true, venster: true };
/** In de testomgeving vanzelf aan, uit met JOB_HERINNERING_SCHEMA=0; elders alleen met =1. */
export function herinneringSchema(env: { [sleutel: string]: string | undefined; TESTOMGEVING?: string; JOB_HERINNERING_SCHEMA?: string }): HerinneringSchema {
  const w = env.JOB_HERINNERING_SCHEMA;
  return w === "1" || (env.TESTOMGEVING === "1" && w !== "0") ? SCHEMA_NIEUW : SCHEMA_OUD;
}

/** Herinneringen gaan alleen tussen 7:00 en 22:00 Nederlandse tijd. */
export const VERSTUUR_VANAF_UUR = 7;
export const VERSTUUR_TOT_UUR = 22;
export function binnenVerstuurvenster(nu: Date): boolean {
  const uur = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Amsterdam" }).format(nu));
  return uur >= VERSTUUR_VANAF_UUR && uur < VERSTUUR_TOT_UUR;
}

/** Zo lang staat een aanmelding op rood voordat hij automatisch naar het archief gaat. */
export const ARCHIEF_NA_ROOD = 72 * UUR;
/** De reden in het archief voor een aanmelding die nooit compleet werd. */
export const ARCHIEF_REDEN_ONCOMPLEET = "aanmelding_niet_compleet";
/** In de testomgeving vanzelf aan, uit met AANMELDING_ARCHIVEREN=0; elders alleen met =1. */
export function aanmeldingArchiverenAan(env: { [sleutel: string]: string | undefined; TESTOMGEVING?: string; AANMELDING_ARCHIVEREN?: string }): boolean {
  const w = env.AANMELDING_ARCHIVEREN;
  return w === "1" || (env.TESTOMGEVING === "1" && w !== "0");
}
/** Staat de aanmelding lang genoeg op rood (geen reactie na de herinneringen) om naar het archief te gaan? */
export function archiefNodig(s: { status: string; herinneringAt: string | Date | null }, nu: Date): boolean {
  if (s.status !== "geen_reactie" || !s.herinneringAt) return false;
  return nu.getTime() - new Date(s.herinneringAt).getTime() >= ARCHIEF_NA_ROOD;
}

export type Herinnering = "eerste" | "tweede" | "derde" | "rood";

/** Welke herinnering is nu aan de beurt? Alleen voor gesprekken die op de kandidaat wachten. */
export function herinneringNodig(s: JobState, nu: Date, schema: HerinneringSchema = SCHEMA_OUD): Herinnering | null {
  if (s.status !== "bezig" && s.status !== "wacht_cv") return null;
  if (s.velden?.herinneringenUit) return null;
  const sinds = (iso: string | null) => (iso ? nu.getTime() - new Date(iso).getTime() : 0);
  if (s.herinneringen === 0 && sinds(s.laatsteActiviteitAt) >= schema.eerste) return "eerste";
  if (s.herinneringen === 1 && sinds(s.herinneringAt) >= schema.tweede) return "tweede";
  if (s.herinneringen === 2 && sinds(s.herinneringAt) >= schema.derde) return schema.derdeBericht ? "derde" : "rood";
  return null;
}

/**
 * Uitgenodigd, maar nog geen moment gekozen: een herinnering na 24 uur en een
 * tweede na nog eens 48 uur. Daarna niets meer; Kandidaten kleurt het geel.
 * Met schakelaar KANDIDATEN_AFSPRAKEN (`max` = 3): een derde na nog eens 48 uur.
 * Daarna blijft de kandidaat oranje staan, met de volgende stap "bel hem of haar".
 */
export function planHerinneringNodig(s: JobState, nu: Date, max = 2): boolean {
  if (s.status !== "plannen" || s.herinneringen >= max || s.velden?.herinneringenUit) return false;
  const vanaf = s.herinneringen === 0 ? s.laatsteActiviteitAt : s.herinneringAt;
  // Onveranderd: 24 uur en daarna 48 uur (de constanten hierboven zijn alleen voor de aanmelding).
  const wacht = s.herinneringen === 0 ? 24 * UUR : 48 * UUR;
  return !!vanaf && nu.getTime() - new Date(vanaf).getTime() >= wacht;
}

/**
 * WhatsApp-planning: het antwoord als de kandidaat in de keuzelijst "Geen tijd die past"
 * koos (een collega zoekt samen een moment), of een moment dat intussen bezet is (de lijst
 * komt opnieuw). Een vrij moment boekt de service zelf.
 */
/** De twijfel die bij "geen moment dat past" hoort; Kandidaten leest daar rood uit af. */
export const ANDERE_TIJDEN_TWIJFEL = "Kandidaat vond geen moment dat past.";
export function momentAntwoord(s: JobState, keuze: "geen" | "bezet", nu: Date, afspraakBlijft = false): Resultaat {
  const state: JobState = { ...s, twijfels: [...s.twijfels], laatsteInkomendAt: nu.toISOString(), laatsteActiviteitAt: nu.toISOString(), herinneringen: 0, herinneringAt: null };
  if (keuze === "bezet") return { state, berichten: [{ tekst: T[s.taal].momentBezet, planning: true }], acties: [] };
  // Bij verzetten blijft de oude afspraak staan tot er een nieuwe is.
  const reden = afspraakBlijft ? "Kandidaat wil verzetten maar vond geen moment dat past." : ANDERE_TIJDEN_TWIJFEL;
  state.status = afspraakBlijft ? "gepland" : "planner";
  if (!state.twijfels.includes(reden)) state.twijfels.push(reden);
  return { state, berichten: [{ tekst: afspraakBlijft ? T[s.taal].geenMomentAfspraakBlijft : T[s.taal].geenMomentPast }], acties: [{ soort: "planner", reden }] };
}

export function planHerinnering(s: JobState, ctx: JobContext, nu: Date): Resultaat {
  const state: JobState = { ...s, herinneringen: s.herinneringen + 1, herinneringAt: nu.toISOString() };
  return { state, berichten: [{ tekst: T[s.taal].planHerinnering(ctx.voornaam), planning: true }], acties: [] };
}

/**
 * Zijn alle vragen beantwoord en ontbreekt alleen het cv nog? Dat is zo in "wacht_cv", en ook als de
 * herinneringen daarna op rood kwamen: tijdens de vragen staat er altijd een open onderwerp.
 */
export function alleenCvOpen(s: { status: string; laatsteOnderwerp?: string | null }): boolean {
  return s.status === "wacht_cv" || (s.status === "geen_reactie" && !s.laatsteOnderwerp);
}

export function herinnering(s: JobState, ctx: JobContext, soort: Herinnering, nu: Date): Resultaat {
  const state: JobState = { ...s, herinneringAt: nu.toISOString() };
  const t = T[s.taal];
  // Alleen het cv ontbreekt nog: de herinnering gaat over het cv, zonder knoppen. De planner ziet dat ook.
  const cv = alleenCvOpen(s);
  const cvBericht = (kop: string): Uitgaand => ({ tekst: `${kop} ${t.cvUpload}`, cvUpload: true });
  const stand = cv ? "Alle vragen zijn beantwoord, alleen het cv ontbreekt. " : "";
  if (soort === "rood") {
    state.status = "geen_reactie";
    state.herinneringen = 3;
    return { state, berichten: [], acties: [{ soort: "planner", reden: `${stand}Geen reactie na twee herinneringen. Kies: bellen, nog een bericht of laten rusten.` }] };
  }
  if (soort === "derde") {
    state.status = "geen_reactie";
    state.herinneringen = 3;
    return {
      state,
      berichten: [cv ? cvBericht(t.herinneringCv3(ctx.voornaam)) : { tekst: t.herinnering3(ctx.voornaam), keuzes: t.herinneringKeuzes }],
      acties: [{ soort: "planner", reden: `${stand}Geen reactie na drie herinneringen. Kies: bellen, nog een bericht of laten rusten. Na 3 dagen gaat de aanmelding automatisch naar het archief.` }],
    };
  }
  state.herinneringen = soort === "eerste" ? 1 : 2;
  if (cv) return { state, berichten: [cvBericht(soort === "eerste" ? t.herinneringCv1(ctx.voornaam) : t.herinneringCv2(ctx.voornaam))], acties: [] };
  const tekst = soort === "eerste" ? t.herinnering1(ctx.voornaam) : t.herinnering2(ctx.voornaam);
  return { state, berichten: [{ tekst, keuzes: t.herinneringKeuzes }], acties: [] };
}

// ─── Velden naar het kandidaatprofiel ────────────────────────────────────────

export const DIENSTEN_TEKST: Record<Diensten, string> = { "1-2": "1 tot 2 diensten per week", "3-4": "3 tot 4 diensten per week", "5+": "5 of meer diensten per week" };
/** Leesbare tekst voor de planner (kaart, profiel). */
export const WERKMOMENT_TEKST: Record<Werkmoment, { nl: string; en: string }> = {
  doordeweeks: { nl: "Doordeweeks", en: "Weekdays" },
  avond_weekend: { nl: "Avond en weekend", en: "Evenings and weekends" },
  flexibel: { nl: "Flexibel", en: "Flexible" },
};
export const STERREN_TEKST: Record<Sterren, { nl: string; en: string }> = {
  "3": { nl: "3 sterren of minder", en: "3 stars or fewer" },
  "4": { nl: "4 sterren", en: "4 stars" },
  "5": { nl: "5 sterren", en: "5 stars" },
};
export const WERKVORM_TEKST: Record<Werkvorm, { nl: string; en: string }> = {
  studie: { nl: "Naast studie", en: "Alongside studies" },
  ander_werk: { nl: "Naast ander werk", en: "Alongside another job" },
  hoofdbaan: { nl: "Hoofdbaan", en: "Main job" },
};
export const STARTDATUM_TEKST: Record<Startdatum, { nl: string; en: string }> = {
  direct: { nl: "Direct", en: "Right away" },
  twee_weken: { nl: "Binnen 2 weken", en: "Within 2 weeks" },
  later: { nl: "Later", en: "Later" },
};

/** Korte samenvatting voor de planner en de bevestigingsmail ("Wat je Job vertelde"). */
export function samenvatting(v: JobVelden, ctx: JobContext, taal: JobTaal = "nl"): string {
  const delen: string[] = [functieLabel(ctx.functie, taal)];
  if (v.specialisatie === "ja") delen[0] += taal === "nl" ? ", ook evenementen en banqueting" : ", also events and banqueting";
  if (v.diensten) delen.push(taal === "nl" ? DIENSTEN_TEKST[v.diensten] : { "1-2": "1 to 2 shifts a week", "3-4": "3 to 4 shifts a week", "5+": "5 or more shifts a week" }[v.diensten]);
  if (v.werkgebied) delen.push(v.werkgebied);
  if (v.werkmoment) delen.push(WERKMOMENT_TEKST[v.werkmoment][taal].toLowerCase());
  else if (v.werkmomentTekst) delen.push(v.werkmomentTekst);
  if (v.startdatum) delen.push(taal === "nl" ? `beginnen: ${STARTDATUM_TEKST[v.startdatum].nl.toLowerCase()}` : `start: ${STARTDATUM_TEKST[v.startdatum].en.toLowerCase()}`);
  else if (v.startdatumTekst) delen.push(taal === "nl" ? `beginnen: ${v.startdatumTekst}` : `start: ${v.startdatumTekst}`);
  return delen.join(" · ");
}

/**
 * Welke bestaande kandidaatvelden Job mag invullen. Alleen bestaande kolommen,
 * en alleen tekstvelden die de planner toch al leest.
 */
export function profielVelden(v: JobVelden): Record<string, string> {
  const uit: Record<string, string> = {};
  if (v.ervaring) {
    const hotel = [v.hotels && v.hotels !== "-" ? `Hotels: ${v.hotels}` : "", v.sterren ? `beste hotel ${STERREN_TEKST[v.sterren].nl}` : ""].filter(Boolean).join(", ");
    const functie = versie2(v) && v.functievraag && v.functievraag !== "-" ? v.functievraag : "";
    uit.previousExperience = [hotel ? `${v.ervaring}. ${hotel}` : v.ervaring, functie].filter(Boolean).join(". ").slice(0, 2000);
  }
  const beschikbaar = [v.diensten ? DIENSTEN_TEKST[v.diensten] : "", v.werkmoment ? WERKMOMENT_TEKST[v.werkmoment].nl.toLowerCase() : v.werkmomentTekst || "", v.startdatumTekst ? `beginnen: ${v.startdatumTekst}` : ""].filter(Boolean).join(", ");
  if (beschikbaar) uit.availability = beschikbaar;
  // Vraagversie 2: taal voor gastcontact zoals de kandidaat het vertelde (front office, host).
  const gast = [v.punten?.engels ? `Engels voor gastcontact: ${v.punten.engels}` : "", v.punten?.nederlands ? `Nederlands voor gastcontact: ${v.punten.nederlands}` : ""].filter(Boolean).join(", ");
  const taal = [v.talen || "", gast ? `${gast} (door kandidaat verteld)` : ""].filter(Boolean).join(". ");
  if (taal) uit.language = taal.slice(0, 500);
  return uit;
}
