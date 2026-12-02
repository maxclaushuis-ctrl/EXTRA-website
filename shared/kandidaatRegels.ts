/**
 * Kandidaten 3.0 (borden G en H): welke kandidaten er staan, welk bolletje ze
 * krijgen, wat de status in woorden is en sinds wanneer. Alles wordt afgeleid,
 * niets opgeslagen. Getest in shared/kandidaat.test.ts.
 *
 * In Kandidaten staan lopende kandidaten vóór het gesprek op kantoor:
 * status in_behandeling, of gepland zonder gespreksdatum (uitgenodigd, nog geen
 * moment). Met een gespreksdatum staan ze in Sollicitanten, afgewezen in het
 * Archief en aangenomen in Onboarding.
 */
import { ANDERE_TIJDEN_TWIJFEL, FUNCTIES_MET_ERVARING, geenErvaringTelt, openOnderwerpen, type JobVelden } from "./jobRegels";

export type Kleur = "geel" | "rood" | "oranje2" | "oranje1" | "oranje";
export const KLEUREN: Record<Kleur, { kleur: string; label: string; cijfer?: string }> = {
  geel: { kleur: "#E8C93A", label: "Twijfel of besluit nodig" },
  rood: { kleur: "#C2412D", label: "Onvolledig na 2e herinnering" },
  oranje2: { kleur: "#D9761C", label: "2e herinnering", cijfer: "2" },
  oranje1: { kleur: "#E9963A", label: "1e herinnering", cijfer: "1" },
  oranje: { kleur: "#F2B866", label: "Nog niet alles ingevuld" },
};
export const KLEUR_VOLGORDE: Kleur[] = ["geel", "rood", "oranje2", "oranje1", "oranje"];

export type RedenCode =
  | "match" | "werkautorisatie" | "ervaring" | "mens" | "cv" | "twijfel" | "jong" | "buitenland"
  | "gestopt" | "geen_job" | "uitgenodigd_lang" | "geen_reactie" | "bezig" | "uitgenodigd" | "nog_niet_gestart";

export interface KandidaatInvoer {
  status: string;
  interviewDate: string | null;
  createdAt: Date | string;
  birthDate: string | null;
  woonland: string | null;
  functie: string;
  nationalityZone: string | null;
  hasCv: boolean;
  job: null | {
    status: string;
    /** "web" of "whatsapp"; alleen om in Nieuwe aanmeldingen het kanaal te tonen. */
    kanaal?: string | null;
    herinneringen: number;
    herinneringAt: Date | string | null;
    laatsteActiviteitAt: Date | string;
    bijgewerktAt: Date | string;
    velden: JobVelden;
    twijfels: string[];
  };
  matchOpen: null | { aangemaaktOp: Date | string; redenen: string[] };
  /** Moment van uitnodigen (Accepteren); anders de laatste activiteit van Job bij "plannen". */
  uitgenodigdAt?: Date | string | null;
  /** De ervaringseis volgens het gelezen cv (kandidaatmatch): "voldaan", "niet_voldaan", "onbekend" of "geen". */
  cvEis?: string | null;
}

export interface Bolletje {
  kleur: Kleur;
  cijfer?: string;
  reden: RedenCode;
  tekst: string;
  sinds: Date;
  /** Alle gele redenen, voor het dossier. */
  gele: { reden: RedenCode; tekst: string }[];
}

export function inKandidaten(c: { status: string; interviewDate: string | null }): boolean {
  return c.status === "in_behandeling" || (c.status === "gepland" && !c.interviewDate);
}

function leeftijd(geboren: string | null, nu: Date): number | null {
  if (!geboren) return null;
  const g = new Date(`${String(geboren).slice(0, 10)}T12:00:00Z`);
  if (isNaN(g.getTime())) return null;
  let j = nu.getUTCFullYear() - g.getUTCFullYear();
  const m = nu.getUTCMonth() - g.getUTCMonth();
  if (m < 0 || (m === 0 && nu.getUTCDate() < g.getUTCDate())) j--;
  return j;
}

const d = (x: Date | string | null | undefined, terug: Date) => (x ? new Date(x) : terug);
const UUR = 3600 * 1000;

function openTekst(c: KandidaatInvoer, achtervoegsel = ""): string {
  if (!c.job) return "";
  const o = openOnderwerpen(c.job.velden || {}, { voornaam: "", functie: c.functie, nationalityZone: (c.nationalityZone as any) || null, hasCv: c.hasCv });
  const cvOpen = !c.hasCv && (o.cv || c.job.status === "wacht_cv");
  let t: string;
  if (o.vragen && cvOpen) t = `Cv en ${o.vragen} ${o.vragen === 1 ? "vraag" : "vragen"} open`;
  else if (o.vragen) t = `Nog ${o.vragen} ${o.vragen === 1 ? "vraag" : "vragen"} open`;
  else if (cvOpen) t = "Cv nog niet binnen";
  else t = "Gesprek met Job nog niet af";
  return t + achtervoegsel;
}

export function bolletje(c: KandidaatInvoer, nu: Date): Bolletje {
  const aangemeld = new Date(c.createdAt);
  const j = c.job;
  const gele: { reden: RedenCode; tekst: string; sinds: Date }[] = [];
  const jobSinds = j ? d(j.laatsteActiviteitAt, aangemeld) : aangemeld;

  if (c.matchOpen) gele.push({ reden: "match", tekst: "Twijfel: mogelijk dubbel dossier", sinds: d(c.matchOpen.aangemaaktOp, aangemeld) });
  if (j && j.status === "cv_controle") gele.push({ reden: "cv", tekst: "Cv controleren", sinds: jobSinds });
  if (j && j.status === "planner") {
    const v = j.velden || {};
    const twijfels = j.twijfels || [];
    if (c.nationalityZone === "NON_EU" && v.werkautorisatie && v.werkautorisatie !== "vrij") {
      gele.push({ reden: "werkautorisatie", tekst: v.werkautorisatie === "twv" ? "Twijfel: TWV vereist" : "Twijfel: werkautorisatie onduidelijk", sinds: jobSinds });
    } else if (FUNCTIES_MET_ERVARING.includes(c.functie) && geenErvaringTelt(v) && c.cvEis === "voldaan" && c.hasCv) {
      // Het gesprek zegt geen ervaring, het cv laat de gevraagde ervaring wel zien: geen twijfel, het cv beoordelen.
      gele.push({ reden: "cv", tekst: "Cv controleren", sinds: jobSinds });
    } else if (FUNCTIES_MET_ERVARING.includes(c.functie) && geenErvaringTelt(v)) {
      gele.push({ reden: "ervaring", tekst: `Twijfel: geen ervaring voor ${c.functie === "chef" ? "de keuken" : "front office"}`, sinds: jobSinds });
    } else if (twijfels.some((t) => /MENS|collega|gebeld/i.test(t))) {
      gele.push({ reden: "mens", tekst: "Wil een collega spreken", sinds: jobSinds });
    } else if (twijfels.some((t) => /geen Nederlands en geen Engels|no-go/i.test(t))) {
      gele.push({ reden: "twijfel", tekst: "Twijfel: spreekt geen Nederlands of Engels", sinds: jobSinds });
    } else if (c.hasCv && twijfels.length === 0) {
      gele.push({ reden: "cv", tekst: "Cv controleren", sinds: jobSinds });
    } else {
      const eerste = (twijfels[0] || "Job twijfelt").replace(/\s+/g, " ");
      gele.push({ reden: "twijfel", tekst: `Twijfel: ${eerste.length > 60 ? `${eerste.slice(0, 57)}...` : eerste}`, sinds: jobSinds });
    }
  }
  const jaren = leeftijd(c.birthDate, nu);
  if (jaren !== null && jaren < 17) gele.push({ reden: "jong", tekst: "Twijfel: jonger dan 17", sinds: aangemeld });
  if (c.woonland) gele.push({ reden: "buitenland", tekst: "Twijfel: woont nog niet in Nederland", sinds: aangemeld });
  if (j && j.status === "gestopt") gele.push({ reden: "gestopt", tekst: "Gestopt via STOP, afsluiten", sinds: d(j.bijgewerktAt, aangemeld) });
  if (!j && c.status === "in_behandeling" && nu.getTime() - aangemeld.getTime() > 0.5 * UUR) gele.push({ reden: "geen_job", tekst: "Nog geen gesprek met Job", sinds: aangemeld });
  const uitgenodigd = c.status === "gepland" || j?.status === "plannen";
  const uitgenodigdSinds = d(c.uitgenodigdAt ?? (j?.status === "plannen" ? j.laatsteActiviteitAt : null), aangemeld);
  if (uitgenodigd && nu.getTime() - uitgenodigdSinds.getTime() > 48 * UUR) gele.push({ reden: "uitgenodigd_lang", tekst: "Uitgenodigd, nog geen moment gekozen", sinds: uitgenodigdSinds });

  const lijst = gele.map(({ reden, tekst }) => ({ reden, tekst }));
  if (gele.length) return { kleur: "geel", reden: gele[0].reden, tekst: gele[0].tekst, sinds: gele[0].sinds, gele: lijst };

  if (j && j.status === "geen_reactie") {
    return { kleur: "rood", reden: "geen_reactie", tekst: openTekst(c, ", geen reactie op de herinneringen"), sinds: d(j.herinneringAt, jobSinds), gele: [] };
  }
  if (j && (j.status === "bezig" || j.status === "wacht_cv")) {
    if (j.herinneringen >= 2) return { kleur: "oranje2", cijfer: "2", reden: "bezig", tekst: openTekst(c), sinds: d(j.herinneringAt, jobSinds), gele: [] };
    if (j.herinneringen === 1) return { kleur: "oranje1", cijfer: "1", reden: "bezig", tekst: openTekst(c), sinds: d(j.herinneringAt, jobSinds), gele: [] };
    const actief = nu.getTime() - jobSinds.getTime() < 0.5 * UUR;
    return { kleur: "oranje", reden: "bezig", tekst: actief ? "Nu in gesprek met Job" : openTekst(c), sinds: jobSinds, gele: [] };
  }
  if (uitgenodigd) return { kleur: "oranje", reden: "uitgenodigd", tekst: "Uitgenodigd, nog geen moment gekozen", sinds: uitgenodigdSinds, gele: [] };
  return { kleur: "oranje", reden: "nog_niet_gestart", tekst: "Nog niet gestart met Job", sinds: aangemeld, gele: [] };
}

/** Uitleg en volgende actie in het aandachtspunt van het dossier (bord H). */
export const VOLGENDE_ACTIE: Record<RedenCode, { titel: string; actie: string }> = {
  match: { titel: "Mogelijk dubbel dossier", actie: "Vergelijken: zelfde persoon of iemand anders" },
  werkautorisatie: { titel: "Werkautorisatie onduidelijk", actie: "Werkautorisatie nagaan, daarna accepteren of afwijzen; bij TWV naar het TWV-onderdeel" },
  ervaring: { titel: "Geen ervaring voor deze functie", actie: "Cv beoordelen, dan uitnodigen of afwijzen" },
  mens: { titel: "Wil een collega spreken", actie: "Terugbellen" },
  cv: { titel: "Cv controleren", actie: "Bekijk het cv. In orde? Accepteren, dan kiest de kandidaat zelf een moment. Anders afwijzen." },
  twijfel: { titel: "Job twijfelt", actie: "Navragen via Job of bellen" },
  jong: { titel: "Jonger dan 17", actie: "Beoordelen volgens beleid" },
  buitenland: { titel: "Woont nog niet in Nederland", actie: "Beoordelen op de verhuisdatum" },
  gestopt: { titel: "Gestopt via STOP", actie: "Afsluiten: afwijzen met de reden Zelf afgehaakt" },
  geen_job: { titel: "Nog geen gesprek met Job", actie: "Bellen, of Job alsnog starten" },
  uitgenodigd_lang: { titel: "Nog geen moment gekozen", actie: "Bellen, of zelf een moment inplannen" },
  geen_reactie: { titel: "Geen reactie", actie: "Bellen, nog een bericht, of laten rusten" },
  bezig: { titel: "", actie: "" },
  uitgenodigd: { titel: "", actie: "" },
  nog_niet_gestart: { titel: "", actie: "" },
};

/** "4 min", "3 uur", "1 dag", "2 dagen". */
export function sindsTekst(sinds: Date | string, nu: Date): string {
  const ms = Math.max(0, nu.getTime() - new Date(sinds).getTime());
  const min = Math.floor(ms / 60000);
  if (min < 60) return `${min} min`;
  const uur = Math.floor(min / 60);
  if (uur < 24) return `${uur} uur`;
  const dagen = Math.floor(uur / 24);
  return dagen === 1 ? "1 dag" : `${dagen} dagen`;
}

/** "Eva J." */
export function plannerLabel(u: { firstName: string; lastName: string } | null | undefined): string {
  if (!u) return "Niet toegewezen";
  return `${u.firstName}${u.lastName ? ` ${u.lastName.trim()[0]}.` : ""}`;
}

export function vergelijk(a: { kleur: Kleur; sinds: Date }, b: { kleur: Kleur; sinds: Date }): number {
  return KLEUR_VOLGORDE.indexOf(a.kleur) - KLEUR_VOLGORDE.indexOf(b.kleur) || a.sinds.getTime() - b.sinds.getTime();
}

// ─── Groepen: wie is er aan zet (Kandidaten, schakelaar KANDIDATEN_GROEPEN) ──

/**
 * Het overzicht in groepen. Kleur betekent: wie is er aan zet.
 * - beoordelen (groen): gesprek af, cv binnen, geen twijfel; open het dossier om te beslissen.
 * - actie (geel): eerst iets uitzoeken.
 * - geen_reactie (rood): geen antwoord na twee herinneringen.
 * - lopend: wacht op de kandidaat (oranje na een herinnering, anders grijs).
 * Een mogelijk dubbel dossier is een label, geen status. Afgeleid uit het bolletje,
 * niets opgeslagen.
 */
export type Groep = "beoordelen" | "actie" | "geen_reactie" | "lopend";
export const GROEP_VOLGORDE: Groep[] = ["beoordelen", "actie", "geen_reactie", "lopend"];
export const GROEPEN: Record<Groep, { titel: string; hint: string; kleur: string }> = {
  beoordelen: { titel: "Klaar voor beoordeling", hint: "Alles binnen, open het dossier om te beslissen", kleur: "#5E8C3A" },
  actie: { titel: "Actie nodig", hint: "Eerst iets uitzoeken", kleur: "#D9B526" },
  geen_reactie: { titel: "Geen reactie", hint: "Na de herinneringen", kleur: "#C2412D" },
  lopend: { titel: "Lopend", hint: "Wacht op de kandidaat, geen actie", kleur: "#B3AFA6" },
};
export type Punt = "groen" | "geel" | "rood" | "oranje2" | "oranje1" | "grijs";
export const PUNT_KLEUR: Record<Punt, string> = { groen: "#5E8C3A", geel: "#D9B526", rood: "#C2412D", oranje2: "#D9761C", oranje1: "#E9A15A", grijs: "#B3AFA6" };

export interface Indeling { groep: Groep; punt: Punt; tekst: string; sub: string | null; stap: string | null; dubbel: boolean }

/** Kort: wat er moet gebeuren. */
export const STAP: Partial<Record<RedenCode, string>> = {
  match: "Dossiers vergelijken",
  werkautorisatie: "Werkautorisatie nagaan",
  ervaring: "Ervaring beoordelen",
  mens: "Terugbellen",
  cv: "Cv beoordelen",
  twijfel: "Navragen of bellen",
  jong: "Beoordelen volgens beleid",
  buitenland: "Verhuisdatum beoordelen",
  gestopt: "Afsluiten",
  geen_job: "Job starten",
  uitgenodigd_lang: "Bellen of zelf inplannen",
  geen_reactie: "Bellen of laten rusten",
};

const schoon = (t: string) => { const x = t.replace(/^Twijfel:\s*/i, ""); return x.charAt(0).toUpperCase() + x.slice(1); };

/**
 * @param cvEis de ervaringseis volgens het gelezen cv ("voldaan", "niet_voldaan", "onbekend",
 * "geen"). Laat het cv zien dat de gevraagde ervaring er is, dan vervalt de twijfel over ervaring.
 */
export function indeling(c: KandidaatInvoer, nu: Date, cvEis?: string | null): Indeling {
  const dubbel = !!c.matchOpen;
  const b = bolletje({ ...c, matchOpen: null }, nu);
  let uit: Indeling;
  if (b.kleur === "geel") {
    const redenen = b.gele.map((g) => g.reden);
    const ervaringWeg = cvEis === "voldaan" && c.hasCv;
    const rest = b.gele.filter((g) => g.reden !== "cv" && !(g.reden === "ervaring" && ervaringWeg));
    if (!rest.length) {
      uit = { groep: "beoordelen", punt: "groen", tekst: "Gesprek af, cv binnen", sub: redenen.includes("ervaring") ? "Cv laat de gevraagde ervaring zien" : null, stap: STAP.cv!, dubbel };
    } else {
      const r = rest[0];
      uit = { groep: "actie", punt: "geel", tekst: r.reden === "geen_job" ? "Job niet gestart" : schoon(r.tekst), sub: r.reden === "geen_job" ? "Geen gesprek na de aanmelding" : null, stap: STAP[r.reden] || null, dubbel };
    }
  } else if (b.kleur === "rood") {
    uit = { groep: "geen_reactie", punt: "rood", tekst: schoon(b.tekst.replace(/, geen reactie op de herinneringen$/, "")), sub: null, stap: STAP.geen_reactie!, dubbel };
  } else if (b.kleur === "oranje2" || b.kleur === "oranje1") {
    uit = { groep: "lopend", punt: b.kleur, tekst: b.tekst, sub: b.kleur === "oranje2" ? "2e herinnering verstuurd" : "1e herinnering verstuurd", stap: null, dubbel };
  } else {
    uit = { groep: "lopend", punt: "grijs", tekst: b.tekst, sub: null, stap: null, dubbel };
  }
  // Een mogelijk dubbel dossier is wel iets om uit te zoeken: wie verder niets hoeft, staat bij Actie nodig.
  if (dubbel && uit.groep === "beoordelen") uit.stap = STAP.match!;
  if (dubbel && uit.groep === "lopend") uit = { ...uit, groep: "actie", punt: "geel", stap: STAP.match! };
  return uit;
}

export function vergelijkGroep(a: { groep: Groep; sinds: Date }, b: { groep: Groep; sinds: Date }): number {
  return GROEP_VOLGORDE.indexOf(a.groep) - GROEP_VOLGORDE.indexOf(b.groep) || a.sinds.getTime() - b.sinds.getTime();
}

// ─── Mogelijke dubbele personen (bouwplan sectie 5) ─────────────────────────

export function normaalNaam(s: string | null | undefined): string {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
}

export interface Persoon { phone?: string | null; whatsappNummer?: string | null; email?: string | null; firstName?: string | null; lastName?: string | null; birthDate?: string | null }
export function matchRedenen(nieuw: Persoon, ander: Persoon): string[] {
  const r: string[] = [];
  const tel = (x?: string | null) => (x ? x.replace(/[^\d+]/g, "") : "");
  const a = [tel(nieuw.phone), tel(nieuw.whatsappNummer)].filter(Boolean);
  const b = [tel(ander.phone), tel(ander.whatsappNummer)].filter(Boolean);
  if (a.some((x) => b.includes(x))) r.push("telefoon");
  if (nieuw.email && ander.email && nieuw.email.trim().toLowerCase() === ander.email.trim().toLowerCase()) r.push("email");
  if (nieuw.birthDate && ander.birthDate && String(nieuw.birthDate).slice(0, 10) === String(ander.birthDate).slice(0, 10)
    && normaalNaam(nieuw.firstName) && normaalNaam(nieuw.firstName) === normaalNaam(ander.firstName)
    && normaalNaam(nieuw.lastName) === normaalNaam(ander.lastName)) r.push("naam_geboortedatum");
  return r;
}
export const MATCH_REDEN_TEKST: Record<string, string> = { telefoon: "telefoonnummer", email: "e-mailadres", naam_geboortedatum: "naam en geboortedatum" };

// ─── Nieuwe aanmeldingen: de voorstap van Kandidaten (schakelaar NIEUWE_AANMELDINGEN) ──

/**
 * Nieuwe aanmeldingen staan vóór Kandidaten. Wie zich heeft aangemeld maar het gesprek met
 * Job of het cv nog niet af heeft, staat in Nieuwe aanmeldingen. Is alles binnen, dan staat
 * hij vanzelf in Kandidaten, waar alleen nog het profiel beoordeeld wordt. Afgeleid, niets
 * opgeslagen of verplaatst. In de testomgeving vanzelf aan, uit met NIEUWE_AANMELDINGEN=0;
 * elders alleen met NIEUWE_AANMELDINGEN=1.
 */
export function nieuweAanmeldingenAan(env: { [sleutel: string]: string | undefined; TESTOMGEVING?: string; NIEUWE_AANMELDINGEN?: string }): boolean {
  const w = env.NIEUWE_AANMELDINGEN;
  return w === "1" || (env.TESTOMGEVING === "1" && w !== "0");
}

export type Fase = "nieuw" | "kandidaat";

/** Job is klaar met het gesprek en wacht niet meer op de kandidaat (of een collega kijkt al mee). */
const JOB_KLAAR = ["planner", "cv_controle", "plannen", "gepland"];

function gesprekCtx(c: KandidaatInvoer) {
  return { voornaam: "", functie: c.functie, nationalityZone: (c.nationalityZone as any) || null, hasCv: c.hasCv };
}

/**
 * Nieuwe aanmelding of kandidaat? Een kandidaat is iemand bij wie het gesprek met Job af is
 * en het cv binnen is (of de kandidaat zegt er geen te hebben), of die al is uitgenodigd.
 * Gestopt, geen reactie, nog bezig of nog wachten op het cv blijft een nieuwe aanmelding.
 * Een twijfel (TWV, wil een collega spreken) zet iemand niet terug: compleet is compleet,
 * de twijfel staat in Kandidaten bij Eerst nakijken.
 */
export function aanmeldfase(c: KandidaatInvoer): Fase {
  if (c.status === "gepland") return "kandidaat";
  const j = c.job;
  if (!j || !JOB_KLAAR.includes(j.status)) return "nieuw";
  const v = j.velden || {};
  // Een collega kan al meekijken terwijl Job nog vragen heeft: dan is het gesprek nog niet af.
  if (j.status === "planner" && openOnderwerpen(v, gesprekCtx(c)).vragen > 0) return "nieuw";
  return c.hasCv || v.cvParaat === "nee" ? "kandidaat" : "nieuw";
}

/**
 * Kleur van een aanmelding: hoe lang de kandidaat al niets heeft gedaan, afgelezen aan de herinneringen
 * die Job heeft gestuurd. Groen = nog in het proces, geel = 1e herinnering, oranje = 2e herinnering,
 * rood = geen reactie meer.
 */
export type AanmeldKleur = "groen" | "geel" | "oranje" | "rood";
export const AANMELD_KLEUR: Record<AanmeldKleur, { kleur: string; label: string }> = {
  groen: { kleur: "#5E8C3A", label: "Nog in het proces" },
  geel: { kleur: "#D9B526", label: "1e herinnering verstuurd" },
  oranje: { kleur: "#D9761C", label: "2e herinnering verstuurd" },
  rood: { kleur: "#C2412D", label: "Geen reactie" },
};
export function aanmeldKleur(c: KandidaatInvoer): AanmeldKleur {
  const j = c.job;
  if (!j) return "groen";
  if (j.status === "geen_reactie" || j.status === "gestopt" || j.herinneringen >= 3) return "rood";
  if (j.herinneringen === 2) return "oranje";
  if (j.herinneringen === 1) return "geel";
  return "groen";
}

export type StadiumStap = 1 | 2 | 3;
export interface Stadium { stap: StadiumStap; label: "Aangemeld" | "Gesprek" | "Cv uploaden"; kanaal: string; kleur: AanmeldKleur }
export const STADIA: Stadium["label"][] = ["Aangemeld", "Gesprek", "Cv uploaden"];

/** Hoe ver iemand is in het aanmeldproces: Aangemeld, Gesprek met Job, Cv. */
export function stadium(c: KandidaatInvoer): Stadium {
  const j = c.job;
  const kleur = aanmeldKleur(c);
  if (!j) return { stap: 1, label: "Aangemeld", kanaal: "via de website", kleur };
  const kanaal = j.kanaal === "whatsapp" ? "via Job op WhatsApp" : "via Job op de website";
  const v = j.velden || {};
  if (!Object.keys(v).length) return { stap: 1, label: "Aangemeld", kanaal, kleur };
  if (openOnderwerpen(v, gesprekCtx(c)).vragen > 0) return { stap: 2, label: "Gesprek", kanaal, kleur };
  return { stap: 3, label: "Cv uploaden", kanaal, kleur };
}

/** In Kandidaten hebben twee groepen een andere naam: wie compleet is maar een twijfel heeft, en wie al is uitgenodigd. */
export const GROEPEN_KANDIDAAT: typeof GROEPEN = {
  ...GROEPEN,
  actie: { titel: "Eerst nakijken", hint: "Compleet, maar er is een twijfel", kleur: GROEPEN.actie.kleur },
  lopend: { titel: "Uitgenodigd", hint: "Goedgekeurd, wacht op een gekozen moment", kleur: GROEPEN.lopend.kleur },
};
export const groepenVoor = (fase: Fase): typeof GROEPEN => (fase === "kandidaat" ? GROEPEN_KANDIDAAT : GROEPEN);

// ─── Kandidaten: de afspraak (schakelaar KANDIDATEN_AFSPRAKEN) ───────────────

/**
 * In Kandidaten betekent de kleur wat er met de afspraak is (besluit Max, 18 november 2026):
 * geel = beoordelen (nog niet uitgenodigd), oranje = afspraak aangeboden maar nog niet gekozen,
 * rood = de kandidaat wil andere tijden. Wie een moment kiest is bevestigd en staat bij Sollicitanten.
 * Afgeleid uit wat er al is, niets opgeslagen.
 */
export type AfspraakKleur = "geel" | "oranje" | "rood";
export const AFSPRAAK: Record<AfspraakKleur, { kleur: string; label: string; stap: string }> = {
  geel: { kleur: "#D9B526", label: "Beoordelen", stap: "Afspraak maken of afwijzen" },
  oranje: { kleur: "#D9761C", label: "Afspraak aangeboden", stap: "Afspraakbevestiging" },
  rood: { kleur: "#C2412D", label: "Wil andere tijden", stap: "Bevestig zijn tijden of biedt andere tijden aan" },
};
export const AFSPRAAK_VOLGORDE: AfspraakKleur[] = ["rood", "geel", "oranje"];
/** Na de derde herinnering op de uitnodiging: niets gaat automatisch weg, een planner belt. */
export const BEL_REGEL = "Alle herinneringen gehad: bel hem of haar";
export const AANTAL_PLAN_HERINNERINGEN = 3;

export interface AfspraakStatus { kleur: AfspraakKleur; label: string; stap: string; sub: string | null }

export function afspraakStatus(c: KandidaatInvoer): AfspraakStatus {
  const j = c.job;
  const andere = !!j && j.status === "planner" && (j.twijfels || []).includes(ANDERE_TIJDEN_TWIJFEL);
  if (andere) {
    const voorkeur = j!.velden?.andereTijden?.voorkeur;
    return { kleur: "rood", ...pak("rood"), sub: voorkeur ? `Voorkeur: ${voorkeur}` : null };
  }
  if (c.status === "gepland" || (j && j.status === "plannen")) {
    const klaar = !!j && j.herinneringen >= AANTAL_PLAN_HERINNERINGEN;
    return { kleur: "oranje", ...pak("oranje"), sub: klaar ? BEL_REGEL : null };
  }
  return { kleur: "geel", ...pak("geel"), sub: null };
}
const pak = (k: AfspraakKleur) => ({ label: AFSPRAAK[k].label, stap: AFSPRAAK[k].stap });
