/**
 * Huistests: de uitsnede van de dossierfoto rond het gezicht (akkoord Max, 30 november 2026).
 * Run met:  npx tsx shared/fotoUitsnede.test.ts
 */
import { GEZICHT_HOOGTE, GEZICHT_KEER, KLEINSTE_DEEL, fotoUitsnede, grootsteGezicht, middenUitsnede, naarToe, videoPlek, type Uitsnede, type Vak } from "./fotoUitsnede";

let geslaagd = 0;
let gefaald = 0;
function test(naam: string, ok: boolean, uitleg = "") {
  if (ok) { geslaagd++; console.log(`✓ ${naam}`); }
  else { gefaald++; console.log(`✗ ${naam}${uitleg ? ` (${uitleg})` : ""}`); }
}
const bijna = (a: number, b: number, marge = 0.01) => Math.abs(a - b) <= marge;
const binnen = (u: Uitsnede, b: number, h: number) => u.x >= 0 && u.y >= 0 && u.x + u.z <= b + 0.001 && u.y + u.z <= h + 0.001 && u.z > 0;

const B = 1920, H = 1440;

// ─── Geen gezicht ──
const midden = fotoUitsnede(null, B, H);
test("Geen gezicht: het middelste vierkant, zoals de foto altijd was", midden.z === 1440 && midden.x === 240 && midden.y === 0);
test("Staand beeld: ook het midden", JSON.stringify(middenUitsnede(1080, 1920)) === JSON.stringify({ x: 0, y: 420, z: 1080 }));
test("Beeld zonder maat: geen fout", fotoUitsnede(null, 0, 0).z === 1 && fotoUitsnede({ x: 1, y: 1, b: 5, h: 5 }, NaN, 100).z === 1);
test("Onbruikbaar vak telt als geen gezicht", JSON.stringify(fotoUitsnede({ x: 10, y: 10, b: 0, h: 50 }, B, H)) === JSON.stringify(midden) && JSON.stringify(fotoUitsnede({ x: NaN, y: 10, b: 50, h: 50 }, B, H)) === JSON.stringify(midden));

// ─── Gezicht in beeld ──
const gezicht: Vak = { x: 860, y: 600, b: 200, h: 220 };
const u = fotoUitsnede(gezicht, B, H);
test("Gezicht gevonden: flink ingezoomd ten opzichte van het midden", u.z === 220 * GEZICHT_KEER && u.z < midden.z * 0.5);
test("Het gezicht vult ruim 40 procent van de hoogte", gezicht.h / u.z > 0.4 && gezicht.h / u.z < 0.5);
test("Het gezicht staat horizontaal in het midden", bijna(gezicht.x + gezicht.b / 2, u.x + u.z / 2));
test("Het midden van het gezicht staat iets onder het midden: ruimte voor het haar", bijna((gezicht.y + gezicht.h / 2 - u.y) / u.z, GEZICHT_HOOGTE));
test("Boven het gezicht blijft ruimte voor het haar, eronder voor de schouders", (gezicht.y - u.y) / u.z > 0.25 && (u.y + u.z - (gezicht.y + gezicht.h)) / u.z > 0.2);
test("Breed gezicht telt met de breedte", fotoUitsnede({ x: 800, y: 600, b: 300, h: 200 }, B, H).z === 300 * GEZICHT_KEER);

// ─── Dichterbij en verder weg: het gezicht blijft even groot op de foto ──
const dichtbij = fotoUitsnede({ x: 700, y: 400, b: 400, h: 440 }, B, H), veraf = fotoUitsnede({ x: 900, y: 600, b: 150, h: 165 }, B, H);
test("Dichtbij of verder weg: het gezicht is even groot op de foto", bijna(440 / dichtbij.z, 165 / veraf.z));
const heelVer = fotoUitsnede({ x: 950, y: 700, b: 40, h: 44 }, B, H);
test("Heel ver weg: niet verder inzoomen dan de foto scherp blijft", heelVer.z === H * KLEINSTE_DEEL);
const heelDichtbij = fotoUitsnede({ x: 400, y: 100, b: 1000, h: 1100 }, B, H);
test("Heel dichtbij: nooit groter dan het beeld", heelDichtbij.z === H && binnen(heelDichtbij, B, H));

// ─── Altijd binnen het beeld ──
const hoeken: Vak[] = [{ x: 0, y: 0, b: 180, h: 200 }, { x: 1740, y: 0, b: 180, h: 200 }, { x: 0, y: 1240, b: 180, h: 200 }, { x: 1740, y: 1240, b: 180, h: 200 }, { x: -50, y: -40, b: 180, h: 200 }, { x: 1850, y: 1400, b: 180, h: 200 }];
test("Gezicht in een hoek of half buiten beeld: de uitsnede blijft binnen het beeld", hoeken.every((g) => binnen(fotoUitsnede(g, B, H), B, H)));
test("Gezicht linksboven: de uitsnede schuift tegen de rand", fotoUitsnede(hoeken[0], B, H).x === 0 && fotoUitsnede(hoeken[0], B, H).y === 0);
test("Staand beeld (iPad rechtop): binnen het beeld", binnen(fotoUitsnede({ x: 400, y: 700, b: 260, h: 280 }, 1080, 1920), 1080, 1920));

// ─── Meer mensen in beeld ──
const voor: Vak = { x: 500, y: 400, b: 300, h: 320 }, achter: Vak = { x: 1500, y: 300, b: 80, h: 90 };
test("Twee gezichten: wie het dichtst bij zit", grootsteGezicht([achter, voor]) === voor && grootsteGezicht([voor, achter]) === voor);
test("Niemand: geen gezicht", grootsteGezicht([]) === null && grootsteGezicht([null, undefined]) === null);

// ─── Rustig meebewegen ──
const van: Uitsnede = { x: 240, y: 0, z: 1440 }, naar: Uitsnede = { x: 700, y: 400, z: 500 };
const stap1 = naarToe(van, naar, 0.2);
test("Eén stap gaat een stukje richting het doel", stap1.x > van.x && stap1.x < naar.x && stap1.z < van.z && stap1.z > naar.z);
let s = van;
for (let n = 0; n < 60; n++) s = naarToe(s, naar, 0.2);
test("Na een seconde staat het beeld op het doel", s.x === naar.x && s.y === naar.y && s.z === naar.z);
test("Op het doel blijft het beeld staan", JSON.stringify(naarToe(naar, naar, 0.2)) === JSON.stringify(naar));
let t: Uitsnede = { x: 0, y: 0, z: 288 };
let klopt = true;
for (let n = 0; n < 40; n++) { t = naarToe(t, { x: 1200, y: 900, z: 520 }, 0.2); if (!binnen(t, B, H)) klopt = false; }
test("Onderweg blijft de uitsnede binnen het beeld", klopt);

// ─── Het live beeld in de cirkel (gespiegeld) ──
const plek = videoPlek(u, B, H, 240);
const schaal = 240 / u.z;
test("De uitsnede vult precies de cirkel", bijna(plek.breedte, B * schaal) && bijna(plek.hoogte, H * schaal) && bijna(plek.boven, -u.y * schaal));
test("Gespiegeld: links in de camera staat rechts in beeld", bijna(plek.links, -(B - u.x - u.z) * schaal));
const heel = videoPlek(midden, B, H, 240);
test("Zonder gezicht: het midden van het beeld, zoals voorheen", bijna(heel.hoogte, 240) && bijna(heel.breedte, 320) && bijna(heel.links, -40) && heel.boven === 0);
// Een punt rechts in de camera (x = 1500) komt links van het midden in de cirkel: gespiegeld.
const puntX = (xCamera: number, w: Uitsnede) => { const p = videoPlek(w, B, H, 240); return p.links + (B - xCamera) * (240 / w.z); };
test("Het midden van het gezicht staat in het midden van de cirkel", bijna(puntX(gezicht.x + gezicht.b / 2, u), 120, 0.5));

console.log(`\n${geslaagd} geslaagd, ${gefaald} gefaald`);
process.exit(gefaald > 0 ? 1 : 0);
