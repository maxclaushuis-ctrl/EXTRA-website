/**
 * Sollicitatieformulier versie 2: opslag en routes (regels in shared/intakeV2.ts).
 *
 * Schakelaar INTAKE_V2: in de testomgeving vanzelf aan, uit met INTAKE_V2=0; elders alleen
 * met INTAKE_V2=1. De schakelaar bepaalt alleen met welk formulier een NIEUWE intake begint.
 * Een intake die in versie 1 is begonnen, wordt in versie 1 afgemaakt; een intake van
 * versie 2 blijft versie 2, ook als de schakelaar daarna uit gaat. Terugschakelen kost
 * dus geen gegevens.
 *
 * Opslag:
 *  - de actuele antwoorden staan, net als bij versie 1, in sollicitant_dossiers.intake
 *    (met _versie: 2) en het dossier legt intake_versie vast;
 *  - elke wijziging van een antwoord komt daarnaast als eigen regel in intake_antwoorden
 *    (vraag, waarde, bron, status, wie, wanneer): een correctie overschrijft dus niets;
 *  - intake_revisie telt op bij elke bewaring: wie met een oude stand bewaart, krijgt een
 *    melding in plaats van dat het werk van een collega wordt overschreven.
 *
 * In de logboeken van de server komen geen antwoorden: alleen wie wat deed.
 * Er wordt hier niets verstuurd naar kandidaten en er verandert niets aan Job of het voortraject.
 */
import type { Express, Request, Response, NextFunction } from "express";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import {
  candidates, employees, intakeAntwoorden, onboardingTemplates, sollicitantDossiers, sollicitantGebeurtenissen,
  type Candidate, type SollicitantDossier,
} from "@shared/schema";
import { functieNaam, isAfwas, ingangBranche, referentieStatus, type Check } from "@shared/sollicitantRegels";
import {
  isV2, gelijk, valideerIntakeV2, valideerBeoordelingV2, wijzigingen, checkUitIntakeV2, medewerkerProfiel, SCHUIVEN_V2,
  type IntakeV2, type BeoordelingV2, type FunctieCtx, type Voortraject, type Wijziging,
} from "@shared/intakeV2";
import type { JobVelden } from "@shared/jobRegels";
import type { Periode } from "@shared/kandidaatMatch";
import { laatsteAnalyses, matchUit } from "../job/cvAnalyse";
import {
  functiegroepVoor, planbordPayload, planbordProfiel, planbordProfielAan, profielSamenvatting, uitkomstTekst,
  CONTRACTEN, MAILTALEN, mailtaalVoorstel, opdrachtgeversUit, referentieTekst, viaNieuweFlow,
  type Contract, type Mailtaal, type PlanbordExtra, type PlanbordProfiel, type StapStand, type StapUitkomst, type TemplateKeuze,
} from "@shared/onboardingDoorzetten";
import { cvOphaalbaar } from "../planbordCv";

type Middleware = (req: Request, res: Response, next: NextFunction) => unknown;
interface Wie { id: number | null; naam: string; voornaam: string }

/** Formulier versie 2 voor nieuwe intakes. Testomgeving aan tenzij INTAKE_V2=0, elders alleen met INTAKE_V2=1. */
export function intakeV2Aan(): boolean {
  const w = process.env.INTAKE_V2;
  return w === "1" || (process.env.TESTOMGEVING === "1" && w !== "0");
}

// ─── Aansluitlaag op het voortraject (alleen lezen) ─────────────────────────

/** De functie van de kandidaat voor het formulier: hoofdfunctie, ingang en alle bij de aanmelding gekozen functies. */
export function functieCtxVan(c: Candidate): FunctieCtx {
  const b = c.bronDetails && typeof c.bronDetails === "object" ? (c.bronDetails as Record<string, unknown>) : {};
  const functies = Array.isArray(b.functies) ? (b.functies as unknown[]).filter((x): x is string => typeof x === "string") : null;
  return { functie: c.functionType, eersteKeus: c.functieEersteKeus, label: ingangBranche(c.bronDetails), afwas: isAfwas(c), functies };
}

/** Wat formulier, Job en cv al weten over deze kandidaat. Leest alleen; wijzigt niets aan het voortraject. */
export async function voortrajectVan(c: Candidate, g: { velden: unknown; twijfels: unknown } | null): Promise<Voortraject> {
  const velden = (g?.velden || {}) as JobVelden;
  const analyse = (await laatsteAnalyses([c.id]).catch(() => new Map())).get(c.id);
  const blok = matchUit(c, analyse, velden);
  const gelezen = blok.status === "klaar" && !!analyse;
  const status: Voortraject["cv"]["status"] = !c.hasCv || !c.cvFilename ? "geen" : gelezen ? "gelezen"
    : blok.status === "niet_leesbaar" || blok.status === "geen_tekst" ? "niet_leesbaar" : "ontvangen";
  const periodes = gelezen ? ((analyse!.periodes || []) as Periode[]).filter((p) => p.bron === "cv")
    .map((p) => ({ functie: p.functie, werkgever: p.werkgever || null, begin: p.begin, einde: p.einde, soort: p.soort })) : [];
  return {
    functieNaam: functieNaam(c.functionType, isAfwas(c)),
    formulier: { talen: c.language, ervaring: c.horecaExperience || c.previousExperience, beschikbaarheid: c.availability, postcode: c.postcode, woonplaats: c.city, zone: c.nationalityZone },
    job: g ? (velden as Record<string, unknown>) : null,
    jobTwijfels: Array.isArray(g?.twijfels) ? (g!.twijfels as string[]) : [],
    cv: { status, periodes, uitleg: gelezen ? blok.kaart?.uitleg || null : null, // Alleen punten om na te vragen; "onbekend" en "schatting" zijn uitleg bij de score, geen bespreekpunt.
      aandacht: gelezen ? (blok.kaart?.aandacht || []).filter((a) => a.soort === "open").map((a) => (a.d ? `${a.t}: ${a.d}` : a.t)) : [] },
  };
}

// ─── Medewerkersdossier ─────────────────────────────────────────────────────

/** De medewerker die bij deze kandidaat hoort (employees.candidate_id), als die er is. */
export async function medewerkerVan(candidateId: number): Promise<{ id: number; status: string } | null> {
  const [e] = await db.select({ id: employees.id, status: employees.status }).from(employees).where(eq(employees.candidateId, candidateId));
  return e || null;
}
export async function medewerkersVan(ids: number[]): Promise<Map<number, number>> {
  if (!ids.length) return new Map();
  const rijen = await db.select({ id: employees.id, candidateId: employees.candidateId }).from(employees).where(inArray(employees.candidateId, ids));
  return new Map(rijen.filter((r) => r.candidateId != null).map((r) => [r.candidateId as number, r.id]));
}

/** Het profiel uit de intake zoals het medewerkersdossier het toont. Leest uit het dossier van de kandidaat. */
async function profielVan(c: Candidate, d: SollicitantDossier | undefined) {
  const basis = { kandidaatId: c.id, naam: `${c.firstName} ${c.lastName}`.trim(), voornaam: c.firstName, functie: functieNaam(c.functionType, isAfwas(c)) };
  if (!d || d.intakeStatus !== "afgerond") return { ...basis, versie: null, profiel: null };
  const ctl = (d.controle || {}) as Check;
  const controle = { idGezien: !!ctl.idGezien, idDoor: ctl.idDoor || null, idAt: ctl.idAt || null, referentie: referentieStatus(ctl) };
  const gemeen = { ...basis, intakeDoor: d.intakeDoor, intakeAfgerondAt: d.intakeAfgerondAt, beoordeeldDoor: d.beoordeeldDoor, beoordeeldAt: d.beoordeeldAt, controle, heeftFoto: !!d.foto };
  if (d.intakeVersie !== 2 || !isV2(d.intake)) return { ...gemeen, versie: 1, profiel: null, beoordeling: d.beoordeling };
  return { ...gemeen, versie: 2, profiel: medewerkerProfiel(d.intake, functieCtxVan(c), c.firstName), beoordeling: d.beoordeling };
}

// ─── Historie ───────────────────────────────────────────────────────────────

const SAMENVOEGEN_MS = 120000;

/** De database of een lopende transactie. Een transactie heeft dezelfde select, update en insert als db. */
type Db = typeof db;

/**
 * Legt wijzigingen vast als regels. Typt dezelfde persoon binnen twee minuten door in hetzelfde
 * veld, dan is dat één handeling: de laatste regel van die persoon voor dat veld wordt bijgewerkt
 * in plaats van dat elke aanslag een regel wordt. Regels uit een andere bron of van iemand anders
 * blijven altijd staan.
 */
async function legVast(candidateId: number, w: Wie, onderdeel: "intake" | "beoordeling", lijst: Wijziging[], ex: Db = db) {
  if (!lijst.length) return;
  const nu = new Date();
  const recent = await ex.select().from(intakeAntwoorden)
    .where(and(eq(intakeAntwoorden.candidateId, candidateId), eq(intakeAntwoorden.onderdeel, onderdeel), sql`${intakeAntwoorden.at} > ${new Date(nu.getTime() - SAMENVOEGEN_MS)}`))
    .orderBy(desc(intakeAntwoorden.id));
  const laatste = new Map<string, (typeof recent)[number]>();
  for (const r of recent) if (!laatste.has(r.vraag)) laatste.set(r.vraag, r);
  const nieuw: (typeof intakeAntwoorden.$inferInsert)[] = [];
  for (const x of lijst) {
    const vorig = laatste.get(x.vraag);
    const zelfdeHandeling = vorig && vorig.doorUserId === w.id && vorig.bron === x.bron && x.bron !== "job" && x.bron !== "cv" && x.bron !== "formulier"
      && (vorig.status === "ingevuld" || vorig.status === "aangepast") && (x.status === "ingevuld" || x.status === "aangepast");
    if (zelfdeHandeling) await ex.update(intakeAntwoorden).set({ waarde: x.waarde as any, at: nu }).where(eq(intakeAntwoorden.id, vorig!.id));
    else nieuw.push({ candidateId, versie: 2, onderdeel, vraag: x.vraag, waarde: x.waarde as any, bron: x.bron, status: x.status, door: w.voornaam, doorUserId: w.id, at: nu });
  }
  if (nieuw.length) await ex.insert(intakeAntwoorden).values(nieuw);
}

// ─── Routes ─────────────────────────────────────────────────────────────────

export interface Hulp {
  Fout: (status: number, tekst: string, extra?: Record<string, unknown>) => Error;
  nummer: (x: unknown) => number | null;
  wie: (req: Request) => Promise<Wie>;
  kandidaat: (id: number) => Promise<Candidate | undefined>;
  zorgVoorDossier: (c: Candidate) => Promise<SollicitantDossier>;
  dossierVan: (id: number) => Promise<SollicitantDossier | undefined>;
  werkBij: (id: number, velden: Partial<typeof sollicitantDossiers.$inferInsert>) => Promise<void>;
  log: (candidateId: number, w: Wie, soort: string, tekst: string, data?: unknown) => Promise<void>;
  twvNodig: (c: Candidate, d?: SollicitantDossier | null) => boolean;
}

export function registerIntakeV2Routes(
  app: Express, adminMiddleware: Middleware, alleenAan: Middleware,
  veilig: (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => Promise<unknown>,
  h: Hulp,
) {
  const r = (pad: string) => `/api/sollicitanten${pad}`;
  async function vind(req: Request) {
    const id = h.nummer(req.params.id);
    const c = id ? await h.kandidaat(id) : undefined;
    if (!c) throw h.Fout(404, "Sollicitant niet gevonden.");
    return c;
  }
  /** Mag dit dossier met versie 2 werken? Een begonnen intake houdt zijn eigen versie. */
  function eisV2(d: SollicitantDossier) {
    if (d.intakeStatus === "niet_gestart") { if (!intakeV2Aan()) throw h.Fout(409, "Het nieuwe formulier staat uit. Open de intake opnieuw."); return; }
    if (d.intakeVersie !== 2) throw h.Fout(409, "Deze intake is begonnen in het oude formulier en wordt daarin afgemaakt. Open hem opnieuw.");
  }
  async function laatsteBewerker(candidateId: number): Promise<string | null> {
    const [l] = await db.select({ door: intakeAntwoorden.door }).from(intakeAntwoorden).where(eq(intakeAntwoorden.candidateId, candidateId)).orderBy(desc(intakeAntwoorden.id)).limit(1);
    return l?.door || null;
  }

  // Concept bewaren. De browser stuurt de revisie mee die hij las; alleen dan wordt bewaard.
  app.put(r("/intake2/:id"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const d = await h.zorgVoorDossier(c);
    if (d.stap !== "gesprek_gepland") throw h.Fout(409, "De intake is al afgerond.", { afgerond: true });
    eisV2(d);
    const intake = valideerIntakeV2(req.body?.intake);
    if (!intake) throw h.Fout(400, "Geen geldige intake.");
    const revisie = Number(req.body?.revisie);
    if (!Number.isInteger(revisie) || revisie < 0) throw h.Fout(400, "Geen revisie.");
    const w = await h.wie(req);
    const stap = Math.min(9, Math.max(1, Number(req.body?.stap) || d.intakeStap || 1));
    const eerste = d.intakeStatus === "niet_gestart";
    // Het dossier en de geschiedenis (intake_antwoorden) samen, of geen van beide. Mislukt de geschiedenis, dan staat
    // het dossier nog op de oude revisie en lukt de volgende poging gewoon (voorheen gaf die een vals conflict).
    const nieuweRevisie = await db.transaction(async (tx) => {
      const bewaard = await tx.update(sollicitantDossiers)
        .set({ intake, intakeStap: stap, intakeStatus: "concept", intakeVersie: 2, intakeDoor: d.intakeDoor || w.naam, intakeRevisie: revisie + 1, bijgewerktAt: new Date() })
        .where(and(eq(sollicitantDossiers.candidateId, c.id), eq(sollicitantDossiers.intakeRevisie, revisie), eq(sollicitantDossiers.stap, "gesprek_gepland")))
        .returning({ revisie: sollicitantDossiers.intakeRevisie });
      if (!bewaard.length) return null;
      await legVast(c.id, w, "intake", wijzigingen(eerste ? null : (d.intake as IntakeV2), intake), tx as unknown as Db);
      return bewaard[0].revisie;
    });
    if (nieuweRevisie === null) {
      const nu = await h.dossierVan(c.id);
      // Precies deze inhoud staat er al: het antwoord op een eerdere poging ging onderweg verloren. Dat is geen conflict.
      if (nu && nu.stap === "gesprek_gepland" && nu.intakeVersie === 2 && isV2(nu.intake) && gelijk(nu.intake, intake)) {
        return res.json({ ok: true, revisie: nu.intakeRevisie, al: true });
      }
      const door = await laatsteBewerker(c.id);
      throw h.Fout(409, `${door && door !== w.voornaam ? door : "Iemand"} heeft deze intake intussen aangepast.`,
        { conflict: true, revisie: nu?.intakeRevisie ?? null, intake: nu?.intake ?? null });
    }
    if (eerste) {
      try { await h.log(c.id, w, "intake_gestart", `Intake gestart door ${w.voornaam} (formulier versie 2)`); }
      catch (e: any) { console.error("[Sollicitanten] tijdlijn bij intake gestart mislukt:", e?.message || e); }
    }
    res.json({ ok: true, revisie: nieuweRevisie });
  }));

  // Afronden. Kan maar één keer: een tweede klik krijgt hetzelfde antwoord zonder dat er iets dubbel gebeurt.
  app.post(r("/intake2/:id/afronden"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const d = await h.zorgVoorDossier(c);
    if (d.stap === "beoordelen" && d.intakeVersie === 2 && d.intakeStatus === "afgerond") return res.json({ stap: "beoordelen", al: true });
    if (d.stap !== "gesprek_gepland") throw h.Fout(409, "De intake is al afgerond.");
    eisV2(d);
    const w = await h.wie(req);
    const intake = (req.body?.intake ? valideerIntakeV2(req.body.intake) : null) || (isV2(d.intake) ? d.intake : null);
    if (!intake) throw h.Fout(400, "Er is nog niets ingevuld.");
    const nu = new Date();
    const controle = checkUitIntakeV2(intake, w.voornaam, nu.toISOString(), d.controle as Check);
    const twv = intake.werkrecht === "twv_nodig" && !c.needsTwv;
    // Afronden, de geschiedenis en "TWV nodig" op de kandidaat samen, of geen van beide. Anders kon een tweede poging
    // "al afgerond" zien en de TWV-markering overslaan.
    const gedaan = await db.transaction(async (tx) => {
      const rij = await tx.update(sollicitantDossiers)
        .set({ intake, intakeStatus: "afgerond", intakeVersie: 2, intakeAfgerondAt: nu, intakeDoor: d.intakeDoor || w.naam, controle, stap: "beoordelen", stapSinds: nu, intakeRevisie: d.intakeRevisie + 1, bijgewerktAt: nu })
        .where(and(eq(sollicitantDossiers.candidateId, c.id), eq(sollicitantDossiers.stap, "gesprek_gepland"), eq(sollicitantDossiers.intakeRevisie, d.intakeRevisie)))
        .returning({ id: sollicitantDossiers.id });
      if (!rij.length) return false;
      await legVast(c.id, w, "intake", wijzigingen(d.intakeStatus === "niet_gestart" ? null : (d.intake as IntakeV2), intake), tx as unknown as Db);
      if (twv) await tx.update(candidates).set({ needsTwv: true, updatedAt: nu }).where(eq(candidates.id, c.id));
      return true;
    });
    if (!gedaan) {
      const nuD = await h.dossierVan(c.id);
      if (nuD?.stap === "beoordelen") return res.json({ stap: "beoordelen", al: true });
      throw h.Fout(409, "De intake is intussen aangepast. Laad de laatste stand en rond dan af.", { conflict: true, revisie: nuD?.intakeRevisie ?? null, intake: nuD?.intake ?? null });
    }
    const dag = nu.toLocaleDateString("nl-NL", { day: "numeric", month: "short", timeZone: "Europe/Amsterdam" });
    if (intake.id_gezien === "Niet gezien") await h.log(c.id, w, "id_niet_gezien", `ID niet gecontroleerd bij de intake · ${dag}, ${w.voornaam}`);
    if (twv) await h.log(c.id, w, "twv", `TWV nodig, vastgelegd bij de intake door ${w.voornaam}`);
    const open = (intake.acties || []).filter((a) => !a.klaar && a.tekst?.trim());
    if (open.length) await h.log(c.id, w, "acties", `${open.length} open ${open.length === 1 ? "punt" : "punten"} uit de intake: ${open.map((a) => `${a.tekst.trim()}${a.eigenaar ? ` (${a.eigenaar})` : ""}`).join("; ")}`.slice(0, 400));
    await h.log(c.id, w, "intake_afgerond", `Intake afgerond door ${w.voornaam} (formulier versie 2)`);
    res.json({ stap: "beoordelen" });
  }));

  // Beoordeling door de interviewer: drie schuiven van 1 tot 100 en een onderbouwing. Leeg blijft leeg.
  app.put(r("/beoordeling2/:id"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const d = await h.zorgVoorDossier(c);
    if (d.stap !== "beoordelen") throw h.Fout(409, "De beoordeling is al afgerond.");
    if (d.intakeVersie !== 2) throw h.Fout(409, "Deze beoordeling hoort bij het oude formulier.");
    const w = await h.wie(req);
    const oud = (d.beoordeling || {}) as BeoordelingV2 & { _versie?: number };
    const inv = valideerBeoordelingV2(req.body?.beoordeling);
    const b: BeoordelingV2 & { _versie: 2 } = { _versie: 2 };
    for (const s of SCHUIVEN_V2) {
      const v = s.code in inv ? inv[s.code] : oud[s.code];
      if (typeof v === "number") b[s.code] = v;
    }
    const tekst = inv.onderbouwing !== undefined ? inv.onderbouwing : oud.onderbouwing;
    if (tekst) b.onderbouwing = tekst;
    const lijst: Wijziging[] = [];
    for (const k of [...SCHUIVEN_V2.map((s) => s.code), "onderbouwing"] as const) {
      const a = (oud as any)[k] ?? null, n = (b as any)[k] ?? null;
      if (a !== n) lijst.push({ vraag: k, waarde: n, bron: "gesprek", status: n === null ? "gewist" : a === null ? "ingevuld" : "aangepast" });
    }
    const nu = new Date();
    await h.werkBij(c.id, { beoordeling: b, beoordeeldDoor: w.naam, beoordeeldAt: nu });
    await legVast(c.id, w, "beoordeling", lijst.map((x) => ({ ...x, bron: "gesprek" as const })));
    res.json({ ok: true, beoordeling: b, beoordeeldDoor: w.naam, beoordeeldAt: nu });
  }));

  // Historie per antwoord: wie wat wanneer invulde, bevestigde of aanpaste.
  app.get(r("/intake2/:id/historie"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const rijen = await db.select().from(intakeAntwoorden).where(eq(intakeAntwoorden.candidateId, c.id)).orderBy(desc(intakeAntwoorden.id)).limit(500);
    res.json(rijen.map((x) => ({ id: x.id, onderdeel: x.onderdeel, vraag: x.vraag, waarde: x.waarde, bron: x.bron, status: x.status, door: x.door, at: x.at })));
  }));

  // Medewerkersdossier: het profiel uit de intake, voor planner en begeleider.
  app.get(r("/profiel/:id"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    res.json({ ...(await profielVan(c, await h.dossierVan(c.id))), medewerker: await medewerkerVan(c.id) });
  }));
  app.get(r("/medewerkerprofiel/:id"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const id = h.nummer(req.params.id);
    const [e] = id ? await db.select({ id: employees.id, candidateId: employees.candidateId, status: employees.status }).from(employees).where(eq(employees.id, id)) : [];
    if (!e) throw h.Fout(404, "Medewerker niet gevonden.");
    if (!e.candidateId) return res.json({ versie: null, profiel: null, medewerker: { id: e.id, status: e.status }, gekoppeld: false });
    const c = await h.kandidaat(e.candidateId);
    if (!c) return res.json({ versie: null, profiel: null, medewerker: { id: e.id, status: e.status }, gekoppeld: false });
    res.json({ ...(await profielVan(c, await h.dossierVan(c.id))), medewerker: { id: e.id, status: e.status }, gekoppeld: true });
  }));

  /**
   * Wat de knop "Medewerker aanmaken" gaat doen: de onboardingtemplates (de best passende
   * voorgeselecteerd op taal en functiegroep) en of mail en Planboard echt naar buiten gaan.
   */
  app.get(r("/onboardingmail/:id"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const { isMailMock } = await import("../mail");
    const templates = await bruikbareTemplates();
    const groep = functiegroepVoor(c.functionType, (c as any).functieEersteKeus, isAfwas(c as any));
    const taal = mailtaalVoorstel((c as any).gesprekstaal, c.language);
    const m = await medewerkerRij(c.id);
    const test = process.env.TESTOMGEVING === "1";
    res.json({
      templates,
      opdrachtgevers: opdrachtgeversUit(templates),
      functiegroep: groep,
      // Voorstel voor de taal; de planner bevestigt of kiest (verplicht).
      taal: (m?.language && (MAILTALEN as readonly string[]).includes(m.language) ? m.language : taal) || null,
      opdrachtgever: m?.opdrachtgever || null,
      email: m?.email || c.email || null,
      mail: test ? (isMailMock() ? "mailvenster" : "geblokkeerd") : isMailMock() ? "uit" : "aan",
      planbord: test ? "testomgeving" : process.env.PLANBORD_WEBHOOK_URL && process.env.WEBHOOK_SECRET ? "aan" : "uit",
    });
  }));

  /**
   * Van Onboarding naar het medewerkersdossier (besluit Max, 11 nov; volledige zending 30 nov 2026). Maakt de
   * medewerker één keer aan, met de taal (verplicht) en, als ze bekend zijn, opdrachtgever, contract en
   * startdatum: wat het oude venster "Aannemen als medewerker" ook vroeg. Daarna gaat de gekozen onboardingmail
   * uit en gaat de medewerker met de volledige zending naar Planboard (shared/onboardingDoorzetten.ts).
   * Mislukt een van die twee, dan blijft de medewerker staan; in het Onboarding-overzicht staat wat er nog moet
   * en kan het opnieuw. Bestaat de medewerker al, dan gebeurt er niets dubbel. Alleen voor wie via de nieuwe flow
   * is geaccepteerd: wie eerder is aangenomen, krijgt nooit een tweede mail of zending.
   * In de testomgeving gaat er niets naar Planboard en gaat de mail alleen naar het mailvenster.
   */
  app.post(r("/medewerker/:id"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const d = await h.zorgVoorDossier(c);
    if (d.stap !== "onboarding") throw h.Fout(409, "Een medewerker aanmaken kan pas vanuit Onboarding.");
    const w = await h.wie(req);
    const bestaand = await medewerkerVan(c.id);
    if (bestaand) return res.json({ medewerkerId: bestaand.id, nieuw: false });
    if (!viaNieuweFlow(d)) throw h.Fout(409, `${c.firstName} is eerder aangenomen, buiten de nieuwe flow om. Daar hoort geen nieuwe onboardingmail of zending naar Planboard bij. Kijk in het oude overzicht Medewerkers.`);
    const inv = startgegevens(h, req.body);
    const templateId = templateIdUit(req.body);
    if (!c.email) throw h.Fout(400, `${c.firstName} heeft geen e-mailadres. Vul dat eerst in bij de persoonsgegevens.`);
    const [opMail] = await db.select({ id: employees.id, candidateId: employees.candidateId }).from(employees).where(sql`lower(${employees.email}) = ${c.email.toLowerCase()}`);
    if (opMail) {
      if (opMail.candidateId && opMail.candidateId !== c.id) throw h.Fout(409, "Er bestaat al een medewerker met dit e-mailadres die bij een andere aanmelding hoort. Kijk dit na in Medewerkers.");
      await db.update(employees).set({ candidateId: c.id }).where(and(eq(employees.id, opMail.id), sql`${employees.candidateId} IS NULL`));
      await h.log(c.id, w, "medewerker", `Gekoppeld aan de bestaande medewerker met hetzelfde e-mailadres door ${w.voornaam}`);
      return res.json({ medewerkerId: opMail.id, nieuw: false, gekoppeld: true });
    }
    try {
      const [e] = await db.insert(employees).values({
        firstName: c.firstName, lastName: c.lastName, email: c.email, phone: c.phone || null, birthDate: c.birthDate || null, city: c.city || null,
        language: inv.taal, functie: c.functionType, opdrachtgever: inv.opdrachtgever, contractType: inv.contractType, startDate: inv.startDate,
        status: "nieuw", candidateId: c.id,
      } as any).returning({ id: employees.id });
      await h.log(c.id, w, "medewerker", `Medewerker aangemaakt door ${w.voornaam}`);
      const mail = await onboardingmail(h, c, e.id, templateId, w);
      const planbord = await naarPlanbord(h, c, d, e.id, w);
      res.status(201).json({ medewerkerId: e.id, nieuw: true, mail, planbord, melding: uitkomstTekst(c.firstName, mail, planbord) });
    } catch (fout: any) {
      // Twee klikken tegelijk: de tweede vindt de medewerker die de eerste maakte.
      const nu = await medewerkerVan(c.id);
      if (nu) return res.json({ medewerkerId: nu.id, nieuw: false });
      throw fout;
    }
  }));

  /** Opnieuw naar Planboard, als het de eerste keer niet lukte. Stuurt altijd de volledige zending. */
  app.post(r("/medewerker/:id/planbord"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const d = await h.zorgVoorDossier(c);
    const m = await medewerkerVan(c.id);
    if (d.stap !== "onboarding" || !m) throw h.Fout(409, "Maak eerst de medewerker aan.");
    if (!viaNieuweFlow(d)) throw h.Fout(409, `${c.firstName} is eerder aangenomen. Daar hoort geen nieuwe zending naar Planboard bij.`);
    const stand = (await standenVan([c.id])).get(c.id);
    if (stand?.planbord.status === "verzonden") return res.json({ planbord: { status: "verzonden" }, melding: `${c.firstName} staat al in Planboard. Er is niets opnieuw verstuurd.` });
    const w = await h.wie(req);
    const planbord = await naarPlanbord(h, c, d, m.id, w);
    res.json({ planbord, melding: planbord.status === "verzonden" ? `${c.firstName} is doorgezet naar Planboard.` : planbord.status === "mislukt" ? "Niet gelukt: Planboard gaf een fout. Probeer het later opnieuw." : `Niet naar Planboard (${planbord.reden || "overgeslagen"}).` });
  }));

  /** De onboardingmail alsnog versturen, met de gekozen template. */
  app.post(r("/medewerker/:id/mail"), adminMiddleware, alleenAan, veilig(async (req, res) => {
    const c = await vind(req);
    const d = await h.zorgVoorDossier(c);
    const m = await medewerkerRij(c.id);
    if (d.stap !== "onboarding" || !m) throw h.Fout(409, "Maak eerst de medewerker aan.");
    if (!viaNieuweFlow(d)) throw h.Fout(409, `${c.firstName} is eerder aangenomen. De mail verstuur je vanuit het oude overzicht Medewerkers.`);
    if (m.onboardingSent) return res.json({ mail: { status: "verzonden" }, melding: `${c.firstName} heeft de onboardingmail al gekregen. Er is niets opnieuw verstuurd.` });
    const templateId = templateIdUit(req.body);
    if (!templateId) throw h.Fout(400, "Kies een template.");
    const w = await h.wie(req);
    const mail = await onboardingmail(h, c, m.id, templateId, w);
    res.json({ mail, melding: mail.status === "verzonden" ? `Onboardingmail verstuurd (${mail.reden}).` : `Onboardingmail niet verstuurd: ${mail.reden || "onbekende fout"}.` });
  }));
}

function templateIdUit(body: any): number | null {
  const t = body?.templateId;
  return typeof t === "number" && Number.isInteger(t) && t > 0 ? t : null;
}

/** De gegevens voor de start uit het venster. Taal is verplicht (besluit Max, 30 nov 2026), de rest mag leeg. */
function startgegevens(h: Hulp, body: any): { taal: Mailtaal; opdrachtgever: string | null; contractType: Contract | null; startDate: string | null } {
  const taal = body?.taal;
  if (!(MAILTALEN as readonly string[]).includes(taal)) throw h.Fout(400, "Kies de taal van de mail.");
  const og = typeof body?.opdrachtgever === "string" ? body.opdrachtgever.trim().slice(0, 120) : "";
  const ct = body?.contractType;
  if (ct != null && ct !== "" && !(CONTRACTEN as readonly string[]).includes(ct)) throw h.Fout(400, "Kies een geldig contract.");
  const sd = typeof body?.startDate === "string" ? body.startDate.trim() : "";
  if (sd && (!/^\d{4}-\d{2}-\d{2}$/.test(sd) || Number.isNaN(new Date(`${sd}T12:00:00Z`).getTime()))) throw h.Fout(400, "Vul een geldige startdatum in.");
  return { taal: taal as Mailtaal, opdrachtgever: og || null, contractType: ct ? (ct as Contract) : null, startDate: sd || null };
}

/** Actieve templates met inhoud, voor het venster en het voorstel. */
async function bruikbareTemplates(): Promise<TemplateKeuze[]> {
  const rijen = await db.select({ id: onboardingTemplates.id, naam: onboardingTemplates.naam, taal: onboardingTemplates.taal, functiegroep: onboardingTemplates.functiegroep, opdrachtgever: onboardingTemplates.opdrachtgever, isStandaard: onboardingTemplates.isStandaard, content: onboardingTemplates.content })
    .from(onboardingTemplates).where(eq(onboardingTemplates.actief, true)).orderBy(onboardingTemplates.naam);
  return rijen.filter((t) => (t.content || "").trim()).map(({ content: _c, ...t }) => t);
}

async function medewerkerRij(candidateId: number) {
  const [e] = await db.select({ id: employees.id, email: employees.email, language: employees.language, opdrachtgever: employees.opdrachtgever, contractType: employees.contractType, startDate: employees.startDate, onboardingSent: employees.onboardingSent })
    .from(employees).where(eq(employees.candidateId, candidateId));
  return e || null;
}

/**
 * Per kandidaat de stand van de onboardingmail en van Planboard, voor het Onboarding-overzicht. De mail staat bij
 * de medewerker (verstuurd, wanneer, welke template); de laatste poging voor mail en Planboard staat in de tijdlijn.
 */
export async function standenVan(ids: number[]): Promise<Map<number, { medewerkerId: number | null; mail: StapStand; planbord: StapStand }>> {
  const uit = new Map<number, { medewerkerId: number | null; mail: StapStand; planbord: StapStand }>();
  if (!ids.length) return uit;
  const ms = await db.select({ id: employees.id, candidateId: employees.candidateId, onboardingSent: employees.onboardingSent, onboardingSentAt: employees.onboardingSentAt, onboardingTemplateId: employees.onboardingTemplateId })
    .from(employees).where(inArray(employees.candidateId, ids));
  const tplIds = ms.map((m) => m.onboardingTemplateId).filter((x): x is number => typeof x === "number");
  const tpls = tplIds.length ? await db.select({ id: onboardingTemplates.id, naam: onboardingTemplates.naam }).from(onboardingTemplates).where(inArray(onboardingTemplates.id, tplIds)) : [];
  const tplNaam = new Map(tpls.map((t) => [t.id, t.naam]));
  const ev = await db.select({ candidateId: sollicitantGebeurtenissen.candidateId, soort: sollicitantGebeurtenissen.soort, tekst: sollicitantGebeurtenissen.tekst, data: sollicitantGebeurtenissen.data, at: sollicitantGebeurtenissen.at })
    .from(sollicitantGebeurtenissen).where(and(inArray(sollicitantGebeurtenissen.candidateId, ids), inArray(sollicitantGebeurtenissen.soort, ["onboardingmail", "planbord"])))
    .orderBy(desc(sollicitantGebeurtenissen.id));
  const laatste = new Map<string, (typeof ev)[number]>();
  for (const e of ev) { const k = `${e.candidateId}|${e.soort}`; if (!laatste.has(k)) laatste.set(k, e); }
  const uitEvent = (e: (typeof ev)[number] | undefined, goed: RegExp): StapStand => {
    if (!e) return { status: "nog_niet" };
    const d = (e.data || {}) as { status?: string; reden?: string };
    const status = d.status === "verzonden" || d.status === "mislukt" || d.status === "overgeslagen" ? d.status : goed.test(e.tekst) ? "verzonden" : /^Niet (doorgezet|verstuurd)|niet verstuurd:/i.test(e.tekst) ? "mislukt" : "overgeslagen";
    // In de testomgeving gaat er bewust niets naar Planboard; voor het overzicht telt dat als gelukt.
    if (status === "overgeslagen" && process.env.TESTOMGEVING === "1" && /^Testomgeving/.test(d.reden || "") && e.soort === "planbord") return { status: "verzonden", at: e.at ? new Date(e.at).toISOString() : null, uitleg: "Testomgeving: niet echt verstuurd" };
    return { status, at: e.at ? new Date(e.at).toISOString() : null, uitleg: status === "verzonden" ? null : d.reden || null };
  };
  const perKandidaat = new Map(ms.filter((m) => m.candidateId != null).map((m) => [m.candidateId as number, m]));
  for (const id of ids) {
    const m = perKandidaat.get(id);
    const mailEv = uitEvent(laatste.get(`${id}|onboardingmail`), /^Onboardingmail verstuurd/);
    const mail: StapStand = m?.onboardingSent
      ? { status: "verzonden", at: m.onboardingSentAt ? new Date(m.onboardingSentAt).toISOString() : mailEv.at || null, uitleg: (m.onboardingTemplateId && tplNaam.get(m.onboardingTemplateId)) || null }
      : mailEv;
    uit.set(id, { medewerkerId: m?.id ?? null, mail, planbord: uitEvent(laatste.get(`${id}|planbord`), /^Doorgezet naar Planboard/) });
  }
  return uit;
}

/** De gekozen onboardingmail versturen. Gooit nooit: de medewerker is er al. */
async function onboardingmail(h: Hulp, c: Candidate, medewerkerId: number, templateId: number | null, w: Wie): Promise<StapUitkomst> {
  let uit: StapUitkomst;
  if (!templateId) uit = { status: "overgeslagen", reden: "geen mail gekozen" };
  else {
    try {
      const { isMailMock } = await import("../mail");
      if (process.env.TESTOMGEVING === "1" && !isMailMock()) uit = { status: "overgeslagen", reden: "testomgeving zonder mailvenster" };
      else {
        const { verstuurOnboardingMail } = await import("../onboardingService");
        const r = await verstuurOnboardingMail(medewerkerId, templateId, "handmatig");
        uit = { status: "verzonden", reden: r.templateNaam };
      }
    } catch (fout: any) {
      uit = { status: "mislukt", reden: String(fout?.message || "onbekende fout").slice(0, 200) };
    }
  }
  const tekst = uit.status === "verzonden" ? `Onboardingmail verstuurd (${uit.reden}) door ${w.voornaam}`
    : uit.status === "mislukt" ? `Onboardingmail niet verstuurd: ${uit.reden}` : `Geen onboardingmail verstuurd (${uit.reden})`;
  await h.log(c.id, w, "onboardingmail", tekst, { status: uit.status, reden: uit.status === "verzonden" ? null : leesbareReden(uit.reden) }).catch(() => {});
  return uit;
}

/**
 * Via de bestaande webhook naar Planboard, met de velden van de oude route. Met de schakelaar
 * PLANBORD_PROFIEL gaat het profiel uit de beoordeling en de intake mee (alleen toevoegen).
 * Gooit nooit: lukt het profiel niet, dan gaat de zending zonder profiel.
 */
async function naarPlanbord(h: Hulp, c: Candidate, d: SollicitantDossier, medewerkerId: number, w: Wie): Promise<StapUitkomst> {
  let uit: StapUitkomst;
  let profiel: PlanbordProfiel | null = null;
  const metProfiel = planbordProfielAan(process.env);
  if (metProfiel) {
    try {
      profiel = planbordProfiel({
        intake: d.intakeVersie === 2 && isV2(d.intake) ? d.intake : null,
        beoordeling: d.intakeVersie === 2 ? ((d.beoordeling || null) as BeoordelingV2 | null) : null,
        beoordeeldAt: d.beoordeeldAt, beoordeeldDoor: d.beoordeeldDoor, functie: functieCtxVan(c),
      });
    } catch (fout: any) {
      console.error("[planbord-profiel] niet opgebouwd:", String(fout?.message || fout).slice(0, 200));
    }
  }
  try {
    const { sendPlanbordWebhook } = await import("../integrations/planbord-webhook");
    const r = await sendPlanbordWebhook(planbordPayload(c as any, medewerkerId, profiel, await zendingExtra(c, d)) as any);
    uit = { status: r.result, reden: r.reason === "testomgeving" ? "testomgeving" : r.reason?.startsWith("PLANBORD_WEBHOOK_URL") ? "koppeling niet ingesteld" : r.reason };
  } catch (fout: any) {
    uit = { status: "mislukt", reden: String(fout?.message || "onbekende fout").slice(0, 200) };
  }
  const wat = metProfiel ? `, ${profielSamenvatting(profiel)}` : "";
  const tekst = uit.status === "verzonden" ? `Doorgezet naar Planboard${wat}` : uit.status === "mislukt" ? `Niet doorgezet naar Planboard: ${uit.reden}` : `Niet naar Planboard (${uit.reden})${wat}`;
  await h.log(c.id, w, "planbord", tekst, { status: uit.status, reden: uit.status === "verzonden" ? null : uit.status === "mislukt" ? "Planboard gaf een fout" : leesbareReden(uit.reden) }).catch(() => {});
  return uit;
}

/** De reden zoals hij in het Onboarding-overzicht staat: kort, met een hoofdletter. */
function leesbareReden(r?: string | null): string | null {
  const t = (r || "").trim().replace(/\.$/, "");
  if (!t) return null;
  if (t === "testomgeving") return "Testomgeving: er gaat niets naar Planboard";
  if (t === "testomgeving zonder mailvenster") return "Testomgeving: mail staat hier uit";
  if (/bijlage/i.test(t)) return "Bijlage kon niet geladen worden";
  return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 90);
}

/**
 * Wat er naast de basisgegevens en het profiel meegaat: de gegevens voor het contract uit het venster (staan bij
 * de medewerker), het nummer voor het cv, de ervaring, talen, zelfstandige taken en de referentie uit het dossier.
 */
async function zendingExtra(c: Candidate, d: SollicitantDossier): Promise<PlanbordExtra> {
  const m = await medewerkerRij(c.id);
  const i = d.intakeVersie === 2 && isV2(d.intake) ? d.intake : null;
  const taal = m?.language && (MAILTALEN as readonly string[]).includes(m.language) ? (m.language as Mailtaal) : null;
  const zelfstandig = Object.entries(i?.taken || {}).filter(([, t]) => t?.niveau === "zelfstandig").map(([naam]) => naam);
  return {
    taal,
    opdrachtgever: m?.opdrachtgever || null,
    contractType: (m?.contractType as Contract | null) || null,
    startDate: m?.startDate ? String(m.startDate).slice(0, 10) : null,
    cvOphaalbaar: cvOphaalbaar(c.cvFilename),
    interviewer: (d.intakeDoor || d.geaccepteerdDoor || "").split(" ")[0] || null,
    ervaringDuur: i?.ervaring_duur || null,
    talen: (i?.talen || []).map((t) => t?.taal).filter((t): t is string => typeof t === "string"),
    vaardigheden: zelfstandig,
    referentie: referentieTekst((d.controle || null) as Check | null),
  };
}
