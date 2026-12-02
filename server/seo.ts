/**
 * SERVER-SIDE SEO: meta-injectie, prerendered fragmenten en echte 404's.
 *
 * Vervangt in productie de generieke SPA-catch-all. Voor elke HTML-navigatie:
 *  1. Bekende statische route  → 200, shell met route-specifieke title/description/
 *     canonical/OG-tags uit shared/routeMeta.ts, plus (indien aanwezig) het
 *     prerendered HTML-fragment in <div id="root"> zodat crawlers zonder
 *     JavaScript de volledige content zien.
 *  2. Dynamische route (blog/vacature-slug) → DB-lookup voor titel/description;
 *     onbekende slug → 404.
 *  3. Onbekend pad → 404 + noindex (einde soft-404's).
 *
 * De React-app hydrateert er gewoon overheen (createRoot vervangt de inhoud);
 * de SEO-winst zit in de initiële HTML-respons.
 */
import fs from "fs";
import path from "path";
import type { Express, Request, Response, NextFunction } from "express";
import {
  ROUTE_META_BY_PATH,
  DYNAMIC_ROUTE_PATTERNS,
  HREFLANG_PARTNER,
  SITE_ORIGIN,
  normalizeMetaPath,
  type RouteMeta,
} from "@shared/routeMeta";
import { faqPageJsonLd, faqUitArtikel } from "@shared/blogFaq";
import { storage } from "./storage";
import { blogFragment, vacatureFragment, lijstFragment } from "./contentFragment";
import { verwanteItems, verwantFragment } from "@shared/verwanteLinks";
import { leesUurloon, leesUurloonBereik } from "@shared/uurloon";
import { TtlCache, metCache } from "./paginaCache";
import type { BlogPost, VacancyPost } from "@shared/schema";
import { veiligeJsonLd } from "@shared/jsonLd";
import { buigDodeLinksOm, lopendeVacatures, vacatureGeldigTot, type LevendeSlugs } from "@shared/levendeLinks";
import { preloadTags, voegPreloadToe, type ViteManifest } from "./routePreload";

interface PageMeta {
  title: string;
  /** Afwijkende titel bij delen (og:title, twitter:title). */
  ogTitle?: string;
  description: string;
  canonicalUrl: string;
  noindex?: boolean;
  /** P18: alleen relevant met noindex: true — true → "noindex, follow" i.p.v. "noindex, nofollow". */
  follow?: boolean;
  lang?: "nl" | "en";
  /** Extra JSON-LD-blokken die aan de <head> worden toegevoegd (al ge-stringificeerd, één <script> per entry). */
  jsonLd?: string[];
  /** P13: kant-en-klare <link rel="alternate" hreflang="..."> tags, al ge-stringificeerd. */
  hreflang?: string[];
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Injecteert route-metadata (en optioneel een prerendered fragment) in de HTML-shell. */
export function injectMeta(shell: string, meta: PageMeta, fragment?: string): string {
  let html = shell;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeAttr(meta.title)}</title>`);
  html = html.replace(
    /(<meta\s+name="description"\s+content=")[^"]*(")/,
    `$1${escapeAttr(meta.description)}$2`
  );
  html = html.replace(
    /(<link\s+rel="canonical"\s+href=")[^"]*(")/,
    `$1${escapeAttr(meta.canonicalUrl)}$2`
  );
  html = html.replace(
    /(<meta\s+name="robots"\s+content=")[^"]*(")/,
    `$1${meta.noindex ? (meta.follow ? "noindex, follow" : "noindex, nofollow") : "index, follow"}$2`
  );
  html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, `$1${escapeAttr(meta.canonicalUrl)}$2`);
  html = html.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${escapeAttr(meta.ogTitle ?? meta.title)}$2`);
  html = html.replace(
    /(<meta\s+property="og:description"\s+content=")[^"]*(")/,
    `$1${escapeAttr(meta.description)}$2`
  );
  html = html.replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${escapeAttr(meta.ogTitle ?? meta.title)}$2`);
  html = html.replace(
    /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/,
    `$1${escapeAttr(meta.description)}$2`
  );
  if (meta.lang === "en") {
    html = html.replace(/<html lang="nl">/, `<html lang="en">`);
    html = html.replace(/(<meta\s+property="og:locale"\s+content=")[^"]*(")/, `$1en_US$2`);
  }
  if (meta.jsonLd && meta.jsonLd.length > 0) {
    const scripts = meta.jsonLd.map((json) => `<script type="application/ld+json">${veiligeJsonLd(json)}</script>`).join("\n");
    html = html.replace("</head>", `${scripts}\n</head>`);
  }
  if (meta.hreflang && meta.hreflang.length > 0) {
    html = html.replace("</head>", `${meta.hreflang.join("\n")}\n</head>`);
  }
  if (fragment) {
    html = html.replace('<div id="root"></div>', `<div id="root">${fragment}</div>`);
  }
  return html;
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

/** BreadcrumbList JSON-LD (P3.4): op elke pagina behalve de homepage. */
function breadcrumbJsonLd(routePath: string, pageTitle: string, lang?: "nl" | "en"): string | undefined {
  if (routePath === "/") return undefined;
  const items: { name: string; url: string }[] = [{ name: lang === "en" ? "Home" : "Home", url: lang === "en" ? `${SITE_ORIGIN}/en` : `${SITE_ORIGIN}/` }];
  // Tussenniveau alleen als het zelf een bekende route is (bijv. /over-extra of /blog)
  const segments = routePath.split("/").filter(Boolean);
  if (segments.length > 1) {
    const parentPath = "/" + segments.slice(0, -1).join("/");
    const parent = ROUTE_META_BY_PATH[normalizeMetaPath(parentPath)];
    if (parent && !parent.noindex && normalizeMetaPath(parentPath) !== "/en") {
      items.push({ name: parent.title.split("|")[0].trim(), url: `${SITE_ORIGIN}${parent.canonical ?? parent.path}` });
    }
  }
  items.push({ name: pageTitle.split("|")[0].trim(), url: `${SITE_ORIGIN}${routePath}` });
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  });
}

/**
 * P13: hreflang-alternates + x-default, afgeleid uit HREFLANG_GROUPS in
 * shared/routeMeta.ts — dat is de enige plek waar NL/EN-paren onderhouden
 * worden, hier wordt nooit iets hardcoded. x-default wijst altijd naar de
 * Nederlandse versie (de standaardtaal van doehetextra.nl).
 *
 * Alleen aangeroepen voor self-canonical routes (metaFromRoute laat het weg
 * zodra m.canonical gezet is): een duplicaat-pagina die zelf al naar een
 * andere canonical wijst, hoort geen eigen hreflang-set te dragen — dat zou
 * canonical en hreflang tegenstrijdige signalen laten geven.
 */
function hreflangTags(ownCanonicalPath: string): string[] | undefined {
  const partner = HREFLANG_PARTNER[normalizeMetaPath(ownCanonicalPath)];
  if (!partner) return undefined;
  const nlPath = partner.lang === "en" ? ownCanonicalPath : partner.path;
  const enPath = partner.lang === "en" ? partner.path : ownCanonicalPath;
  return [
    `<link rel="alternate" hreflang="nl" href="${SITE_ORIGIN}${nlPath}" />`,
    `<link rel="alternate" hreflang="en" href="${SITE_ORIGIN}${enPath}" />`,
    `<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${nlPath}" />`,
  ];
}

function metaFromRoute(m: RouteMeta): PageMeta {
  const canonicalPath = m.canonical ?? m.path;
  const breadcrumb = m.noindex ? undefined : breadcrumbJsonLd(canonicalPath, m.title, m.lang);
  return {
    title: m.title,
    ogTitle: m.ogTitle,
    description: m.description,
    canonicalUrl: `${SITE_ORIGIN}${canonicalPath}`,
    noindex: m.noindex,
    follow: m.follow,
    lang: m.lang,
    jsonLd: breadcrumb ? [breadcrumb] : undefined,
    hreflang: m.canonical || m.noindex ? undefined : hreflangTags(canonicalPath),
  };
}

/** Rollende validThrough (P12/Google-advies voor doorlopende werving): 90 dagen vanaf datePosted. */

function vacancyValidThrough(vacancy: VacancyPost): Date {
  // Eén bron voor de geldigheid: dezelfde regel bepaalt welke vacatures in de
  // sitemap, de lijsten en de links staan (shared/levendeLinks.ts).
  return vacatureGeldigTot(vacancy);
}

const EMPLOYMENT_TYPE_BY_SERVICE_TYPE: Record<string, string> = {
  Fulltime: "FULL_TIME",
  Parttime: "PART_TIME",
  Bijbaan: "PART_TIME",
  Oproep: "TEMPORARY",
};

/**
 * JobPosting JSON-LD (P12). Verplicht voor Google Jobs-indexering; ontbrak
 * volledig in de server-response — alleen client-side geïnjecteerd (dus
 * onzichtbaar voor crawlers zonder JavaScript, en pas zichtbaar ná hydratie
 * voor de rest). Wordt hier bij elke request live uit de database opgebouwd,
 * dus altijd actueel — ook voor vacatures waarvoor nog geen prerender-fragment
 * bestaat.
 *
 * jobLocation gebruikt bewust vacancy.location/region (nooit hardcoded
 * Amsterdam) — dus ook correct voor bijv. de Kurhaus-vacatures in Scheveningen.
 * Straatniveau (streetAddress/postalCode) staat niet in vacancy_posts en wordt
 * daarom weggelaten in plaats van verzonnen; Google vereist alleen
 * addressCountry en raadt addressLocality sterk aan.
 */
/**
 * BlogPosting voor een gepubliceerd artikel. Stond eerder alleen in de
 * browser (NieuwsArtikel.tsx), waardoor crawlers zonder JavaScript auteur,
 * datum en afbeelding misten. Alleen velden die echt in de database staan.
 */
export function blogPostingJsonLd(post: {
  title: string; slug: string; excerpt?: string | null; metaDescription?: string | null; imageUrl?: string | null;
  author?: string | null; publishedAt?: Date | string | null; updatedAt?: Date | string | null; createdAt?: Date | string | null;
  focusKeyword?: string | null; category?: string | null;
}, url: string): string {
  const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : undefined);
  const beeld = post.imageUrl ? (post.imageUrl.startsWith("http") ? post.imageUrl : `${SITE_ORIGIN}${post.imageUrl}`) : undefined;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription || post.excerpt || undefined,
    image: beeld,
    datePublished: iso(post.publishedAt || post.createdAt),
    dateModified: iso(post.updatedAt || post.publishedAt || post.createdAt),
    author: { "@type": "Organization", name: post.author || "EXTRA Redactie", url: SITE_ORIGIN },
    publisher: { "@id": `${SITE_ORIGIN}/#organization` },
    mainEntityOfPage: url,
    url,
    keywords: post.focusKeyword || undefined,
    articleSection: post.category || undefined,
    inLanguage: "nl-NL",
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function jobPostingJsonLd(vacancy: VacancyPost, canonicalUrl: string): string {
  const posted = new Date(vacancy.publishedAt || vacancy.createdAt || Date.now());
  const description = stripHtml(
    [vacancy.introductionText, vacancy.aboutRole, vacancy.workEnvironment].filter(Boolean).join("\n\n")
  ) || stripHtml(vacancy.shortDescription || vacancy.title);

  const schema: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: vacancy.title,
    description,
    datePosted: posted.toISOString(),
    validThrough: vacancyValidThrough(vacancy).toISOString(),
    employmentType: EMPLOYMENT_TYPE_BY_SERVICE_TYPE[vacancy.serviceType] || "OTHER",
    directApply: true,
    identifier: {
      "@type": "PropertyValue",
      name: "EXTRA",
      value: String(vacancy.id),
    },
    hiringOrganization: { "@id": "https://www.doehetextra.nl/#organization" },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: vacancy.location,
        addressRegion: vacancy.region,
        addressCountry: "NL",
      },
    },
  };

  /**
   * Het loonveld in de wizard is vrije tekst. Stond hier eerder
   * Number(vacancy.salaryMin): bij de Nederlandse notatie "18,00" levert dat
   * NaN op, en JSON.stringify maakt daar null van. Google Jobs kreeg dan een
   * JobPosting met een leeg salaris terwijl de vacaturepagina zelf gewoon
   * "€18,00" toonde — parseFloat stopt namelijk wél netjes bij de komma.
   * leesUurloon leest beide notaties en geeft null zodra er geen bruikbaar
   * bedrag staat; dan laten we baseSalary weg in plaats van een placeholder te
   * publiceren.
   */
  const uurloon = leesUurloon(vacancy.salaryMin);
  const bereik = leesUurloonBereik(vacancy.salaryMin);
  if (bereik) {
    // Een loon "van tot" (bijvoorbeeld "20 tot 24"): minValue en maxValue, zoals Google Jobs vraagt.
    schema.baseSalary = {
      "@type": "MonetaryAmount",
      currency: "EUR",
      value: {
        "@type": "QuantitativeValue",
        minValue: bereik.min,
        maxValue: bereik.max,
        unitText: "HOUR",
      },
    };
  } else if (uurloon !== null) {
    schema.baseSalary = {
      "@type": "MonetaryAmount",
      currency: "EUR",
      value: {
        "@type": "QuantitativeValue",
        value: uurloon,
        unitText: "HOUR",
      },
    };
  }

  return JSON.stringify(schema);
}

/**
 * Registreert de SEO-catch-all. Aanroepen ná express.static, als laatste
 * middleware vóór de error handler (vervangt de oude sendFile-catch-all).
 */
/**
 * Korte cache op de DB-lookup van stap 2.
 *
 * Alleen deze middleware gebruikt hem: het gaat om de <head> en het fragment
 * die de server meestuurt, niet om wat de React-app zelf via de API ophaalt.
 * Een artikel dat je zojuist hebt gepubliceerd of aangepast staat dus meteen
 * goed in het scherm; alleen de meegeleverde meta kan hooguit een minuut
 * achterlopen. Dat is de prijs voor het weghalen van een databaseronde per
 * pagina bij een crawler die zeventien URL's achter elkaar afgaat.
 *
 * Zestig seconden is gekozen als "een crawlsessie lang, een redactieronde
 * niet". De grens van 200 sleutels ligt ruim boven het huidige aantal
 * artikelen en vacatures samen, en houdt verzonnen slugs in toom.
 */
const TTL_MS = 60_000;
const MAX_SLEUTELS = 200;
const blogCache = new TtlCache<{ waarde: BlogPost | undefined }>({ ttlMs: TTL_MS, max: MAX_SLEUTELS });
const vacatureCache = new TtlCache<{ waarde: VacancyPost | undefined }>({ ttlMs: TTL_MS, max: MAX_SLEUTELS });

/**
 * Bouwt de lijst met links voor /blog en /vacatures.
 *
 * Faalt zacht: kan de database niet worden bereikt, dan valt alleen de lijst
 * weg en wordt de pagina gewoon geserveerd. Een overzichtspagina die niet laadt
 * is erger dan eentje zonder lijst eronder.
 */
async function overzichtLijst(pad: string): Promise<string | null> {
  try {
    if (pad === "/blog" || pad === "/nieuws") {
      const { posts } = await storage.getBlogPosts({ status: "published", limit: 200 });
      return lijstFragment("/blog", "Alle artikelen", posts.map(p => ({
        slug: p.slug,
        title: p.title,
        bij: (p as any).category ?? null,
      })));
    }
    if (pad === "/vacatures") {
      const { posts } = await storage.getVacancyPosts({ status: "published", limit: 200 });
      return lijstFragment("/vacatures", "Alle vacatures", lopendeVacatures(posts).map(v => ({
        slug: v.slug,
        title: v.title,
        bij: (v as any).location ?? null,
      })));
    }
  } catch (err) {
    console.error(`[seo] overzichtslijst voor ${pad} mislukt:`, err);
  }
  return null;
}

/**
 * Onderlinge links onder een detailpagina.
 *
 * De Ahrefs-crawl meldde negen pagina's met precies één inkomende interne link:
 * de link vanaf het overzicht. Een doodlopende tak dus. Deze functie hangt er
 * een blokje "Andere vacatures" / "Meer artikelen" onder, gekozen via de ring
 * uit shared/verwanteLinks.ts — zo krijgt elke pagina er evenveel, en niet één
 * groepje alles.
 *
 * Faalt zacht, net als overzichtLijst: gaat de database plat, dan valt alleen
 * het blokje weg en wordt de pagina gewoon geserveerd.
 */
async function verwanteLijst(soort: "blog" | "vacature", slug: string): Promise<string> {
  try {
    if (soort === "vacature") {
      const { posts } = await storage.getVacancyPosts({ status: "published", limit: 200 });
      const items = lopendeVacatures(posts).map(v => ({ slug: v.slug, title: v.title, groep: (v as any).location ?? null }));
      return verwantFragment("/vacatures", "Andere vacatures", verwanteItems(items, slug));
    }
    const { posts } = await storage.getBlogPosts({ status: "published", limit: 200 });
    const items = posts.map(p => ({ slug: p.slug, title: p.title, groep: (p as any).category ?? null }));
    return verwantFragment("/blog", "Meer artikelen", verwanteItems(items, slug));
  } catch (err) {
    console.error(`[seo] verwante links voor ${soort}/${slug} mislukt:`, err);
    return "";
  }
}

/**
 * Welke vacatures en artikelen bestaan er nu echt? Een minuut gecachet, zodat
 * niet elk paginaverzoek twee extra databasevragen kost. Bij een storing is
 * het antwoord null: dan blijven links ongemoeid (zie buigDodeLinksOm).
 */
let levendCache: { tot: number; waarde: LevendeSlugs } | null = null;
async function levendeSlugs(): Promise<LevendeSlugs> {
  if (levendCache && levendCache.tot > Date.now()) return levendCache.waarde;
  const waarde: LevendeSlugs = { vacatures: null, blogs: null };
  try {
    const { posts } = await storage.getVacancyPosts({ status: "published", limit: 500 });
    waarde.vacatures = new Set(lopendeVacatures(posts).map(v => v.slug.toLowerCase()));
  } catch (err) {
    console.error("[seo] lijst met vacatures voor links mislukt:", err);
  }
  try {
    const { posts } = await storage.getBlogPosts({ status: "published", limit: 500 });
    waarde.blogs = new Set(posts.map(p => p.slug.toLowerCase()));
  } catch (err) {
    console.error("[seo] lijst met artikelen voor links mislukt:", err);
  }
  levendCache = { tot: Date.now() + 60_000, waarde };
  return waarde;
}

export function registerSeoCatchAll(app: Express, distPublicDir: string): void {
  const shellPath = path.resolve(distPublicDir, "index.html");
  let shellCache: string | null = null;
  const loadShell = () => {
    if (shellCache === null) shellCache = fs.readFileSync(shellPath, "utf-8");
    return shellCache;
  };

  // Vite-manifest voor het alvast laden van de paginacode (server/routePreload.ts).
  // Ontbreekt het, dan gaat alles door zoals voorheen.
  let manifestCache: ViteManifest | null = null;
  const loadManifest = (): ViteManifest => {
    if (manifestCache === null) {
      try {
        manifestCache = JSON.parse(fs.readFileSync(path.resolve(distPublicDir, ".vite", "manifest.json"), "utf-8"));
      } catch {
        manifestCache = {};
      }
    }
    return manifestCache!;
  };

  const fragmentDir = path.resolve(distPublicDir, "prerender");
  const fragmentFor = (normalizedPath: string): string | undefined => {
    const name = normalizedPath === "/" ? "index" : normalizedPath.slice(1).replace(/\//g, "__");
    const file = path.resolve(fragmentDir, `${name}.html`);
    try {
      return fs.readFileSync(file, "utf-8");
    } catch {
      return undefined;
    }
  };

  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (req.path.startsWith("/api")) return next();
    // Bestandsverzoeken (assets, .txt, .xml, .js, …) horen bij express.static;
    // als die er niet waren, is het een echte 404 — geen HTML-shell voor teruggeven.
    if (/\.[a-zA-Z0-9]+$/.test(req.path)) return res.status(404).type("text/plain").send("Not found");

    const normalized = normalizeMetaPath(req.path);
    const send = async (status: number, meta: PageMeta, fragment?: string) => {
      // Links naar verlopen vacatures of niet-bestaande artikelen gaan naar het
      // overzicht in plaats van naar een 404.
      const schoon = fragment ? buigDodeLinksOm(fragment, await levendeSlugs()) : fragment;
      res
        .status(status)
        .set({ "Content-Type": "text/html; charset=utf-8" })
        .send(voegPreloadToe(injectMeta(loadShell(), meta, schoon), status === 200 ? preloadTags(normalized, loadManifest()) : ""));
    };

    // 1. Statische route uit het manifest
    const known = ROUTE_META_BY_PATH[normalized];
    if (known) {
      const basis = fragmentFor(normalizeMetaPath(known.path));
      // De overzichtspagina's krijgen hun lijst erbij. Het geprerenderde
      // fragment bevat die niet: React bouwt de lijst pas op ná het laden,
      // waardoor elke vacature en elk artikel voor een crawler zonder
      // JavaScript een "orphan page" was — nul inkomende links, terwijl de
      // pagina er in de browser gewoon naar linkt.
      const lijst = await overzichtLijst(normalized);
      const fragment = lijst ? `${basis ?? ""}${lijst}` : basis;
      return send(200, metaFromRoute(known), fragment);
    }

    // 2. Dynamische routes (blog/nieuws/vacatures met slug)
    for (const dyn of DYNAMIC_ROUTE_PATTERNS) {
      const match = normalized.match(dyn.pattern);
      if (!match) continue;
      const slug = decodeURIComponent(match[1]);
      try {
        if (dyn.type === "blog") {
          const post = await metCache(blogCache, slug, () => storage.getBlogPostBySlug(slug));
          if (post && post.status === "published") {
            return send(
              200,
              {
                // metaTitle is per artikel bewust geschreven (≤ 60 tekens); alleen
                // zonder metaTitle valt de titel terug op de artikeltitel.
                title: truncate((post as any).metaTitle || `${post.title} | EXTRA`, 70),
                description: truncate(
                  stripHtml((post as any).metaDescription || (post as any).excerpt || (post as any).content || post.title),
                  155
                ),
                canonicalUrl: `${SITE_ORIGIN}${dyn.canonicalBase}/${post.slug}`,
                jsonLd: [
                  breadcrumbJsonLd(`${dyn.canonicalBase}/${post.slug}`, post.title),
                  blogPostingJsonLd(post as any, `${SITE_ORIGIN}${dyn.canonicalBase}/${post.slug}`),
                  // Veelgestelde vragen onderaan het artikel (h2 + h3/p) als FAQPage.
                  faqPageJsonLd(faqUitArtikel((post as any).content)),
                ].filter((v): v is string => !!v),
              },
              // Fragment op basis van het opgevraagde pad (niet de canonical):
              // /blog/:slug en /nieuws/:slug serveren vandaag dezelfde content
              // via twee losse routes en krijgen dus allebei hun eigen
              // geprerenderde fragment (scripts/prerender.ts genereert beide).
              // Dit was de kern van P11: hier ontbrak de fragment-injectie
              // volledig, waardoor deze routes altijd een lege shell kregen.
              // Is er geen geprerenderd fragment (bij blogartikelen vrijwel
              // altijd — zie server/contentFragment.ts), bouw hem dan uit de
              // databasevelden. Zonder deze terugval serveert elk artikel een
              // lege body aan crawlers die geen JavaScript uitvoeren.
              `${fragmentFor(normalized) ?? blogFragment(post as any)}${await verwanteLijst("blog", post.slug)}`
            );
          }
        } else if (dyn.type === "vacature") {
          const vacancy = await metCache(vacatureCache, slug, () => storage.getVacancyPostBySlug(slug));
          // P12: een vacature waarvan de (rollende) validThrough al verstreken is,
          // mag geen 200 met verouderd JobPosting-schema meer krijgen — ook niet
          // als de status in het CMS nog op "published" staat.
          const expired = vacancy ? vacancyValidThrough(vacancy) < new Date() : false;
          if (vacancy && vacancy.status === "published" && !expired) {
            const canonicalUrl = vacancy.canonicalUrl || `${SITE_ORIGIN}${dyn.canonicalBase}/${vacancy.slug}`;
            return send(
              200,
              {
                title: truncate(
                  vacancy.metaTitle || `${vacancy.title} | Horeca vacature ${vacancy.location} | EXTRA`,
                  70
                ),
                description: truncate(
                  stripHtml(vacancy.metaDescription || vacancy.shortDescription || vacancy.title),
                  155
                ),
                canonicalUrl,
                jsonLd: [
                  breadcrumbJsonLd(`${dyn.canonicalBase}/${vacancy.slug}`, vacancy.title),
                  jobPostingJsonLd(vacancy, canonicalUrl),
                ].filter((v): v is string => !!v),
              },
              `${fragmentFor(normalized) ?? vacatureFragment(vacancy as any)}${await verwanteLijst("vacature", vacancy.slug)}`
            );
          }
        }
      } catch (err) {
        console.error(`[seo] DB-lookup mislukt voor ${normalized}:`, err);
        // Bij DB-storing: serveer de shell met 200 en generieke meta zodat de
        // client-side app het alsnog kan tonen — beter dan een harde fout.
        return send(200, {
          title: "EXTRA – Horeca uitzendbureau Amsterdam",
          description: "Flexibel horecapersoneel voor hotels, restaurants, events en cateraars in Amsterdam.",
          canonicalUrl: `${SITE_ORIGIN}${normalized}`,
        });
      }
      // Slug bestaat niet (meer) → echte 404
      return send(404, {
        title: "Pagina niet gevonden | EXTRA",
        description: "Deze pagina bestaat niet (meer). Bekijk onze vacatures of vraag personeel aan via doehetextra.nl.",
        canonicalUrl: `${SITE_ORIGIN}/`,
        noindex: true,
      });
    }

    // 3. Onbekend pad → echte 404 (einde soft-404's)
    return send(404, {
      title: "Pagina niet gevonden | EXTRA",
      description: "Deze pagina bestaat niet (meer). Bekijk onze vacatures of vraag personeel aan via doehetextra.nl.",
      canonicalUrl: `${SITE_ORIGIN}/`,
      noindex: true,
    });
  });
}
