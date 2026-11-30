/**
 * Huistests voor shared/onboardingDoorzetten.ts. Draaien: npm run onboardingdoorzetten:test
 */
import {
  functiegroepVoor, planbordPayload, planbordProfiel, planbordProfielAan, profielSamenvatting, uitkomstTekst, PLANBORD_FUNCTIE,
  cvNummer, kandidaatUitCvNummer, CV_NUMMER_BASIS, ervaringsduur, taalCode, referentieTekst, templateVoorstel, opdrachtgeversUit, mailtaalVoorstel,
  onboardingActie, viaNieuweFlow, oudeScores, type TemplateKeuze, type OnboardingStand,
} from "./onboardingDoorzetten";
import type { IntakeV2 } from "./intakeV2";

let geslaagd = 0, gefaald = 0;
function test(naam: string, ok: boolean) {
  if (ok) { geslaagd++; console.log(`✓ ${naam}`); } else { gefaald++; console.log(`✗ ${naam}`); }
}

// Functiegroep voor de template
test("groep: housekeeping", functiegroepVoor("housekeeping", "housekeeping") === "Housekeeping");
test("groep: keuken is Chef", functiegroepVoor("chef", "keuken") === "Chef" && functiegroepVoor("horecamedewerker", "keuken") === "Chef");
test("groep: logistiek", functiegroepVoor("logistiek", "orderpicker") === "Logistiek");
test("groep: bediening en events", functiegroepVoor("horecamedewerker", "bediening") === "Bediening" && functiegroepVoor("horecamedewerker", "runner") === "Bediening");
test("groep: afwas en front office krijgen de standaard", functiegroepVoor("horecamedewerker", "afwas", true) === null && functiegroepVoor("frontoffice", "frontoffice") === null);
test("groep: onbekend geeft null", functiegroepVoor(null, null) === null && functiegroepVoor("iets", "anders") === null);

// Payload: alleen velden die de oude route ook stuurt
const k = { id: 12, firstName: "Fleur", lastName: "van Dijk", email: "fleur@voorbeeld.nl", phone: "", birthDate: "2002-03-14", city: "Amsterdam", nationality: "Nederlandse", language: "", functionType: "housekeeping", referralCode: null };
const p = planbordPayload(k, 345);
test("payload: id is het medewerkernummer als tekst", p.id === "345" && p.employeeId === 345 && p.candidateId === 12);
test("payload: functie zoals de oude route", p.function === "housekeeping" && planbordPayload({ ...k, functionType: "logistiek" }, 1).function === "orderpicker" && planbordPayload({ ...k, functionType: "frontoffice" }, 1).function === "front-office");
test("payload: branche zoals de oude route", p.branche === "Hotel" && planbordPayload({ ...k, functionType: "chef" }, 1).branche === "Restaurant");
test("payload: lege waarden worden null", p.phone === null && p.referralCode === null);
test("payload: taal valt terug op Nederlands", p.language === "Nederlands");
test("payload: geen applicationId, geen cv en geen intakeblok", !("applicationId" in p) && !("cv" in p) && !("intake" in p));
test("payload: alleen bekende velden", Object.keys(p).every((x) => ["id", "candidateId", "employeeId", "firstName", "lastName", "function", "email", "phone", "birthDate", "city", "nationality", "branche", "opdrachtgever", "contractType", "startDate", "language", "referralCode"].includes(x)));
test("payload: onbekende functie blijft leesbaar", planbordPayload({ ...k, functionType: "iets" }, 1).function === "iets" && Object.keys(PLANBORD_FUNCTIE).length === 5);

// Melding na de klik
const t1 = uitkomstTekst("Fleur", { status: "verzonden" }, { status: "verzonden" });
test("melding: alles gelukt", t1 === "Fleur staat in Medewerkers: onboardingmail verstuurd, doorgezet naar Planboard.");
const t2 = uitkomstTekst("Fleur", { status: "mislukt", reden: "template is niet actief" }, { status: "overgeslagen", reden: "testomgeving" });
test("melding: mail mislukt en testomgeving", t2.includes("niet verstuurd (template is niet actief)") && t2.includes("vanuit Medewerkers") && t2.includes("niet naar Planboard (testomgeving)"));
test("melding: geen streepjes als leesteken", ![t1, t2].some((x) => /[\u2013\u2014]/.test(x)));

// Schakelaar PLANBORD_PROFIEL
test("schakelaar: testomgeving vanzelf aan", planbordProfielAan({ TESTOMGEVING: "1" }));
test("schakelaar: testomgeving uit met 0", !planbordProfielAan({ TESTOMGEVING: "1", PLANBORD_PROFIEL: "0" }));
test("schakelaar: elders alleen met 1", !planbordProfielAan({}) && !planbordProfielAan({ PLANBORD_PROFIEL: "ja" }) && planbordProfielAan({ PLANBORD_PROFIEL: "1" }));

// Profiel voor Planboard (fictieve kandidaat)
const bediening = { functie: "horecamedewerker", eersteKeus: "bar", label: null, afwas: false, functies: null };
const intake: IntakeV2 = {
  _versie: 2,
  ervaring_duur: "2 tot 3 jaar",
  taken: { Uitserveren: { niveau: "zelfstandig" }, "Bestellingen opnemen": { niveau: "zelfstandig" }, Afrekenen: { niveau: "begeleiding" }, Tappen: { niveau: "geen" }, Onbekend: { niveau: null } },
  talen: [{ taal: "Nederlands", niveau: "uitgebreid", bron: "gesprek" }, { taal: "Engels", niveau: null, bron: "zelf" }],
  niet_terug: "Geen nachtdiensten", niet_terug_soort: "harde_grens", laat_thuis: "nee",
};
const beoordeling = { indruk: 80, communicatief: 85, representatief: 90, onderbouwing: "Open en duidelijk in het gesprek." };
const vol = planbordProfiel({ intake, beoordeling, beoordeeldAt: "2026-08-31T22:30:00Z", beoordeeldDoor: "Lotte Jansen", functie: bediening })!;
test("profiel: versie 1 en de twee cijfers op 100", vol.versie === 1 && vol.beoordeling?.algeheleIndruk === 80 && vol.beoordeling?.communicatie === 85);
test("profiel: datum in Nederlandse tijd", vol.beoordeling?.datum === "2026-09-01");
test("profiel: alleen de voornaam van de beoordelaar", vol.beoordeling?.door === "Lotte");
test("profiel: representatief en onderbouwing gaan niet mee", !JSON.stringify(vol).includes("90") && !JSON.stringify(vol).includes("Open en duidelijk") && !("representatief" in (vol.beoordeling || {})));
test("profiel: ervaring met duur en hoofdfunctie", vol.ervaring?.duur === "2 tot 3 jaar" && vol.ervaring?.functie === "Bediening restaurant en bar");
test("profiel: functies als lijst", Array.isArray(vol.functies) && vol.functies!.length === 1 && vol.functies![0] === "Bediening restaurant en bar");
test("profiel: alleen taken op niveau zelfstandig", JSON.stringify(vol.zelfstandigIn) === JSON.stringify(["Uitserveren", "Bestellingen opnemen"]));
test("profiel: talen met niveau, onbekend niveau is null", JSON.stringify(vol.talen) === JSON.stringify([{ taal: "Nederlands", niveau: "uitgebreid" }, { taal: "Engels", niveau: null }]));
test("profiel: harde grenzen in let op", vol.letOp?.length === 2 && vol.letOp[0] === "Geen nachtdiensten" && vol.letOp[1].includes("late"));
const voorkeur = planbordProfiel({ intake: { ...intake, niet_terug: "Liever geen spoelkeuken", niet_terug_soort: "voorkeur", laat_thuis: "ja" }, beoordeling, functie: bediening })!;
test("profiel: een voorkeur is geen let op", voorkeur.letOp === null);
test("profiel: zonder datum en naam blijven die null", voorkeur.beoordeling?.datum === null && voorkeur.beoordeling?.door === null);
const leeg = planbordProfiel({ intake: { _versie: 2 }, beoordeling: {}, functie: bediening })!;
test("profiel: lege intake geeft null per onderdeel, geen lege lijsten", leeg.beoordeling === null && leeg.ervaring === null && leeg.zelfstandigIn === null && leeg.talen === null && leeg.letOp === null);
test("profiel: alle sleutels zijn er altijd", ["versie", "beoordeling", "ervaring", "functies", "zelfstandigIn", "talen", "letOp"].every((x) => x in leeg) && Object.keys(leeg).length === 7);
test("profiel: niets bekend geeft geen blok", planbordProfiel({ intake: null, beoordeling: null, functie: bediening }) === null && planbordProfiel({ intake: null, beoordeling: { indruk: null, communicatief: null }, functie: bediening }) === null);
const alleenCijfers = planbordProfiel({ intake: null, beoordeling: { indruk: 72 }, functie: { functie: "logistiek", eersteKeus: "orderpicker" } })!;
test("profiel: alleen een beoordeling kan ook", alleenCijfers.beoordeling?.algeheleIndruk === 72 && alleenCijfers.beoordeling.communicatie === null && alleenCijfers.ervaring === null && alleenCijfers.functies?.[0] === "Orderpicken en inpakken");
const fout = planbordProfiel({ intake, beoordeling: { indruk: 0, communicatief: 101 }, functie: bediening })!;
test("profiel: cijfers buiten 1 tot 100 worden null", fout.beoordeling === null);
const tekstCijfer = planbordProfiel({ intake, beoordeling: { indruk: "80" as any, communicatief: 60.4 }, functie: bediening })!;
test("profiel: tekst telt niet als cijfer, een kommagetal wordt afgerond", tekstCijfer.beoordeling?.algeheleIndruk === null && tekstCijfer.beoordeling?.communicatie === 60);
test("profiel: ongeldige datum wordt null", planbordProfiel({ intake, beoordeling, beoordeeldAt: "geen datum", functie: bediening })!.beoordeling?.datum === null);

// Payload met en zonder profiel
const metProfiel = planbordPayload(k, 345, vol);
const zonder = planbordPayload(k, 345, null);
test("payload: zonder profiel precies de oude payload", JSON.stringify(zonder) === JSON.stringify(p) && !("profiel" in zonder));
test("payload: met profiel komt er alleen de sleutel profiel bij", "profiel" in metProfiel && Object.keys(metProfiel).filter((x) => x !== "profiel").sort().join() === Object.keys(p).sort().join());
test("payload: de bestaande velden blijven gelijk met profiel", Object.keys(p).every((x) => JSON.stringify((metProfiel as any)[x]) === JSON.stringify((p as any)[x])));

// Samenvatting voor de tijdlijn
test("samenvatting: telt de onderdelen", profielSamenvatting(vol) === "met profiel: beoordeling, ervaring, 2 taken, 2 talen, 2 keer let op");
test("samenvatting: enkelvoud en zonder profiel", profielSamenvatting({ ...leeg, zelfstandigIn: ["Uitserveren"], talen: [{ taal: "Engels", niveau: null }] }) === "met profiel: 1 taak, 1 taal" && profielSamenvatting(null) === "zonder profiel" && profielSamenvatting(leeg) === "met profiel");
test("samenvatting: geen inhoud uit het dossier", !profielSamenvatting(vol).includes("Lotte") && !profielSamenvatting(vol).includes("80") && !profielSamenvatting(vol).includes("nachtdiensten"));

// ─── De volledige zending (overstap 1 januari 2027) ───
// Planboard leest: applicationId (cv), intake.ervaringsduur.code (EXTRA-score), tags, referentie, contractgegevens.
const kn = { id: 4521, firstName: "Sanne", lastName: "Vermeer", email: "sanne@voorbeeld.nl", phone: "", birthDate: "2001-05-02", city: "Amsterdam", nationality: "", language: "Goed Nederlands, Goed Engels", functionType: "logistiek", referralCode: "" };
const vz = planbordPayload(kn, 77, null, { taal: "Engels", opdrachtgever: " Budbee ", contractType: "oproepkracht", startDate: "2026-12-08", cvOphaalbaar: true, interviewer: "Lea", ervaringDuur: "1 tot 2 jaar", talen: ["Nederlands", "Engels", "Pools", "engels"], vaardigheden: ["Orderpicken", "Orderpicken", " "], referentie: "Positief · J. de Vries, oud-leidinggevende" }) as any;
test("zending: het cv-nummer is het kandidaatnummer plus de basis", vz.applicationId === 1000004521 && cvNummer(4521) === CV_NUMMER_BASIS + 4521);
test("zending: het cv-nummer leidt terug naar de kandidaat, een gewoon sollicitatienummer niet", kandidaatUitCvNummer(1000004521) === 4521 && kandidaatUitCvNummer(812) === null && kandidaatUitCvNummer(CV_NUMMER_BASIS) === null && kandidaatUitCvNummer(2000000001) === null && kandidaatUitCvNummer(1000004521.5) === null);
test("zending: zonder ophaalbaar cv geen nummer", (planbordPayload(kn, 77, null, { taal: "Nederlands", cvOphaalbaar: false }) as any).applicationId === undefined);
test("zending: ervaringscode voor de EXTRA-score", vz.intake.ervaringsduur.code === "j1_2" && vz.intake.ervaringsduur.raw === "1 tot 2 jaar" && vz.intake.interviewer === "Lea" && vz.intake.functionType === "logistiek");
test("zending: alle zeven ervaringsduren hebben een code die Planboard kent", ["Geen ervaring", "Minder dan 6 maanden", "6 tot 12 maanden", "1 tot 2 jaar", "2 tot 3 jaar", "3 tot 5 jaar", "Meer dan 5 jaar"].map((d) => ervaringsduur(d)!.code).join() === "geen,m0_6,m6_12,j1_2,j2_3,j3_5,j5_plus");
test("zending: onbekende ervaring wordt nooit gegokt", ervaringsduur("een tijdje")!.code === "onbekend" && ervaringsduur("") === null && (planbordPayload(kn, 77, null, { taal: "Nederlands" }) as any).intake === undefined);
test("zending: talen als code voor de vlag, zonder dubbelen", vz.tags.talen.join() === "NL,EN,Pools" && taalCode("Duits") === "DE" && taalCode("Arabisch") === "Arabisch");
test("zending: zelfstandige taken als vaardigheden", vz.tags.vaardigheden.join() === "Orderpicken");
test("zending: referentie als een tekst met uitkomst en naam", vz.referentie.naam === "Positief · J. de Vries, oud-leidinggevende");
test("zending: opdrachtgever, contract en startdatum voor het contract in Planboard", vz.opdrachtgever === "Budbee" && vz.contractType === "oproepkracht" && vz.startDate === "2026-12-08" && vz.language === "Engels");
test("zending: onbekende nationaliteit blijft helemaal weg (null zou de werkvergunning wissen)", !("nationality" in vz) && (planbordPayload({ ...kn, nationality: "Poolse" }, 77, null, { taal: "Nederlands" }) as any).nationality === "Poolse");
test("zending: geen sterren, geen scores, geen opmerking", vz.sterren === undefined && vz.scores === undefined && vz.opmerking === undefined);
test("zending: een verkeerde startdatum gaat niet mee", (planbordPayload(kn, 77, null, { taal: "Nederlands", startDate: "8 december" }) as any).startDate === null);
test("zending: twee keer dezelfde invoer geeft precies dezelfde zending (opnieuw doorzetten)", JSON.stringify(planbordPayload(kn, 77, null, { taal: "Engels", opdrachtgever: "Budbee" })) === JSON.stringify(planbordPayload(kn, 77, null, { taal: "Engels", opdrachtgever: "Budbee" })));
test("referentie: positief, overgeslagen met reden, open is niets", referentieTekst({ referent: "J. de Vries, oud-leidinggevende", uitkomst: "positief" }) === "Positief · J. de Vries, oud-leidinggevende"
  && referentieTekst({ overgeslagen: true, overslaanReden: "eerste baan" }) === "Overgeslagen: eerste baan" && referentieTekst({ referent: "X" }) === null && referentieTekst(null) === null);
test("referentie: geen telefoonnummer en geen verslag in de tekst", !/06|verslag/.test(referentieTekst({ referent: "J. de Vries", telefoon: "0612345678", verslag: "verslag van het gesprek", uitkomst: "positief" } as any) || ""));

// ─── De template kiezen: de templates zoals ze nu op de live site staan ───
const tpl: TemplateKeuze[] = [
  { id: 3, naam: "Welkom bij EXTRA (NL/Budbee/Logistiek)", taal: "Nederlands", functiegroep: "logistiek", opdrachtgever: "Budbee" },
  { id: 4, naam: "Welkom bij EXTRA (NL/Kurhaus/Housekeeping)", taal: "Nederlands", functiegroep: "housekeeping", opdrachtgever: "Amrath Kurhaus" },
  { id: 5, naam: "Welkom bij EXTRA (NL)", taal: "Nederlands", functiegroep: "horeca", opdrachtgever: null, isStandaard: true },
  { id: 6, naam: "Welkom bij EXTRA (EN/Budbee/Logistiek)", taal: "Engels", functiegroep: "logistiek", opdrachtgever: "Budbee" },
  { id: 7, naam: "Welkom bij EXTRA (NL/GHAA/Housekeeping)", taal: "Nederlands", functiegroep: "housekeeping", opdrachtgever: "Amrath Amsterdam" },
  { id: 8, naam: "Welkom bij EXTRA (EN/Amrath/Housekeeping)", taal: "Engels", functiegroep: "housekeeping", opdrachtgever: "Amrath Amsterdam" },
  { id: 9, naam: "Welkom bij EXTRA (EN)", taal: "Engels", functiegroep: "horeca", opdrachtgever: null, isStandaard: true },
];
const kies = (taal: any, opdrachtgever?: string | null, functiegroep?: any) => templateVoorstel(tpl, { taal, opdrachtgever, functiegroep })?.id ?? null;
test("template: taal, opdrachtgever en functie samen", kies("Engels", "Budbee", "Logistiek") === 6 && kies("Nederlands", "budbee", "Logistiek") === 3);
test("template: de opdrachtgever in een andere schrijfwijze", kies("Nederlands", " AMRATH KURHAUS ", "Housekeeping") === 4);
test("template: zonder opdrachtgever de standaard in die taal", kies("Nederlands", null, "Bediening") === 5 && kies("Engels", "", "Housekeeping") === 9 && kies("Engels", null, null) === 9);
test("template: Engelstalig krijgt nooit de Nederlandse mail", kies("Engels", "Amrath Kurhaus", "Housekeeping") === 9 && tpl.find((t) => t.id === kies("Engels", "Onbekende klant", "Chef"))!.taal === "Engels");
test("template: onbekende opdrachtgever valt terug op de standaard", kies("Nederlands", "Nieuwe klant", "Chef") === 5);
test("template: geen taal gekozen is geen voorstel", kies(null, "Budbee", "Logistiek") === null);
test("template: niets passends in die taal is geen voorstel (nooit stil een andere taal)", templateVoorstel(tpl.filter((t) => t.taal === "Nederlands"), { taal: "Engels", opdrachtgever: "Budbee", functiegroep: "Logistiek" }) === null);
test("template: de functiegroep in eigen schrijfwijze (horeca is Bediening)", templateVoorstel([{ id: 1, naam: "a", taal: "Nederlands", functiegroep: "horeca", opdrachtgever: null }, { id: 2, naam: "b", taal: "Nederlands", functiegroep: "Housekeeping", opdrachtgever: null }], { taal: "Nederlands", functiegroep: "Bediening" })!.id === 1
  && templateVoorstel([{ id: 1, naam: "a", taal: "Nederlands", functiegroep: "horeca", opdrachtgever: null }, { id: 2, naam: "b", taal: "Nederlands", functiegroep: "Housekeeping", opdrachtgever: null }], { taal: "Nederlands", functiegroep: "Housekeeping" })!.id === 2);
test("opdrachtgevers: de lijst uit de templates, zonder dubbelen", opdrachtgeversUit(tpl).join("|") === "Amrath Amsterdam|Amrath Kurhaus|Budbee");
test("mailtaal: de gesprekstaal met Job gaat voor", mailtaalVoorstel("en", "Nederlands") === "Engels" && mailtaalVoorstel("nl", "Engels") === "Nederlands");
test("mailtaal: het vrije taalveld van oudere kandidaten", mailtaalVoorstel(null, "Goed Nederlands, Goed Engels") === "Nederlands" && mailtaalVoorstel(null, "Goed Engels") === "Engels" && mailtaalVoorstel(null, "Basis Nederlands, Goed Engels") === "Engels" && mailtaalVoorstel(null, "Engels, Nederlands") === "Nederlands");
test("mailtaal: onbekend is geen voorstel, de planner kiest", mailtaalVoorstel(null, "") === null && mailtaalVoorstel(null, null) === null && mailtaalVoorstel(null, "Spaans") === null);

// ─── Het Onboarding-overzicht ───
const st = (o: Partial<OnboardingStand>): OnboardingStand => ({ nieuw: true, medewerker: true, mail: { status: "verzonden" }, planbord: { status: "verzonden" }, ...o });
const a1 = onboardingActie(st({ medewerker: false, mail: { status: "nog_niet" }, planbord: { status: "nog_niet" } }), 3);
test("overzicht: nog aanmaken, met hoe lang iemand wacht", a1.tab === "actie" && a1.wat === "Medewerker aanmaken" && a1.reden === "Wacht 3 dagen" && a1.knop === "aanmaken" && a1.kleur === "geel");
const a2 = onboardingActie(st({ planbord: { status: "mislukt" } }));
test("overzicht: Planboard mislukt geeft de knop Opnieuw naar Planboard", a2.tab === "actie" && a2.wat === "Niet in Planboard" && a2.knop === "planbord" && a2.kleur === "rood" && a2.reden === "Planboard gaf een fout · mail is verstuurd");
const a3 = onboardingActie(st({ mail: { status: "mislukt", uitleg: "Bijlage kon niet geladen worden" } }));
test("overzicht: mail mislukt geeft de knop Mail versturen", a3.tab === "actie" && a3.wat === "Onboardingmail niet verstuurd" && a3.knop === "mail" && a3.reden === "Bijlage kon niet geladen worden · staat in Planboard");
test("overzicht: bewust geen mail gekozen blijft zichtbaar als actie", onboardingActie(st({ mail: { status: "overgeslagen", uitleg: "Geen mail gekozen" } })).knop === "mail");
test("overzicht: alles gelukt is Klaar, zonder knop", onboardingActie(st({})).tab === "klaar" && onboardingActie(st({})).knop === null);
test("overzicht: eerder aangenomen heeft nooit een knop", onboardingActie(st({ nieuw: false, medewerker: false, mail: { status: "nog_niet" }, planbord: { status: "nog_niet" } })).tab === "eerder" && onboardingActie(st({ nieuw: false, medewerker: false })).knop === null);
test("overzicht: alleen de nieuwe flow legt vast via welke stap iemand is geaccepteerd", viaNieuweFlow({ geaccepteerdVia: "ref_doc_check" }) && viaNieuweFlow({ geaccepteerdVia: "extra_check" }) && !viaNieuweFlow({ geaccepteerdVia: null }) && !viaNieuweFlow(null));

// ─── Oude scores ───
test("oude scores: softskills komen onder communicatief, zonder omrekenen", JSON.stringify(oudeScores({ softSkillsScore: 78, serviceScore: 64, barScore: 52, dinerScore: 70 })) === JSON.stringify({ communicatief: 78, bediening: 64, bar: 52, diner: 70 }));
test("oude scores: niets bekend is niets tonen", oudeScores({}) === null && oudeScores({ softSkillsScore: null }) === null);
test("oude scores: een waarde buiten 0 tot 100 wordt niet getoond", oudeScores({ softSkillsScore: 140, barScore: 50 })!.communicatief === null && oudeScores({ softSkillsScore: 140, barScore: 50 })!.bar === 50);

console.log(`\n${geslaagd} geslaagd, ${gefaald} gefaald`);
process.exit(gefaald > 0 ? 1 : 0);
