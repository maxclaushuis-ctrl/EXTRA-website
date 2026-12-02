/**
 * Van Onboarding naar Medewerkers, de onboardingmail en Planboard (besluit Max, 11 nov 2026).
 *
 * Bij de knop "Medewerker aanmaken" in Onboarding gebeuren drie dingen:
 *  1. de medewerker wordt aangemaakt (zoals al gebouwd);
 *  2. de onboardingmail gaat uit, met de template die de interviewer koos
 *     (de best passende staat voorgeselecteerd, op taal en functiegroep);
 *  3. de medewerker gaat via de bestaande webhook naar Planboard, met de velden
 *     die de oude route "Aannemen als medewerker" ook stuurt. Het volledige
 *     profiel uit formulier versie 2 komt er pas bij als de nieuwe flow live is.
 *
 * In de testomgeving gaat er niets naar Planboard, en de mail alleen naar het
 * mailvenster. Bewust puur (geen server-imports), zodat de tests onder kale tsx draaien.
 *
 * Profiel voor Planboard (akkoord Max, 18 nov 2026): achter de schakelaar PLANBORD_PROFIEL
 * gaat er een extra blok `profiel` mee, voor het zijpaneel en de medewerkerspagina in
 * Planboard. Alleen toevoegen: zonder de schakelaar is de payload precies zoals hiervoor.
 */
import { functieNamen, plannerskaart, type BeoordelingV2, type FunctieCtx, type IntakeV2 } from "./intakeV2";

export type Functiegroep = "Bediening" | "Chef" | "Housekeeping" | "Logistiek";

/** Dezelfde functiewaarden als de oude route (FUNCTIE_MAPPING in server/routes.ts), zodat Planboard niets nieuws ziet. */
export const PLANBORD_FUNCTIE: Record<string, string> = {
  horecamedewerker: "bediening", chef: "chef", housekeeping: "housekeeping", frontoffice: "front-office", logistiek: "orderpicker",
};
/** Dezelfde branchewaarden als de oude route (BRANCHE_MAPPING in server/routes.ts). */
export const PLANBORD_BRANCHE: Record<string, string> = {
  horecamedewerker: "Hotel", chef: "Restaurant", housekeeping: "Hotel", frontoffice: "Hotel", logistiek: "Logistiek",
};

const klein = (s?: string | null) => (s || "").trim().toLowerCase();

/** Voor het voorselecteren van de onboardingtemplate. Geen eigen groep (front office, afwas): de standaardtemplate. */
export function functiegroepVoor(functionType?: string | null, eersteKeus?: string | null, afwas?: boolean): Functiegroep | null {
  const t = klein(functionType), k = klein(eersteKeus);
  if (afwas || k === "afwas") return null;
  if (t === "housekeeping" || k === "housekeeping") return "Housekeeping";
  if (t === "chef" || k === "keuken") return "Chef";
  if (t === "logistiek") return "Logistiek";
  if (t === "frontoffice" || k === "frontoffice") return null;
  if (t === "horecamedewerker") return "Bediening";
  return null;
}

export interface KandidaatVoorPlanbord {
  id: number; firstName: string; lastName: string; email?: string | null; phone?: string | null;
  birthDate?: string | null; city?: string | null; nationality?: string | null; language?: string | null;
  functionType?: string | null; referralCode?: string | null;
}

/**
 * De payload voor de bestaande webhook, met alleen velden die de oude route ook stuurt.
 * Geen applicationId en geen cv-blok: die horen bij de oude aanmeldingen. Planboard haalt
 * het cv op via een applicationId; voor de nieuwe flow regelen we dat als alles live is.
 */
export function planbordPayload(k: KandidaatVoorPlanbord, medewerkerId: number, profiel?: PlanbordProfiel | null, extra?: PlanbordExtra | null) {
  const t = klein(k.functionType);
  const leeg = (v?: string | null) => (v && String(v).trim() ? String(v).trim() : null);
  const x = extra || null;
  return {
    ...(profiel ? { profiel } : {}),
    ...(x ? volledigeZending(k, x) : {}),
    id: String(medewerkerId),
    candidateId: k.id,
    employeeId: medewerkerId,
    firstName: k.firstName,
    lastName: k.lastName,
    function: PLANBORD_FUNCTIE[t] || k.functionType || "",
    email: leeg(k.email),
    phone: leeg(k.phone),
    birthDate: leeg(k.birthDate),
    city: leeg(k.city),
    // Planboard wist de nationaliteit van de werkvergunningcontrole bij null; onbekend blijft daarom weg.
    ...(leeg(k.nationality) ? { nationality: leeg(k.nationality) } : x ? {} : { nationality: null }),
    branche: PLANBORD_BRANCHE[t] || null,
    opdrachtgever: x ? leeg(x.opdrachtgever) : null,
    contractType: x ? x.contractType || null : null,
    startDate: x && DATUM.test(x.startDate || "") ? x.startDate! : null,
    language: (x && x.taal) || leeg(k.language) || "Nederlands",
    referralCode: leeg(k.referralCode),
  };
}

// ─── De volledige zending (overstap 1 januari 2027, akkoord Max 30 nov 2026) ──
// Planboard hoeft niet te veranderen: de nieuwe knop stuurt mee wat de oude route "Aannemen als medewerker"
// ook stuurde en wat Planboard daarvan gebruikt (onderzoek in Planboard, 30 nov 2026): het nummer voor het
// cv, de ervaringscode voor de EXTRA-score, tags, de referentie en de gegevens voor het contract.

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
export const CONTRACTEN = ["oproepkracht", "parttimer", "fulltimer"] as const;
export type Contract = (typeof CONTRACTEN)[number];
export const MAILTALEN = ["Nederlands", "Engels"] as const;
export type Mailtaal = (typeof MAILTALEN)[number];

/**
 * Het nummer waarmee Planboard het cv ophaalt (GET /api/planbord/applicants/<nummer>/cv). De oude route
 * stuurt het nummer van de sollicitatie; de nieuwe flow heeft geen sollicitatie en stuurt het
 * kandidaatnummer plus deze basis. De website herkent het aan de grootte.
 */
export const CV_NUMMER_BASIS = 1_000_000_000;
export function cvNummer(candidateId: number): number { return CV_NUMMER_BASIS + candidateId; }
export function kandidaatUitCvNummer(nummer: number): number | null {
  return Number.isInteger(nummer) && nummer > CV_NUMMER_BASIS && nummer < 2 * CV_NUMMER_BASIS ? nummer - CV_NUMMER_BASIS : null;
}

/** De ervaringscodes die Planboard kent voor de pijler Ervaring. Onbekende tekst wordt "onbekend", nooit gegokt. */
const ERVARING_CODE: Record<string, string> = {
  "geen ervaring": "geen", "minder dan 6 maanden": "m0_6", "6 tot 12 maanden": "m6_12", "1 tot 2 jaar": "j1_2",
  "2 tot 3 jaar": "j2_3", "3 tot 5 jaar": "j3_5", "meer dan 5 jaar": "j5_plus",
};
export function ervaringsduur(duur?: string | null): { raw: string; code: string } | null {
  const raw = (duur || "").trim();
  if (!raw) return null;
  return { raw, code: ERVARING_CODE[raw.toLowerCase()] || "onbekend" };
}

/** Planboard toont bij deze codes een vlag; elke andere taal blijft zoals hij is. */
const TAALCODE: Record<string, string> = { nederlands: "NL", engels: "EN", duits: "DE", frans: "FR", spaans: "ES", dutch: "NL", english: "EN", german: "DE", french: "FR", spanish: "ES" };
export function taalCode(taal: string): string {
  const t = taal.trim();
  return TAALCODE[t.toLowerCase()] || t;
}

/** De referentie zoals Planboard hem toont: de uitkomst en de naam, zonder telefoonnummer en zonder verslag. */
export function referentieTekst(c: { referent?: string; uitkomst?: "positief" | "negatief" | null; overgeslagen?: boolean; overslaanReden?: string } | null | undefined): string | null {
  if (!c) return null;
  const naam = (c.referent || "").trim();
  if (c.uitkomst === "positief") return naam ? `Positief · ${naam}` : "Positief";
  if (c.uitkomst === "negatief") return naam ? `Negatief · ${naam}` : "Negatief";
  if (c.overgeslagen) return `Overgeslagen${(c.overslaanReden || "").trim() ? `: ${c.overslaanReden!.trim()}` : ""}`;
  return null;
}

export interface PlanbordExtra {
  /** De taal van de mail en de voertaal in Planboard. */
  taal?: Mailtaal | null;
  opdrachtgever?: string | null;
  contractType?: Contract | null;
  startDate?: string | null;
  /** Heeft de kandidaat een cv dat Planboard kan ophalen? Alleen dan gaat het nummer mee. */
  cvOphaalbaar?: boolean;
  interviewer?: string | null;
  /** ervaring_duur uit het sollicitatieformulier. */
  ervaringDuur?: string | null;
  talen?: string[] | null;
  /** Taken die de kandidaat zelfstandig kan (akkoord Max: als vaardigheden). */
  vaardigheden?: string[] | null;
  referentie?: string | null;
}

function volledigeZending(k: KandidaatVoorPlanbord, x: PlanbordExtra) {
  const lijst = (v?: string[] | null) => Array.from(new Set((v || []).map((y) => String(y || "").trim()).filter(Boolean)));
  const talen = Array.from(new Set(lijst(x.talen).map(taalCode))), vaardigheden = lijst(x.vaardigheden);
  const erv = ervaringsduur(x.ervaringDuur);
  const ref = (x.referentie || "").trim();
  return {
    ...(x.cvOphaalbaar ? { applicationId: cvNummer(k.id) } : {}),
    // Alleen wat Planboard leest of bewaart: de ervaringscode telt mee in de EXTRA-score.
    ...(erv ? { intake: { functionType: klein(k.functionType) || null, interviewer: (x.interviewer || "").trim() || null, ervaringsduur: erv } } : {}),
    ...(talen.length || vaardigheden.length ? { tags: { ...(talen.length ? { talen } : {}), ...(vaardigheden.length ? { vaardigheden } : {}) } } : {}),
    ...(ref ? { referentie: { naam: ref } } : {}),
  };
}

// ─── De onboardingmail kiezen ────────────────────────────────────────────────

export interface TemplateKeuze { id: number; naam: string; taal: string; functiegroep: string | null; opdrachtgever: string | null; isStandaard?: boolean }

/** Templates staan er met eigen schrijfwijzen in ("horeca", "housekeeping", "Housekeeping"): vergelijk daarom ruim. */
const GROEP_ALIAS: Record<string, string> = { horeca: "bediening", bediening: "bediening", bar: "bediening", events: "bediening", chef: "chef", keuken: "chef", housekeeping: "housekeeping", logistiek: "logistiek" };
const groepSleutel = (g?: string | null) => { const k = klein(g); return k ? GROEP_ALIAS[k] || k : ""; };
const zelfde = (a?: string | null, b?: string | null) => klein(a) !== "" && klein(a) === klein(b);

/**
 * De best passende template op taal, opdrachtgever en functie, in die volgorde van belang. Nooit een template
 * in een andere taal: is er niets passends, dan null en kiest de planner bewust zelf.
 */
export function templateVoorstel(templates: TemplateKeuze[], w: { taal: Mailtaal | null; opdrachtgever?: string | null; functiegroep?: Functiegroep | null }): TemplateKeuze | null {
  if (!w.taal) return null;
  const inTaal = templates.filter((t) => zelfde(t.taal, w.taal));
  const groep = groepSleutel(w.functiegroep);
  const og = klein(w.opdrachtgever);
  const metOg = og ? inTaal.filter((t) => zelfde(t.opdrachtgever, og)) : [];
  const zonderOg = inTaal.filter((t) => !klein(t.opdrachtgever));
  return (groep && metOg.find((t) => groepSleutel(t.functiegroep) === groep))
    || metOg.find((t) => !klein(t.functiegroep))
    || metOg[0]
    || (groep && zonderOg.find((t) => groepSleutel(t.functiegroep) === groep && !t.isStandaard))
    || zonderOg.find((t) => t.isStandaard)
    || (groep && zonderOg.find((t) => groepSleutel(t.functiegroep) === groep))
    || null;
}

/** De opdrachtgevers die in de templates voorkomen, voor de keuzelijst. */
export function opdrachtgeversUit(templates: TemplateKeuze[]): string[] {
  const uit = new Map<string, string>();
  for (const t of templates) { const o = (t.opdrachtgever || "").trim(); if (o && !uit.has(o.toLowerCase())) uit.set(o.toLowerCase(), o); }
  return Array.from(uit.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Het voorstel voor de taal van de mail. De gesprekstaal met Job gaat voor; anders het taalveld, dat bij oudere
 * kandidaten vrije tekst is ("Goed Nederlands, Goed Engels"). Bij twijfel null: de planner kiest (verplicht).
 */
export function mailtaalVoorstel(gesprekstaal?: string | null, language?: string | null): Mailtaal | null {
  const g = klein(gesprekstaal);
  if (g === "en") return "Engels";
  if (g === "nl") return "Nederlands";
  const l = klein(language);
  if (!l) return null;
  const nl = /nederlands|dutch/.test(l) && !/(geen|no) (nederlands|dutch)/.test(l);
  const en = /engels|english/.test(l);
  if (nl && !/basis nederlands|beetje nederlands/.test(l)) return "Nederlands";
  if (en) return "Engels";
  return nl ? "Nederlands" : null;
}

// ─── Het Onboarding-overzicht ────────────────────────────────────────────────

export interface StapStand { status: "verzonden" | "mislukt" | "overgeslagen" | "nog_niet"; at?: string | null; uitleg?: string | null }
export interface OnboardingStand {
  /** Via de nieuwe flow geaccepteerd? Anders hoort iemand bij "Eerder aangenomen" en staat er geen knop. */
  nieuw: boolean;
  medewerker: boolean;
  mail: StapStand;
  planbord: StapStand;
}
export type OnboardingTab = "actie" | "klaar" | "eerder";
export interface OnboardingActie { tab: OnboardingTab; wat: string | null; reden: string | null; knop: "aanmaken" | "planbord" | "mail" | null; kleur: "geel" | "rood" | null }

/** Eén regel per persoon: wat moet er nog, waarom, en welke knop. Planboard gaat voor de mail. */
export function onboardingActie(s: OnboardingStand, wachtDagen = 0): OnboardingActie {
  if (!s.nieuw) return { tab: "eerder", wat: null, reden: null, knop: null, kleur: null };
  if (!s.medewerker) return { tab: "actie", wat: "Medewerker aanmaken", reden: wachtDagen >= 1 ? `Wacht ${wachtDagen} ${wachtDagen === 1 ? "dag" : "dagen"}` : "Vandaag geaccepteerd", knop: "aanmaken", kleur: "geel" };
  const mailOk = s.mail.status === "verzonden";
  const plbOk = s.planbord.status === "verzonden";
  if (!plbOk) {
    const uitleg = s.planbord.status === "mislukt" ? "Planboard gaf een fout" : s.planbord.uitleg || "Nog niet doorgezet";
    return { tab: "actie", wat: "Niet in Planboard", reden: `${uitleg} · ${mailOk ? "mail is verstuurd" : "mail nog niet verstuurd"}`, knop: "planbord", kleur: "rood" };
  }
  if (!mailOk) {
    const uitleg = s.mail.status === "mislukt" ? s.mail.uitleg || "Versturen mislukte" : s.mail.uitleg || "Nog niet verstuurd";
    return { tab: "actie", wat: "Onboardingmail niet verstuurd", reden: `${uitleg} · staat in Planboard`, knop: "mail", kleur: "rood" };
  }
  return { tab: "klaar", wat: null, reden: null, knop: null, kleur: null };
}

/** Is iemand via de nieuwe flow geaccepteerd? Die legt vast via welke stap (ref. en doc. check of EXTRA check). */
export function viaNieuweFlow(d: { geaccepteerdVia?: string | null } | null | undefined): boolean {
  return !!d && (d.geaccepteerdVia === "ref_doc_check" || d.geaccepteerdVia === "extra_check");
}

// ─── Scores uit het oude sollicitatieformulier ───────────────────────────────

export interface OudeScores { communicatief: number | null; bediening: number | null; bar: number | null; diner: number | null }
/**
 * De oude scores staan al als getal van 0 tot 100, dezelfde schaal als de nieuwe schuiven. De softskills komen
 * onder Communicatieve vaardigheden (besluit Max, 30 nov 2026). Alleen lezen; er wordt niets gekopieerd.
 */
export function oudeScores(c: { softSkillsScore?: number | null; serviceScore?: number | null; barScore?: number | null; dinerScore?: number | null }): OudeScores | null {
  const pct = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : null);
  const uit = { communicatief: pct(c.softSkillsScore), bediening: pct(c.serviceScore), bar: pct(c.barScore), diner: pct(c.dinerScore) };
  return Object.values(uit).some((v) => v !== null) ? uit : null;
}

// ─── Profiel voor Planboard ─────────────────────────────────────────────────

/** Schakelaar PLANBORD_PROFIEL: in de testomgeving vanzelf aan, uit met 0; elders alleen met 1. */
export function planbordProfielAan(env: { [sleutel: string]: string | undefined; PLANBORD_PROFIEL?: string; TESTOMGEVING?: string }): boolean {
  const w = env.PLANBORD_PROFIEL;
  return w === "1" || (env.TESTOMGEVING === "1" && w !== "0");
}

/**
 * Het blok `data.profiel` (payloadVersion 3). De sleutels zijn er altijd; wat onbekend is, is null.
 * Representatief en de onderbouwing van de interviewer gaan bewust niet mee.
 */
export interface PlanbordProfiel {
  versie: 1;
  /** De schuiven uit het sollicitatiegesprek, 1 tot en met 100. */
  beoordeling: { algeheleIndruk: number | null; communicatie: number | null; datum: string | null; door: string | null } | null;
  ervaring: { duur: string; functie: string | null } | null;
  functies: string[] | null;
  /** Taken met het niveau zelfstandig, volgens de kandidaat. */
  zelfstandigIn: string[] | null;
  talen: { taal: string; niveau: string | null }[] | null;
  /** Alleen harde grenzen, geen voorkeuren. */
  letOp: string[] | null;
}

export interface ProfielInvoer {
  intake: IntakeV2 | null;
  beoordeling: BeoordelingV2 | null;
  beoordeeldAt?: Date | string | null;
  beoordeeldDoor?: string | null;
  functie: FunctieCtx;
}

const cijfer = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 1 && v <= 100 ? Math.round(v) : null);
const gevuld = <T>(x: T[]) => (x.length ? x : null);

/** De datum in Nederland als JJJJ-MM-DD, of null. */
function datumNL(v: Date | string | null | undefined): string | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const deel = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const pak = (soort: string) => deel.find((x) => x.type === soort)?.value || "";
  return `${pak("year")}-${pak("month")}-${pak("day")}`;
}

/** Bouwt het profiel uit de beoordeling en de intake. Is er niets bekend, dan null: er gaat dan geen blok mee. */
export function planbordProfiel(inv: ProfielInvoer): PlanbordProfiel | null {
  const b: BeoordelingV2 = inv.beoordeling || {};
  const indruk = cijfer(b.indruk), communicatie = cijfer(b.communicatief);
  const beoordeling = indruk === null && communicatie === null ? null
    : { algeheleIndruk: indruk, communicatie, datum: datumNL(inv.beoordeeldAt), door: (inv.beoordeeldDoor || "").trim().split(/\s+/)[0] || null };
  const i = inv.intake;
  if (!beoordeling && !i) return null;
  const functies = functieNamen(inv.functie);
  const duur = (i?.ervaring_duur || "").trim();
  const zelfstandig = Object.entries(i?.taken || {}).filter(([, t]) => t?.niveau === "zelfstandig").map(([naam]) => naam);
  const talen = (i?.talen || []).filter((t) => t && typeof t.taal === "string" && t.taal.trim()).map((t) => ({ taal: t.taal.trim(), niveau: t.niveau || null }));
  return {
    versie: 1,
    beoordeling,
    ervaring: duur ? { duur, functie: functies[0] || null } : null,
    functies: gevuld(functies),
    zelfstandigIn: gevuld(zelfstandig),
    talen: gevuld(talen),
    letOp: i ? gevuld(plannerskaart(i).grenzen) : null,
  };
}

/** Wat er in het profiel zit, voor de tijdlijn. Zonder inhoud, dus zonder persoonsgegevens. */
export function profielSamenvatting(p: PlanbordProfiel | null): string {
  if (!p) return "zonder profiel";
  const delen = [
    p.beoordeling ? "beoordeling" : "",
    p.ervaring ? "ervaring" : "",
    p.zelfstandigIn ? `${p.zelfstandigIn.length} ${p.zelfstandigIn.length === 1 ? "taak" : "taken"}` : "",
    p.talen ? `${p.talen.length} ${p.talen.length === 1 ? "taal" : "talen"}` : "",
    p.letOp ? `${p.letOp.length} keer let op` : "",
  ].filter(Boolean);
  return delen.length ? `met profiel: ${delen.join(", ")}` : "met profiel";
}

export type StapUitkomst = { status: "verzonden" | "overgeslagen" | "mislukt"; reden?: string };

/** Eén korte melding voor de interviewer na de klik. */
export function uitkomstTekst(voornaam: string, mail: StapUitkomst, planbord: StapUitkomst): string {
  const m = mail.status === "verzonden" ? "onboardingmail verstuurd"
    : mail.status === "mislukt" ? `onboardingmail niet verstuurd (${mail.reden || "onbekende fout"}); verstuur hem vanuit Medewerkers`
    : `geen onboardingmail${mail.reden ? ` (${mail.reden})` : ""}`;
  const p = planbord.status === "verzonden" ? "doorgezet naar Planboard"
    : planbord.status === "mislukt" ? "niet doorgezet naar Planboard, kijk in het log"
    : `niet naar Planboard${planbord.reden ? ` (${planbord.reden})` : ""}`;
  return `${voornaam} staat in Medewerkers: ${m}, ${p}.`;
}
