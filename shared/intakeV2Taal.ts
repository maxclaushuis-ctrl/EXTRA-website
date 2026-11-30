/**
 * De kennismaking in het Engels (akkoord Max, 30 november 2026).
 *
 * Als de kandidaat geen Nederlands spreekt, voert de interviewer het gesprek in het Engels. Dan staan in het
 * formulier in het Engels: de vragen, de antwoordkeuzes en de teksten die je voorleest. In het Nederlands
 * blijven: hoofdstuktitels, aanwijzingen voor de interviewer, wat de interviewer zelf vaststelt, knoppen en
 * alles na het gesprek. Vrije tekst typt de interviewer in het Nederlands.
 *
 * De antwoorden worden altijd hetzelfde opgeslagen (de Nederlandse code of het Nederlandse label). Alleen wat
 * op het scherm staat verandert, dus de kaart, de planner en Planboard merken er niets van.
 *
 * Puur (geen database, geen netwerk) en getest in shared/intakeV2Taal.test.ts. Deze module importeert niets
 * uit intakeV2.ts, zodat intakeV2.ts haar kan gebruiken zonder kringverwijzing.
 */

export type Taal = "nl" | "en";
export const TALEN_GESPREK: readonly Taal[] = ["nl", "en"];

/** Nederlandse tekst naar Engelse tekst: de goedgekeurde vertaallijst (mock-up van 30 november 2026). */
export const EN: Record<string, string> = {
  // ── Voorlezen ──
  "Leuk dat je er bent, {voornaam}. We kijken vandaag welk werk bij je past en laten je zien hoe EXTRA werkt.":
    "Great to have you here, {voornaam}. Today we'll look at what kind of work suits you, and show you how EXTRA works.",
  "Job heeft al wat informatie opgehaald. Daar gaan we op verder.": "Job has already collected some information, so we'll build on that.",
  "Zodat de planner en de klant weten wie er komt. De foto is vrijwillig en telt nergens in mee.":
    "It's so the planner and the client know who's coming. The photo is voluntary and doesn't count towards anything.",
  "Klopt dat?": "Is that right?",
  "Voor deze functie: {kleding}.": "For this job: {kleding}.",

  // ── Vragen ──
  "Wat sprak je aan toen je EXTRA tegenkwam?": "What appealed to you when you came across EXTRA?",
  "In welke talen kun je op je werk goed overleggen?": "In which languages can you communicate well at work?",
  "Je hebt bij {werkgever} gewerkt. Hoe zag een normale dienst er voor jou uit?": "You worked at {werkgever}. What did a normal shift look like for you?",
  "Hoe zag een normale dienst er voor jou uit op je laatste werkplek?": "What did a normal shift look like at your last job?",
  "Welke taken pakte je zelf op en waarbij werkte je samen met iemand?": "Which tasks did you do on your own, and where did you work together with someone?",
  "Welke onderdelen van de keuken deed je zelf?": "Which parts of the kitchen did you handle yourself?",
  "Werkte je vooral in de spoelkeuken, of hielp je ook mee in de keuken?": "Did you mostly work in the dish area, or did you also help out in the kitchen?",
  "Werkte je vooral op de kamers, in de algemene ruimtes of allebei?": "Did you mainly work on the rooms, in the public areas, or both?",
  "Welke onderdelen van de receptie deed je zelf?": "Which parts of the front desk did you handle yourself?",
  "Welke onderdelen van de bediening deed je zelf?": "Which parts of the service did you handle yourself?",
  "Wat maakte en serveerde je meestal achter de bar?": "What did you usually make and serve behind the bar?",
  "Wat waren jouw taken tijdens een drukke dienst?": "What were your tasks during a busy shift?",
  "Wat deed jij bij de voorbereiding en tijdens het evenement?": "What did you do during the preparation and during the event?",
  "Welke werkzaamheden deed je zelf en met welke middelen werkte je?": "Which tasks did you do yourself, and what equipment did you work with?",
  "Wat hoop je vooral uit EXTRA te halen?": "What do you mainly hope to get out of working with EXTRA?",
  "Waar let je vooral op als je een dienst kiest?": "What do you mainly look at when you choose a shift?",
  "Waar heb je met plezier gewerkt? Wat maakte het daar fijn?": "Where did you enjoy working? What made it a good place?",
  "Wat zou een werkplek voor jou fijn maken?": "What would make a workplace a good place for you?",
  // Twee vragen die in een aanwijzing staan (bij het bouwen gevonden, niet in de mock-up).
  "Wat zijn voor jou de twee belangrijkste?": "What are the two most important ones for you?",
  "Is dit iets wat je liever niet hebt, of werk je daar echt niet?": "Is this something you'd rather avoid, or something you really won't do?",
  "Wat zou voor jou een reden zijn om ergens niet terug te komen?": "What would be a reason for you not to go back to a place?",
  "Wat helpt jou om op een nieuwe plek lekker te starten?": "What helps you get off to a good start at a new place?",
  "Werk je liever op vertrouwde plekken, of vind je afwisseling juist leuk?": "Do you prefer working at places you know, or do you enjoy variety?",
  "Vind je het fijn als we af en toe even inchecken, of zoek je ons liever zelf op?": "Would you like us to check in with you now and then, or would you rather get in touch with us yourself?",
  "Hoe bereiken we je het liefst?": "What's the best way to reach you?",
  "Hoe ga je meestal naar je werk?": "How do you usually get to work?",
  "Hoelang wil je ongeveer onderweg zijn naar je werk?": "Roughly how long are you willing to travel to work?",
  "En lukt het dan ook om weer thuis te komen als het laat wordt?": "And can you still get home if a shift finishes late?",
  "Rijbewijs en eigen vervoer": "Do you have a driving licence, and your own car or scooter?",
  "Rijbewijs B": "Driving licence (car)",
  "Eigen auto of scooter beschikbaar": "Own car or scooter",
  "Heb je de werkkleding al?": "Do you already have the work clothes?",
  "Heb je certificaten die voor het werk tellen?": "Do you have any certificates that are relevant for the work?",
  "Hoeveel uur per week zou je het liefst werken?": "How many hours a week would you like to work?",
  "Welke dagen en tijden passen meestal goed?": "Which days and times usually work for you?",
  "Is dat meestal een vast patroon, of wisselt het per week?": "Is that usually a fixed pattern, or does it change from week to week?",
  "Mogen we je bellen als er op het laatste moment iemand uitvalt?": "Can we call you if someone drops out at the last minute?",
  "Vanaf wanneer kun je beginnen?": "When can you start?",
  "Wie kan iets vertellen over hoe jij werkt, en mogen we die persoon benaderen?": "Who can tell us something about how you work, and may we contact them?",
  "Mogen we deze persoon benaderen?": "May we contact this person?",
  "Wat wil je verder nog weten over werken via EXTRA?": "Is there anything else you'd like to know about working through EXTRA?",
  "Mogen we een foto van je maken voor je dossier?": "May we take a photo of you for your file?",

  // ── Antwoordkeuzes ──
  "Basis": "Basic", "Korte instructies begrijpen": "Understands short instructions",
  "Werkgesprekken": "Work conversations", "Overleggen met collega's en gasten": "Can talk things through with colleagues and guests",
  "Uitgebreid": "Fluent", "Ook lastige gesprekken": "Can handle difficult conversations too",
  "Nederlands": "Dutch", "Engels": "English", "Arabisch": "Arabic", "Duits": "German", "Frans": "French", "Spaans": "Spanish",
  "Pools": "Polish", "Turks": "Turkish", "Portugees": "Portuguese", "Italiaans": "Italian",
  "Geen ervaring": "No experience", "Met begeleiding": "With support", "Zelfstandig": "Independently",
  "Goed verdienen": "Earning well", "Voldoende uren": "Enough hours", "Flexibiliteit": "Flexibility", "Voorspelbaarheid": "Predictability",
  "Gezelligheid en contact": "A good atmosphere and people", "Afwisseling": "Variety", "Ontwikkeling": "Learning and growing", "Anders": "Other",
  "Uurloon": "Hourly wage", "Werktijden": "Working hours", "Reistijd": "Travel time", "Werkzaamheden": "The work itself", "Locatie": "Location",
  "Bekende collega's": "Colleagues I know",
  "Waardering": "Appreciation", "Duidelijke afspraken": "Clear agreements", "Een vertrouwd team": "A team I know", "Goede begeleiding": "Good guidance",
  "Verantwoordelijkheid": "Responsibility",
  "Een duidelijke briefing": "A clear briefing", "Een vast aanspreekpunt": "One fixed point of contact",
  "Samen met iemand anders van EXTRA": "Together with someone else from EXTRA", "Eerst meelopen met een ervaren collega": "Shadowing an experienced colleague first",
  "Zelf rustig de werkplek verkennen": "Exploring the workplace on my own first", "Meteen zelfstandig aan de slag": "Getting started on my own straight away",
  "Liefst vertrouwde plekken": "Preferably places I know", "Juist afwisseling": "Variety, please", "Geen voorkeur": "No preference",
  "Liefst in een team": "Preferably in a team", "Liefst zelfstandig": "Preferably on my own", "Allebei prima": "Either is fine",
  "Regelmatig even inchecken": "Check in regularly", "Vooral wanneer nodig": "Mainly when needed",
  "WhatsApp": "WhatsApp", "Bellen": "Phone call", "De app": "The app", "Mail": "Email",
  "Fiets": "Bike", "E-bike": "E-bike", "Scooter": "Scooter", "Auto": "Car", "OV": "Public transport",
  "Ja": "Yes", "Nee": "No", "Hangt af van locatie en eindtijd": "Depends on the location and finishing time",
  "Aanwezig": "I have it", "Nog regelen": "Still need to get it", "Bespreken": "Let's discuss",
  "Heftruckcertificaat": "Forklift certificate", "Reachtruckcertificaat": "Reach truck certificate", "VCA": "VCA (safety certificate)", "HACCP": "HACCP",
  "BHV": "BHV (workplace emergency response)", "EHBO": "First aid (EHBO)", "Sociale Hygiëne": "Sociale Hygiëne (Dutch hospitality certificate)",
  "Maandag": "Monday", "Dinsdag": "Tuesday", "Woensdag": "Wednesday", "Donderdag": "Thursday", "Vrijdag": "Friday", "Zaterdag": "Saturday", "Zondag": "Sunday",
  "Ochtend": "Early morning", "Overdag": "Daytime", "Avond": "Evening", "Nacht": "Night",
  "05:00 tot 08:00": "05:00 to 08:00", "08:00 tot 16:00": "08:00 to 16:00", "16:00 tot 22:00": "16:00 to 22:00", "22:00 tot 05:00": "22:00 to 05:00",
  "Meestal een vast patroon": "Usually a fixed pattern", "Wisselt per week": "Changes every week",
  "Ja, bel maar": "Yes, feel free to call", "Soms": "Sometimes", "Liever niet": "I'd rather not",
  "Referentie opgeven": "Give a reference", "Levert later aan": "Will provide later", "Geen geschikte referentie": "No suitable reference",
  "Ja, dat mag": "Yes, that's fine", "Nee, nog niet": "No, not yet",

  // ── Taken per functie (zoals takenVoor en extraTakenVoor ze geven: met hoofdletter) ──
  "Zelfstandig een post draaien": "Running a section on my own", "Mise-en-place": "Mise en place",
  "Bestellingen afwerken tijdens de service": "Getting orders out during service",
  "Voorbereiden en mise-en-place": "Prep and mise en place", "Helpen tijdens de service": "Helping during service",
  "Koude kant": "Cold section", "Warme kant": "Hot section", "Patisserie": "Pastry", "Bestellen en voorraad": "Ordering and stock",
  "Afwassen (spoelkeuken of vaatwasser)": "Dishwashing (by hand or dishwasher)", "Keuken schoonhouden": "Keeping the kitchen clean",
  "Kamers opmaken": "Making up rooms", "Badkamers schoonmaken": "Cleaning bathrooms", "Werken met een kamerlijst": "Working from a room list",
  "Algemene ruimtes": "Public areas", "Linnen en voorraad": "Linen and supplies", "Kamers controleren": "Inspecting rooms",
  "In- en uitchecken": "Check-in and check-out", "Reserveringen": "Reservations", "Gasten te woord staan": "Helping guests",
  "Nachtdienst": "Night shift", "Kassa en afrekenen": "Till and payments", "Telefoon en mail": "Phone and email",
  "Bestellingen opnemen": "Taking orders", "Uitserveren": "Serving", "Afrekenen": "Taking payment", "Tappen": "Pouring beer",
  "Afruimen": "Clearing tables", "Opbouwen": "Setting up",
  "Met drie borden tegelijk aan tafel uitserveren": "Serving three plates at once at the table",
  "Uitserveren volgens de serveeretiquette": "Serving according to service etiquette", "Afstemmen met keuken en bediening": "Coordinating with kitchen and floor staff",
  "Koffie maken (barista)": "Making coffee (barista)", "Cocktails maken": "Making cocktails", "Alleen een dienst draaien": "Working a shift on my own", "Banqueting": "Banqueting",
  "Rijden": "Driving", "Laden en lossen": "Loading and unloading", "In- en uitslaan in stellingen": "Putting away and retrieving from racks",
  "Orderpicken": "Order picking", "Inpakken": "Packing", "Scannen": "Scanning", "Voorraad tellen": "Stock counting",
  "Heftruck": "Forklift", "Reachtruck": "Reach truck",

  // ── Werkkleding per functie ──
  "Koksbuis, koksbroek, veiligheidsschoenen en een messenset": "Chef's jacket, chef's trousers, safety shoes and a knife set",
  "Wit hemd, zwarte pantalon en nette zwarte schoenen": "White shirt, black trousers and smart black shoes",
  "Zwarte broek, zwart T-shirt en zwarte schoenen zonder logo's": "Black trousers, black T-shirt and black shoes without logos",
  "Witte blouse, zwarte pantalon en nette zwarte schoenen": "White blouse, black trousers and smart black shoes",
  "Veiligheidsschoenen": "Safety shoes",
};

/** De tekst in de gekozen taal. In het Engels zonder vertaling: de Nederlandse tekst (de tests zorgen dat dat niet gebeurt). */
export function vertaal(taal: Taal | null | undefined, nl: string): string {
  return taal === "en" ? EN[nl] ?? nl : nl;
}

/** Een tekst met invulplekken ({voornaam}, {werkgever}, ...) in de gekozen taal, ingevuld. */
export function vul(taal: Taal | null | undefined, nl: string, waarden: Record<string, string>): string {
  return vertaal(taal, nl).replace(/\{(\w+)\}/g, (m, k: string) => (k in waarden ? waarden[k] : m));
}

/** Een keuzelijst met de labels (en uitleg) in de gekozen taal. De codes blijven gelijk, dus het opgeslagen antwoord ook. */
export function vertaalOpties<T extends { label: string; uitleg?: string }>(taal: Taal | null | undefined, opties: readonly T[]): T[] {
  if (taal !== "en") return [...opties];
  return opties.map((o) => ({ ...o, label: vertaal(taal, o.label), ...(o.uitleg ? { uitleg: vertaal(taal, o.uitleg) } : {}) }));
}

/** Welke taal het formulier begint: een eerdere keuze van de interviewer, anders de taal van het gesprek met Job, anders Nederlands. */
export function beginTaal(gekozen: unknown, jobTaal: unknown, aanmeldTaal: unknown): Taal {
  if (gekozen === "nl" || gekozen === "en") return gekozen;
  if (jobTaal === "nl" || jobTaal === "en") return jobTaal;
  return aanmeldTaal === "en" ? "en" : "nl";
}

// ─── De samenvatting die de interviewer voorleest, in het Engels ───────────────

/** "a, b and c". */
export function lijstEn(x: string[]): string {
  return x.length <= 1 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`;
}
/** Eerste letter klein, behalve als het woord helemaal uit hoofdletters bestaat (zoals EXTRA). */
export function kleinEn(s: string): string {
  const eerste = s.split(/\s+/)[0] || "";
  return eerste.length > 1 && eerste === eerste.toUpperCase() ? s : s.charAt(0).toLowerCase() + s.slice(1);
}

export interface UrenInvoer { uren?: number | null; uren_min?: number | null; uren_max?: number | null }
/** Gewenste uren in het Engels: "12 to 16 hours a week", "12 hours a week", "at least 12 hours a week". */
export function urenTekstEn(i: UrenInvoer): string | null {
  const min = i.uren_min, max = i.uren_max;
  if (typeof min === "number" && typeof max === "number" && min !== max) return `${Math.min(min, max)} to ${Math.max(min, max)} hours a week`;
  if (typeof i.uren === "number") return `${i.uren} hours a week`;
  if (typeof min === "number") return `at least ${min} hours a week`;
  if (typeof max === "number") return `at most ${max} hours a week`;
  return null;
}

export interface SamenvattingInvoer extends UrenInvoer {
  /** Gekozen labels (Nederlands, zoals opgeslagen), met eigen tekst bij Anders al ingevuld. */
  prioriteiten: string[];
  keuzefactoren: string[];
  locaties?: string | null;
  contact?: string | null;
  niet_terug?: string;
  niet_terug_soort?: string | null;
}

/**
 * De Engelse samenvatting, zin voor zin gelijk aan de Nederlandse (samenvattingRegels in intakeV2.ts).
 * Gekozen labels komen in het Engels; wat de interviewer zelf typte (Anders, een harde grens) komt erin zoals getypt.
 */
export function samenvattingEn(s: SamenvattingInvoer): string[] {
  const uit: string[] = [];
  const pr = s.prioriteiten.map((x) => kleinEn(vertaal("en", x)));
  const loc = s.locaties === "vast" ? "you prefer working at places you know" : s.locaties === "afwisseling" ? "you enjoy variety" : "";
  if (pr.length || loc) uit.push(`If I understand you correctly, you're mainly looking for ${pr.length ? lijstEn(pr) : "work that suits you"}${loc ? `, and ${loc}` : ""}.`);
  const kf = s.keuzefactoren.map((x) => kleinEn(vertaal("en", x)));
  const uren = urenTekstEn(s);
  if (kf.length && uren) uit.push(`When choosing a shift, you mainly look at ${lijstEn(kf)}, and you'd like to work about ${uren}.`);
  else if (kf.length) uit.push(`When choosing a shift, you mainly look at ${lijstEn(kf)}.`);
  else if (uren) uit.push(`You'd like to work about ${uren}.`);
  const c = s.contact === "regelmatig" ? "You like us to check in with you now and then" : s.contact === "wanneer_nodig" ? "You'd rather get in touch with us yourself when something comes up" : "";
  const tekst = (s.niet_terug || "").trim().replace(/\.$/, "");
  const grens = tekst && s.niet_terug_soort === "harde_grens" ? `${c ? ", and a" : "A"} firm limit for you is: ${tekst.charAt(0).toLowerCase() + tekst.slice(1)}` : "";
  if (c || grens) uit.push(`${c}${grens}.`);
  return uit.slice(0, 3);
}
