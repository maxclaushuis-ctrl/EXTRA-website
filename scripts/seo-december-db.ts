/**
 * SEO-ronde december 2026, de delen die in de DATABASE staan (akkoord Max, 2 december 2026).
 *
 * 1. Vacature kok-amsterdam-marriott-fulltime: loon "20 tot 24" (de pagina toont dan "€20 tot €24",
 *    Google Jobs krijgt minValue 20 en maxValue 24) en een titel waarvan de H1 "Kok bij Marriott
 *    Amsterdam" wordt.
 * 2. Blog betrouwbaar-horeca-uitzendbureau-kiezen: auteur Eveline Smits, bronlinks, de Wtta-aanmelding
 *    van EXTRA en "laatst gecontroleerd". Alleen gerichte vervangingen in de bestaande tekst: is een
 *    stuk in de database anders dan verwacht, dan blijft die blog ongemoeid en meldt het script dat.
 *
 *   npx tsx scripts/seo-december-db.ts          voorvertoning, PRODUCTIE; schrijft niets
 *   npx tsx scripts/seo-december-db.ts --ja     voert door, met back-up per rij
 *   --dev                                        in de database van deze omgeving
 *
 * Twee keer draaien is veilig: wat al is aangepast, wordt overgeslagen.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { blogPosts, vacancyPosts } from "@shared/schema";

const argv = process.argv.slice(2);
const naarDev = argv.includes("--dev");
const ja = argv.includes("--ja");

const VACATURE = "kok-amsterdam-marriott-fulltime";
const VACATURE_NIEUW = { salaryMin: "20 tot 24", title: "Kok Amsterdam, zelfstandig werkende kok bij Marriott (Fulltime)" };
const BLOG = "betrouwbaar-horeca-uitzendbureau-kiezen";
const BLOG_AUTEUR = "Eveline Smits";
/** [oud, nieuw]: dezelfde wijziging als in content/blog/betrouwbaar-horeca-uitzendbureau-kiezen.html. */
const BLOG_VERVANG: [string, string][] = [
 [
  "<p>Temper is het er niet mee eens en is in juli in cassatie gegaan bij de Hoge Raad. Die procedure loopt nog, dus het laatste woord is niet gesproken. Maar de richting is duidelijk genoeg om je planning niet op het tegendeel te bouwen: platforms die zzp'ers inzetten voor regulier horecawerk worden steeds vaker langs de uitzendmeetlat gelegd.</p>",
  "<p>Temper is het er niet mee eens en is in juli in <a href=\"https://go.temper.works/en-nl/newsroom/temper-appeals-at-supreme-court-what-it-means\" target=\"_blank\" rel=\"noopener\">cassatie gegaan bij de Hoge Raad</a>. Die procedure loopt nog, dus het laatste woord is niet gesproken. Maar de richting is duidelijk genoeg om je planning niet op het tegendeel te bouwen: platforms die zzp'ers inzetten voor regulier horecawerk worden steeds vaker langs de uitzendmeetlat gelegd.</p>"
 ],
 [
  "<p>EXTRA B.V. is geregistreerd volgens de NEN 4400-1-norm, met onafhankelijke controle op de afdracht van loonheffingen en btw. Wat dat precies inhoudt en waarom het voor jouw aansprakelijkheid uitmaakt, staat uitgelegd op de pagina over <a href=\"/nen-4400-1-certificering\">NEN 4400-1</a>. Hoe we van aanvraag tot medewerker op de vloer werken, lees je in <a href=\"/horeca-uitzendbureau-amsterdam-werkwijze\">onze werkwijze</a>.</p>",
  "<p>EXTRA B.V. is geregistreerd volgens de NEN 4400-1-norm, met onafhankelijke controle op de afdracht van loonheffingen en btw. Wat dat precies inhoudt en waarom het voor jouw aansprakelijkheid uitmaakt, staat uitgelegd op de pagina over <a href=\"/nen-4400-1-certificering\">NEN 4400-1</a>, waar je ook zelf onze registratie kunt controleren. Voor de Wtta heeft EXTRA zich op 2 november 2026 aangemeld bij de Nederlandse Autoriteit Uitleenmarkt, voor de overgangsregeling. Hoe we van aanvraag tot medewerker op de vloer werken, lees je in <a href=\"/horeca-uitzendbureau-amsterdam-werkwijze\">onze werkwijze</a>.</p>"
 ],
 [
  "<p><em>Dit artikel is algemene informatie, geen juridisch advies. De cassatie in de Temper-zaak loopt en de Wtta-tijdlijn kan nog schuiven; we werken dit artikel bij als dat gebeurt. Laatst gecontroleerd: augustus 2026.</em></p>",
  "<h2>Bronnen</h2>\n<ul>\n  <li><a href=\"https://www.loyensloeff.com/nl/insights/news--events/news/gerechtshof-amsterdam-temper-werkers-kwalificeren-als-uitzendkrachten/\" target=\"_blank\" rel=\"noopener\">Loyens &amp; Loeff: Gerechtshof Amsterdam, Temper-werkers kwalificeren als uitzendkrachten</a> (uitspraak van 16 juni 2026)</li>\n  <li><a href=\"https://go.temper.works/en-nl/newsroom/temper-appeals-at-supreme-court-what-it-means\" target=\"_blank\" rel=\"noopener\">Temper: cassatie bij de Hoge Raad</a> (standpunt van Temper zelf)</li>\n  <li><a href=\"https://www.grantthornton.nl/insights/themas/wtta-terbeschikkingstelling-van-arbeid/wtta-meld-je-voor-31-december-aan-voor-de-overgangsregeling/\" target=\"_blank\" rel=\"noopener\">Grant Thornton: Wtta, meld je voor 31 december aan voor de overgangsregeling</a></li>\n</ul>\n\n<p><em>Dit artikel is algemene informatie, geen juridisch advies. De cassatie in de Temper-zaak loopt en de Wtta-tijdlijn kan nog schuiven; we werken dit artikel bij als dat gebeurt. Laatst gecontroleerd: 2 december 2026, door Eveline Smits, Operations Manager bij EXTRA.</em></p>"
 ]
];

function kiesDatabase(): string {
  if (naarDev) {
    if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is niet gezet."); process.exit(1); }
    return "deze omgeving (DATABASE_URL)";
  }
  const prod = process.env.PROD_DATABASE_URL;
  if (!prod) { console.error("PROD_DATABASE_URL is niet gezet. Zelfde instelling als bij publish:blog."); process.exit(1); }
  process.env.DATABASE_URL = prod;
  return "PRODUCTIE (doehetextra.nl)";
}

function backup(map: string, naam: string, rij: unknown): string {
  const dir = join(process.cwd(), map);
  mkdirSync(dir, { recursive: true });
  const pad = join(dir, `seo-december-${naam}-${new Date().toISOString().replace(/[:.]/g, "")}.json`);
  writeFileSync(pad, JSON.stringify(rij, null, 2));
  return pad.split("/").slice(-2).join("/");
}

/** Past de vervangingen toe. Geeft de nieuwe tekst, het aantal toegepaste stukken en de stukken die niet gevonden zijn. */
export function blogBijwerken(tekst: string): { tekst: string; gedaan: number; ontbreekt: number[] } {
  let t = tekst;
  let gedaan = 0;
  const ontbreekt: number[] = [];
  BLOG_VERVANG.forEach(([oud, nieuw], i) => {
    if (t.includes(nieuw)) return;
    if (!t.includes(oud)) { ontbreekt.push(i + 1); return; }
    t = t.replace(oud, nieuw);
    gedaan++;
  });
  return { tekst: t, gedaan, ontbreekt };
}

async function main(): Promise<void> {
  console.log(`\nDatabase: ${kiesDatabase()}`);
  console.log(ja ? "Modus:    doorvoeren\n" : "Modus:    voorvertoning (er wordt niets geschreven)\n");
  const { db, pool } = await import("../server/db");
  try {
    const [v] = (await db.select().from(vacancyPosts).where(eq(vacancyPosts.slug, VACATURE))) as any[];
    if (!v) console.log(`Vacature ${VACATURE}: niet gevonden, overgeslagen.`);
    else {
      const wijziging: Record<string, string> = {};
      for (const [k, nieuw] of Object.entries(VACATURE_NIEUW)) if (v[k] !== nieuw) wijziging[k] = nieuw;
      if (!Object.keys(wijziging).length) console.log(`Vacature ${VACATURE}: staat al goed.`);
      else {
        console.log(`Vacature ${VACATURE}:`);
        for (const [k, nieuw] of Object.entries(wijziging)) console.log(`  ${k}: "${v[k] ?? ""}"  wordt  "${nieuw}"`);
        if (ja) {
          const pad = backup(".vacature-backups", VACATURE, v);
          await db.update(vacancyPosts).set({ ...wijziging, updatedAt: new Date() } as any).where(eq(vacancyPosts.id, v.id));
          console.log(`  bijgewerkt, back-up in ${pad}`);
        }
      }
    }

    const [b] = (await db.select().from(blogPosts).where(eq(blogPosts.slug, BLOG))) as any[];
    if (!b) console.log(`\nBlog ${BLOG}: niet gevonden, overgeslagen.`);
    else {
      const { tekst, gedaan, ontbreekt } = blogBijwerken(b.content || "");
      const auteurAnders = b.author !== BLOG_AUTEUR;
      if (ontbreekt.length) {
        console.log(`\nBlog ${BLOG}: de tekst in de database wijkt af van wat verwacht werd (stuk ${ontbreekt.join(", ")}). Er wordt niets aangepast. Geef dit door.`);
      } else if (!gedaan && !auteurAnders) {
        console.log(`\nBlog ${BLOG}: staat al goed.`);
      } else {
        console.log(`\nBlog ${BLOG}: ${gedaan} tekststuk(ken) bijgewerkt${auteurAnders ? `, auteur "${b.author}" wordt "${BLOG_AUTEUR}"` : ""}.`);
        if (ja) {
          const pad = backup(".blog-backups", BLOG, b);
          await db.update(blogPosts).set({ content: tekst, author: BLOG_AUTEUR, updatedAt: new Date() } as any).where(eq(blogPosts.id, b.id));
          console.log(`  bijgewerkt, back-up in ${pad}`);
        }
      }
    }
    if (!ja) console.log("\nDoorvoeren: npx tsx scripts/seo-december-db.ts --ja" + (naarDev ? " --dev" : ""));
  } finally {
    await pool.end().catch(() => {});
  }
}

if (process.argv[1] && process.argv[1].endsWith("seo-december-db.ts")) {
  main().catch((err) => { console.error("Mislukt:", err?.message || err); process.exit(1); });
}
