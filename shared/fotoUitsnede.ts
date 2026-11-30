/**
 * De foto voor het dossier: welk vierkant van het camerabeeld komt op de foto.
 *
 * De camera van een iPad kijkt wijd, waardoor het gezicht klein in beeld staat. Het apparaat zoekt
 * daarom zelf het gezicht (client/src/pages/dashboard/sollicitanten/Intake.tsx) en hier staat wat er
 * dan wordt uitgesneden: het hoofd en de bovenkant van de schouders. Het live beeld en de foto
 * gebruiken dezelfde uitsnede, zodat de interviewer ziet wat er op de foto komt.
 *
 * Puur rekenwerk in beeldpunten van de camera, getest in shared/fotoUitsnede.test.ts.
 */

/** Een rechthoek in het camerabeeld: linksboven (x, y), breedte en hoogte. */
export interface Vak { x: number; y: number; b: number; h: number }
/** Een vierkant in het camerabeeld: linksboven (x, y) en de zijde. */
export interface Uitsnede { x: number; y: number; z: number }

/**
 * Het vierkant is zo veel keer de maat van het gevonden gezicht. Het gevonden vak loopt ongeveer van de
 * wenkbrauwen tot de kin; met 2,3 vult het hoofd (haar tot kin) ruim 60 procent van de hoogte en is de
 * bovenkant van de schouders nog te zien. Kleiner getal: dichter op het gezicht.
 */
export const GEZICHT_KEER = 2.3;
/** Het midden van het gevonden gezicht ligt op dit deel van de hoogte, zodat het haar er boven nog op staat. */
export const GEZICHT_HOOGTE = 0.52;
/** Kleiner dan dit deel van het beeld wordt de uitsnede niet: verder inzoomen geeft een korrelige foto. */
export const KLEINSTE_DEEL = 0.2;

const getal = (n: unknown) => typeof n === "number" && Number.isFinite(n);
const tussen = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Het grootste bruikbare gezicht: staat er iemand op de achtergrond, dan telt wie het dichtst bij zit. */
export function grootsteGezicht(vakken: (Vak | null | undefined)[]): Vak | null {
  let beste: Vak | null = null;
  for (const v of vakken) {
    if (!v || !getal(v.x) || !getal(v.y) || !getal(v.b) || !getal(v.h) || v.b <= 0 || v.h <= 0) continue;
    if (!beste || v.b * v.h > beste.b * beste.h) beste = v;
  }
  return beste;
}

/** Het middelste vierkant van het beeld: zo was de foto altijd, en zo blijft hij als er geen gezicht is gevonden. */
export function middenUitsnede(beeldB: number, beeldH: number): Uitsnede {
  const z = Math.max(1, Math.min(beeldB, beeldH));
  return { x: (beeldB - z) / 2, y: (beeldH - z) / 2, z };
}

/**
 * Het vierkant rond het gezicht: hoofd en bovenkant van de schouders. Altijd binnen het beeld.
 * Geen gezicht (of een beeld zonder maat): het middelste vierkant.
 */
export function fotoUitsnede(gezicht: Vak | null | undefined, beeldB: number, beeldH: number): Uitsnede {
  if (!getal(beeldB) || !getal(beeldH) || beeldB <= 0 || beeldH <= 0) return { x: 0, y: 0, z: 1 };
  const g = grootsteGezicht([gezicht]);
  if (!g) return middenUitsnede(beeldB, beeldH);
  const kort = Math.min(beeldB, beeldH);
  const z = tussen(Math.max(g.b, g.h) * GEZICHT_KEER, kort * KLEINSTE_DEEL, kort);
  const x = tussen(g.x + g.b / 2 - z / 2, 0, beeldB - z);
  const y = tussen(g.y + g.h / 2 - z * GEZICHT_HOOGTE, 0, beeldH - z);
  return { x, y, z };
}

/** Een stap van de huidige uitsnede naar het doel, zodat het beeld rustig meebeweegt en niet verspringt. */
export function naarToe(nu: Uitsnede, doel: Uitsnede, deel: number): Uitsnede {
  const d = tussen(deel, 0, 1);
  const stap = (a: number, b: number) => (Math.abs(b - a) < 0.5 ? b : a + (b - a) * d);
  return { x: stap(nu.x, doel.x), y: stap(nu.y, doel.y), z: stap(nu.z, doel.z) };
}

/**
 * Waar het (gespiegelde) videobeeld moet staan zodat precies de uitsnede de cirkel vult.
 * Het beeld is gespiegeld, zoals in een spiegel: links in de camera staat rechts in beeld.
 */
export function videoPlek(u: Uitsnede, beeldB: number, beeldH: number, cirkel: number): { breedte: number; hoogte: number; links: number; boven: number } {
  const s = cirkel / Math.max(1, u.z);
  return { breedte: beeldB * s, hoogte: beeldH * s, links: -(beeldB - u.x - u.z) * s, boven: -u.y * s };
}
