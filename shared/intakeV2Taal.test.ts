/**
 * Huistests: de kennismaking in het Engels (akkoord Max, 30 november 2026).
 * Run met:  npx tsx shared/intakeV2Taal.test.ts
 * De namen van kandidaten en werkgevers zijn fictief.
 */
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { EN, beginTaal, kleinEn, lijstEn, samenvattingEn, urenTekstEn, vertaal, vertaalOpties, vul } from "./intakeV2Taal";
import {
  BINDING, CERTIFICATEN, CONTACT, KANALEN, KEUZEFACTOREN, KLEDING, KLEDING_PER_FUNCTIE, LAAT_THUIS, LASTMINUTE, LOCATIES, PATROON, PRIORITEITEN,
  SAMENWERKEN, START_HULP, TAAKNIVEAUS, TAALNIVEAUS, TALEN_MEER, TALEN_VAST, VERVOER, ervaringsvraag, extraTakenVoor, functievragen, kledingTekst,
  samenvattingRegels, takenVoor, type FunctieCtx, type IntakeV2,
} from "./intakeV2";
import { DAGDELEN, DAGEN } from "./sollicitantRegels";

let geslaagd = 0;
let gefaald = 0;
function test(naam: string, ok: boolean, uitleg = "") {
  if (ok) { geslaagd++; console.log(`✓ ${naam}`); }
  else { gefaald++; console.log(`✗ ${naam}${uitleg ? ` (${uitleg})` : ""}`); }
}
const zonder = (lijst: string[]) => lijst.filter((x) => !(x in EN));

// ─── Elke tekst die het scherm in het Engels zet, heeft een vertaling ──
const scherm = readFileSync(fileURLToPath(new URL("../client/src/pages/dashboard/sollicitanten/IntakeV2.tsx", import.meta.url)), "utf-8");
const uitScherm = (re: RegExp) => Array.from(scherm.matchAll(re)).map((m) => m[1]);
const vertaald = uitScherm(/vertaal\(taal, "((?:[^"\\]|\\.)+)"\)/g);
const ingevuld = uitScherm(/vul\(taal, "((?:[^"\\]|\\.)+)",/g);
const gezegd = uitScherm(/zeg\("((?:[^"\\]|\\.)+)"\)/g);
test("Het scherm vraagt om vertalingen (de zoekopdracht werkt)", vertaald.length >= 35 && ingevuld.length >= 2 && gezegd.length >= 3, `${vertaald.length}/${ingevuld.length}/${gezegd.length}`);
test("Elke vaste tekst die het scherm vertaalt, staat in de lijst", zonder([...vertaald, ...ingevuld, ...gezegd]).length === 0, zonder([...vertaald, ...ingevuld, ...gezegd]).join(" | "));
const nogNl = uitScherm(/<Vraag [^>]*tekst="([^"]+)"/g);
test("Alleen de vragen voor de interviewer zelf staan nog vast in het Nederlands", nogNl.sort().join(" | ") === ["Hoeveel ervaring heeft de kandidaat in deze functie, alles bij elkaar?", "Leg de app uit", "Vat samen en vraag of het klopt"].join(" | "), nogNl.join(" | "));

// ─── Antwoordkeuzes ──
const labels = (l: readonly { label: string; uitleg?: string }[]) => l.flatMap((o) => [o.label, ...(o.uitleg ? [o.uitleg] : [])]);
const keuzes = [
  ...PRIORITEITEN, ...KEUZEFACTOREN, ...BINDING, ...START_HULP, ...VERVOER, ...CERTIFICATEN, ...TALEN_VAST, ...TALEN_MEER, ...DAGEN, "Anders",
  ...labels(LOCATIES), ...labels(SAMENWERKEN), ...labels(CONTACT), ...labels(KANALEN), ...labels(LAAT_THUIS), ...labels(KLEDING),
  ...labels(PATROON), ...labels(LASTMINUTE), ...labels(TAALNIVEAUS), ...labels(TAAKNIVEAUS), ...DAGDELEN.flatMap((d) => [d.label, d.tijd]),
];
test("Elke antwoordkeuze heeft een Engels label", zonder(keuzes).length === 0, zonder(keuzes).join(" | "));

// ─── Taken, aanvullende vragen en werkkleding, voor elke functie ──
const functies: FunctieCtx[] = [
  { functie: "housekeeping", eersteKeus: "housekeeping" }, { functie: "frontoffice", eersteKeus: "frontoffice" },
  { functie: "chef", eersteKeus: "keuken" }, { functie: "chef", eersteKeus: null }, { functie: "horecamedewerker", eersteKeus: "afwas", afwas: true },
  { functie: "horecamedewerker", eersteKeus: "bar" }, { functie: "horecamedewerker", eersteKeus: "fb" }, { functie: "horecamedewerker", eersteKeus: "banqueting" },
  { functie: "horecamedewerker", eersteKeus: "bediening" }, { functie: "horecamedewerker", eersteKeus: "runner" }, { functie: "horecamedewerker", eersteKeus: "dinerloper" },
  { functie: "horecamedewerker", eersteKeus: null, label: "events" }, { functie: "horecamedewerker", eersteKeus: "bediening", label: "events", functies: ["bar", "runner"] },
  { functie: "logistiek", eersteKeus: "orderpicker" }, { functie: "logistiek", eersteKeus: "heftruck" }, { functie: "logistiek", eersteKeus: null },
];
const taken = functies.flatMap((f) => [...takenVoor(f), ...extraTakenVoor(f)]);
test("Elke taak van elke functie heeft een Engelse naam", zonder(taken).length === 0, Array.from(new Set(zonder(taken))).join(" | "));
const fvragen = functies.flatMap((f) => functievragen(f));
test("Elke aanvullende vraag per functie heeft een Engelse versie", zonder(fvragen).length === 0, Array.from(new Set(zonder(fvragen))).join(" | "));
const kleding = [...Object.values(KLEDING_PER_FUNCTIE), ...functies.map((f) => kledingTekst(f)).filter((x): x is string => !!x)];
test("De werkkleding van elke functie heeft een Engelse versie", zonder(kleding).length === 0, zonder(kleding).join(" | "));

// ─── De lijst zelf ──
const waarden = Object.values(EN);
test("Geen lege vertalingen", waarden.every((x) => x.trim().length > 0));
test("Geen gedachtestreepjes in de Engelse teksten", waarden.every((x) => !/[–—]/.test(x)));
test("Invulplekken blijven gelijk", Object.entries(EN).every(([nl, en]) => (nl.match(/\{\w+\}/g) || []).sort().join() === (en.match(/\{\w+\}/g) || []).sort().join()));
test("Ruim 190 teksten in de lijst", Object.keys(EN).length >= 190, String(Object.keys(EN).length));

// ─── Vertalen ──
test("Nederlands: de tekst blijft zoals hij is", vertaal("nl", "Wat hoop je vooral uit EXTRA te halen?") === "Wat hoop je vooral uit EXTRA te halen?" && vertaal(undefined, "Ja") === "Ja");
test("Engels: de tekst uit de lijst", vertaal("en", "Mogen we je bellen als er op het laatste moment iemand uitvalt?") === "Can we call you if someone drops out at the last minute?");
test("Eigen tekst zonder vertaling blijft staan zoals getypt", vertaal("en", "Werkte als sous-chef") === "Werkte als sous-chef");
test("Invullen: voornaam in het Engels", vul("en", "Leuk dat je er bent, {voornaam}. We kijken vandaag welk werk bij je past en laten je zien hoe EXTRA werkt.", { voornaam: "Sam" }).startsWith("Great to have you here, Sam."));
const opties = vertaalOpties("en", LASTMINUTE);
test("Keuzes in het Engels: zelfde codes, dus hetzelfde opgeslagen antwoord", opties.map((o) => o.code).join() === LASTMINUTE.map((o) => o.code).join() && opties[0].label === "Yes, feel free to call");
test("Keuzes in het Nederlands: ongewijzigd", JSON.stringify(vertaalOpties("nl", LASTMINUTE)) === JSON.stringify(LASTMINUTE));
test("Uitleg bij een keuze ook in het Engels", vertaalOpties("en", TAALNIVEAUS)[0].uitleg === "Understands short instructions");
test("De lijst zelf wordt niet aangepast", LASTMINUTE[0].label === "Ja, bel maar");

// ─── Welke taal bij het openen ──
test("Eerdere keuze van de interviewer gaat voor", beginTaal("nl", "en", "en") === "nl" && beginTaal("en", "nl", "nl") === "en");
test("Anders de taal van het gesprek met Job", beginTaal(undefined, "en", "nl") === "en" && beginTaal(null, "nl", "en") === "nl");
test("Geen gesprek met Job: de taal van de aanmelding", beginTaal(undefined, null, "en") === "en" && beginTaal(undefined, undefined, "nl") === "nl");
test("Niets bekend of onzin: Nederlands", beginTaal(undefined, undefined, undefined) === "nl" && beginTaal("fr", "de", "es") === "nl");

// ─── Voorlezen ──
test("Ervaringsvraag met werkgever in het Engels", ervaringsvraag("Hotel Voorbeeld", "en") === "You worked at Hotel Voorbeeld. What did a normal shift look like for you?");
test("Ervaringsvraag zonder werkgever in het Engels", ervaringsvraag(null, "en") === "What did a normal shift look like at your last job?");
test("Ervaringsvraag in het Nederlands ongewijzigd", ervaringsvraag("Hotel Voorbeeld") === "Je hebt bij Hotel Voorbeeld gewerkt. Hoe zag een normale dienst er voor jou uit?" && ervaringsvraag(null, "nl") === "Hoe zag een normale dienst er voor jou uit op je laatste werkplek?");
test("Lijst in het Engels", lijstEn(["a"]) === "a" && lijstEn(["a", "b"]) === "a and b" && lijstEn(["a", "b", "c"]) === "a, b and c");
test("Kleine letter, behalve een afkorting", kleinEn("Working hours") === "working hours" && kleinEn("EXTRA app") === "EXTRA app");
test("Uren in het Engels", urenTekstEn({ uren_min: 16, uren_max: 12 }) === "12 to 16 hours a week" && urenTekstEn({ uren: 24 }) === "24 hours a week" && urenTekstEn({ uren_min: 8 }) === "at least 8 hours a week" && urenTekstEn({}) === null);

const vol: IntakeV2 = {
  _versie: 2, prioriteiten: ["Voldoende uren", "Gezelligheid en contact"], locaties: "vast", keuzefactoren: ["Werktijden"], uren: 24,
  contact: "regelmatig", niet_terug: "Geen pauze krijgen.", niet_terug_soort: "harde_grens",
};
const en = samenvattingRegels(vol, "Sam", "en"), nl = samenvattingRegels(vol, "Sam");
test("Samenvatting: zin 1 in het Engels", en[0] === "If I understand you correctly, you're mainly looking for enough hours and a good atmosphere and people, and you prefer working at places you know.", en[0]);
test("Samenvatting: zin 2 in het Engels", en[1] === "When choosing a shift, you mainly look at working hours, and you'd like to work about 24 hours a week.", en[1]);
test("Samenvatting: harde grens zoals getypt (Nederlands)", en[2] === "You like us to check in with you now and then, and a firm limit for you is: geen pauze krijgen.", en[2]);
test("Samenvatting: evenveel zinnen als in het Nederlands", en.length === nl.length && nl.length === 3);
test("Samenvatting in het Nederlands ongewijzigd", nl[0] === "Als ik je goed begrijp, zoek je vooral voldoende uren en gezelligheid en contact, en werk je het liefst op vertrouwde plekken.");
test("Samenvatting: alleen uren", JSON.stringify(samenvattingEn({ prioriteiten: [], keuzefactoren: [], uren: 12 })) === JSON.stringify(["You'd like to work about 12 hours a week."]));
test("Samenvatting: alleen afwisseling", samenvattingEn({ prioriteiten: [], keuzefactoren: [], locaties: "afwisseling" })[0] === "If I understand you correctly, you're mainly looking for work that suits you, and you enjoy variety.");
test("Samenvatting: zelf getypt bij Anders blijft staan", samenvattingRegels({ _versie: 2, prioriteiten: ["Anders"], prioriteiten_anders: "Werken met vrienden" }, "Sam", "en")[0] === "If I understand you correctly, you're mainly looking for werken met vrienden.");
test("Samenvatting: harde grens zonder contact", samenvattingEn({ prioriteiten: [], keuzefactoren: [], niet_terug: "Nachtdiensten", niet_terug_soort: "harde_grens" })[0] === "A firm limit for you is: nachtdiensten.");
test("Samenvatting: een voorkeur is geen harde grens en komt er niet in", samenvattingEn({ prioriteiten: [], keuzefactoren: [], niet_terug: "Nachtdiensten", niet_terug_soort: "voorkeur" }).length === 0);
test("Samenvatting: leeg blijft leeg", samenvattingRegels({ _versie: 2 }, "Sam", "en").length === 0);

console.log(`\n${geslaagd} geslaagd, ${gefaald} gefaald`);
process.exit(gefaald > 0 ? 1 : 0);
