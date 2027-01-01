import type { Citation, FamilyData, HistDate, LeadKind, LifeEvent, Person, PlaceImage, Portrait, SourceKind } from './types';

/**
 * Klargøring og kontrol af familiens data. Bruges af `npm run import` og af testene.
 * Filen har ingen afhængigheder, så Node kan køre den direkte.
 */

const ENUMS = {
  status: ['kirkebog', 'kommunalt', 'folketaelling', 'fagbiografi', 'vejviser', 'trykt', 'arkivkatalog', 'familieoplysning', 'sandsynlig', 'uafklaret', 'afvist'],
  precision: ['exact', 'year', 'about', 'before', 'between', 'unknown'],
  event: ['fødsel', 'dåb', 'konfirmation', 'navneændring', 'vielse', 'død', 'begravelse', 'uddannelse', 'erhverv', 'bopæl', 'flytning', 'registrering', 'fotografi', 'omtale'],
  union: ['ægteskab', 'forældrepar', 'partner/ægtefælle'],
  role: ['far', 'mor'],
  sex: ['M', 'F', 'U'],
  group: ['familie', 'uafklaret-identitet'],
  source: [
    'kirkebog', 'kommunalt register', 'fagbiografi', 'årbog', 'vejviser', 'trykt slægtshistorie', 'arkivregistrering', 'lokalhistorie',
    'privat slægtstræ', 'folketælling', 'militært register', 'billede', 'faglitteratur', 'navneopslag', 'privat familiearkiv',
    'avisindeks', 'dødsannonce', 'mindeside', 'skoleberetning', 'fotoregistrering', 'familieoplysning', 'brugeroplysning', 'navneliste', 'katalog', 'arkivoversigt', 'arkivsøgning', 'søgning', 'vejledning',
  ],
  lead: ['arkivspor', 'registerspor', 'negativt fund', 'adgangsproblem', 'misvisende fund', 'trukket tilbage', 'kildespor', 'søgespor', 'avisindeks', 'adgang og afgrænsning', 'afklaret'],
};

const LISTS = [
  'people', 'events', 'unions', 'parentChild', 'sources', 'portraits', 'placeImages',
  'identityHypotheses', 'openQuestions', 'researchLeads', 'corrections', 'rejectedConfusions',
] as const;
const REQUIRED = ['people', 'events', 'unions', 'parentChild', 'sources'];

/** De personfelter, siden bruger. Alt andet kan være internt, fx henvisninger til billeder uden brugsret. */
const PERSON_FIELDS: (keyof Person)[] = [
  'id', 'name', 'fullName', 'nameNote', 'variants', 'sex', 'living', 'anonymous', 'group', 'sideBranch', 'epithet',
  'occupations', 'residences', 'portraitId', 'uncertainties', 'corrections', 'summary',
];

/** Stedfotos: kun det, siden viser. */
const PLACE_FIELDS: (keyof PlaceImage)[] = [
  'id', 'file', 'width', 'height', 'title', 'place', 'photoDate', 'credit', 'sourcePageUrl', 'license', 'licenseUrl', 'changes', 'note', 'eventIds',
];

/** Så længe efter fødslen regnes en person uden dødsfald som muligvis nulevende. */
const LIVING_YEARS = 110;
export const ANONYMOUS_NAME = 'Nulevende';
const ANONYMOUS_UNSURE = 'Muligvis nulevende';

/** Andre skrivemåder for status, som indsamlingen har brugt. */
const STATUS_ALIAS: Record<string, string> = {
  'oplyst af bruger': 'familieoplysning',
  'bekræftet af bruger': 'familieoplysning',
  'fødenavn oplyst af bruger': 'familieoplysning',
  skoleberetning: 'fagbiografi', // dækker i forvejen skolemeddelelser
};

/** Andre skrivemåder for kildetyper. */
const KIND_ALIAS: Record<string, SourceKind> = {
  folketaelling: 'folketælling', brugsvejledning: 'vejledning', 'privat slægtsside': 'privat slægtstræ',
  erindringer: 'lokalhistorie', gårdhistorie: 'lokalhistorie', skifteuddrag: 'lokalhistorie', biografi: 'fagbiografi',
  valgstatistik: 'faglitteratur', arkivregister: 'arkivregistrering', billedspor: 'billede',
};

/** Andre skrivemåder for begivenheder og spor. Titlen fortæller stadig præcist, hvad det drejer sig om. */
const EVENT_ALIAS: Record<string, LifeEvent['type']> = {
  'dåbens publikation': 'registrering', fæste: 'registrering', testamente: 'registrering', valg: 'erhverv',
};
const LEAD_ALIAS: Record<string, LeadKind> = { billedspor: 'kildespor', originalkontrol: 'kildespor' };

const alias = (x: object) => {
  const s = x as { status?: string };
  if (s.status && STATUS_ALIAS[s.status]) s.status = STATUS_ALIAS[s.status];
};

/** Udfylder valgfrie felter, så resten af koden kan regne med dem. */
export function normalize(input: unknown): FamilyData {
  if (!input || typeof input !== 'object') throw new Error('Filen skal indeholde ét JSON-objekt.');
  const d = structuredClone(input) as FamilyData & Record<string, unknown>;
  if (!d.meta || typeof d.meta !== 'object') throw new Error('Feltet "meta" mangler.');
  for (const k of LISTS) {
    if (d[k] == null && !REQUIRED.includes(k)) (d as Record<string, unknown>)[k] = [];
    if (!Array.isArray(d[k])) throw new Error(`"${k}" mangler eller er ikke en liste.`);
  }
  const parentRole = new Map(d.parentChild.map((l) => [l.parentId, l.role]));
  for (const p of d.people) {
    // Forælderrollen er den eneste sikre angivelse af køn, når feltet mangler.
    p.sex ??= parentRole.get(p.id) === 'far' ? 'M' : parentRole.get(p.id) === 'mor' ? 'F' : 'U';
    p.variants ??= [];
    p.occupations ??= [];
    p.residences ??= [];
    p.uncertainties ??= [];
    p.group ??= 'familie';
    p.fullName ??= p.name;
    for (const c of [...p.variants, ...p.occupations, ...p.residences]) {
      c.citations ??= [];
      alias(c);
    }
  }
  for (const list of [d.events, d.unions, d.parentChild, d.identityHypotheses, d.openQuestions, d.researchLeads, d.corrections, d.rejectedConfusions]) {
    for (const x of list) {
      x.citations ??= [];
      alias(x);
    }
  }
  for (const s of d.sources) s.kind = KIND_ALIAS[s.kind] ?? s.kind;
  for (const e of d.events) e.type = EVENT_ALIAS[e.type] ?? e.type;
  for (const l of d.researchLeads) l.kind = LEAD_ALIAS[l.kind] ?? l.kind;
  for (const r of d.rejectedConfusions) {
    r.people ??= [];
    r.whyRejected ??= [];
  }
  for (const x of [...d.openQuestions, ...d.researchLeads]) x.personIds ??= [];
  return d;
}

/** Portrætter med afklaret brugsret. De gælder på tværs af datafiler, men erstatter aldrig et portræt i filen. */
export function addPortraits(d: FamilyData, portraits: Portrait[]) {
  for (const portrait of portraits) {
    const p = d.people.find((x) => x.id === portrait.personId);
    if (!p || p.portraitId || d.portraits.some((x) => x.personId === p.id)) continue;
    d.portraits.push(portrait);
    p.portraitId = portrait.id;
  }
}

/** Familiens egne bekræftelser af, at en person er død. De gælder, også når filen siger "possibly" – men ikke "yes". */
export function confirmDeceased(d: FamilyData, ids: string[]): string[] {
  const hits = d.people.filter((p) => ids.includes(p.id) && p.living !== 'no' && p.living !== 'yes');
  for (const p of hits) p.living = 'no';
  return hits.map((p) => p.name);
}

/** Nulevende, medmindre data siger "no". Uden `living` afgør dødsfald og alder det. */
export function mayBeLiving(p: Person, d: FamilyData, thisYear: number): boolean {
  if (p.living) return p.living !== 'no';
  const of = (types: string[]) => d.events.find((e) => types.includes(e.type) && e.personIds[0] === p.id);
  if (of(['død', 'begravelse'])) return false;
  const born = of(['fødsel', 'dåb'])?.date.year;
  return born == null || born > thisYear - LIVING_YEARS;
}

export interface LivingResult {
  data: FamilyData;
  removed: string[];
  anonymised: string[];
  /** Felter i filen, som arkivet ikke bruger, og som derfor ikke er taget med. */
  ignored: string[];
  /** Tekster og kilder, der er udeladt, fordi de nævner en nulevende. */
  redacted: string[];
  /** Navne, der ikke må stå tilbage nogen steder i data. */
  names: string[];
}

/**
 * Fjerner alle, der er eller kan være nulevende. Udgangspersonen og de nulevende
 * aner, der binder den til afdøde slægtninge, bliver til kort uden navn og oplysninger.
 */
export function omitLiving(input: FamilyData, thisYear: number): LivingResult {
  const d = structuredClone(input);
  const living = new Set(d.people.filter((p) => mayBeLiving(p, d, thisYear)).map((p) => p.id));
  const fullNames = [
    ...new Set(
      d.people
        .filter((p) => living.has(p.id) && !p.anonymous)
        .flatMap((p) => [p.name, p.fullName, ...p.variants.map((v) => v.value)])
        .filter((n) => n && n.trim().includes(' ')),
    ),
  ];

  // Nulevende i lige linje bagud fra udgangspersonen beholdes som anonyme led.
  const keep = new Map<string, string>();
  const queue = living.has(d.meta.rootPersonId) ? [d.meta.rootPersonId] : [];
  while (queue.length) {
    const id = queue.shift()!;
    if (keep.has(id)) continue;
    keep.set(id, `nulevende-${keep.size + 1}`);
    for (const l of d.parentChild) if (l.childId === id && living.has(l.parentId)) queue.push(l.parentId);
  }
  const gone = (id: string) => living.has(id) && !keep.has(id);
  const map = (id: string) => keep.get(id) ?? id;

  // Vises de afdøde med samme fornavn, kan fornavnet ikke bruges til at genkende en nulevende.
  const publicWords = new Set(d.people.filter((p) => !living.has(p.id)).flatMap((p) => p.fullName.split(/\s+/)));
  const names = [...fullNames, ...new Set(fullNames.map((n) => n.split(' ')[0]).filter((n) => n.length > 1 && !publicWords.has(n)))];

  // Kilder, der blev brugt før, men kun til det fjernede, skal også væk.
  const cited = (x: FamilyData) => new Set([...citationsIn(x)].map((c) => c.sourceId));
  const before = cited(d);

  d.meta.rootPersonId = map(d.meta.rootPersonId);
  d.people = d.people
    .filter((p) => !gone(p.id))
    .map((p) =>
      keep.has(p.id)
        ? {
            id: map(p.id), name: anonymousName(p), fullName: anonymousName(p), sex: 'U', living: 'no', anonymous: true, group: 'familie',
            variants: [], occupations: [], residences: [], uncertainties: [],
          }
        : { ...p, living: 'no' },
    );

  // En begivenhed følger sin hovedperson; ved vielser begge parter.
  d.events = d.events
    .filter((e) => !(e.type === 'vielse' ? e.personIds.slice(0, 2) : e.personIds.slice(0, 1)).some((id) => living.has(id)))
    .map((e) => ({ ...e, personIds: e.personIds.filter((id) => !living.has(id)) }));

  const unionIds = new Map<string, string>();
  d.unions = d.unions
    .filter((u) => !u.partners.some(gone))
    .map((u, i) => {
      if (!u.partners.some((id) => living.has(id))) return u;
      const id = `u-nulevende-${i + 1}`;
      unionIds.set(u.id, id);
      return { id, partners: [map(u.partners[0]), map(u.partners[1])], kind: u.kind, status: u.status, citations: [] };
    });
  const unionLeft = new Set(d.unions.map((u) => u.id));
  d.parentChild = d.parentChild
    .filter((l) => !gone(l.parentId) && !gone(l.childId))
    .map((l, i) => {
      const unionId = l.unionId && (unionIds.get(l.unionId) ?? l.unionId);
      const base = { ...l, unionId: unionId && unionLeft.has(unionId) ? unionId : undefined };
      if (!living.has(l.parentId) && !living.has(l.childId)) return base;
      return { id: `pc-nulevende-${i + 1}`, parentId: map(l.parentId), childId: map(l.childId), role: l.role, unionId: base.unionId, status: l.status, citations: [] };
    });

  const none = (ids: string[]) => !ids.some((id) => living.has(id));
  d.portraits = d.portraits.filter((p) => none([p.personId]));
  // Et stedfoto følger begivenhederne. Er de alle udeladt, udelades fotoet også. Ukendte begivenheder fanges af kontrollen.
  const eventLeft = new Set(d.events.map((e) => e.id));
  const eventGone = new Set(input.events.map((e) => e.id).filter((id) => !eventLeft.has(id)));
  d.placeImages = d.placeImages
    .filter((i) => !(i as { depictedPersonIds?: string[] }).depictedPersonIds?.length)
    .map((i) => ({ ...i, eventIds: (i.eventIds ?? []).filter((id) => !eventGone.has(id)) }))
    .filter((i) => i.eventIds.length);
  d.identityHypotheses = d.identityHypotheses.filter((h) => none([h.personA, h.personB]));
  d.openQuestions = d.openQuestions.filter((q) => none(q.personIds));
  d.researchLeads = d.researchLeads.filter((l) => none(l.personIds));
  d.corrections = d.corrections.filter((c) => none([c.personId]));
  d.rejectedConfusions = d.rejectedConfusions.filter((r) => none([r.relatedPersonId]));

  // Ukendte felter kan indeholde hvad som helst og tages derfor aldrig med.
  const ignored = Object.keys(d).filter((k) => k !== 'meta' && !(LISTS as readonly string[]).includes(k));
  for (const k of ignored) delete (d as unknown as Record<string, unknown>)[k];
  for (const p of d.people) for (const k of Object.keys(p)) if (!(PERSON_FIELDS as string[]).includes(k)) delete (p as unknown as Record<string, unknown>)[k];
  for (const i of d.placeImages) for (const k of Object.keys(i)) if (!(PLACE_FIELDS as string[]).includes(k)) delete (i as unknown as Record<string, unknown>)[k];
  const redacted = redact(d, names);
  const after = cited(d);
  d.sources = d.sources.filter((s) => after.has(s.id) || !before.has(s.id));
  neutralIds(d, names);
  if (living.size) d.meta.livingOmitted = true;

  const nameOf = (id: string) => input.people.find((p) => p.id === id)!.name;
  return { data: d, removed: [...living].filter(gone).map(nameOf), anonymised: [...keep.keys()].map(nameOf), ignored, redacted, names };
}

const anonymousName = (p: Person) => (p.anonymous ? p.name : p.living === 'yes' ? ANONYMOUS_NAME : ANONYMOUS_UNSURE);

/** Finder et navn på en nulevende i en tekst, når de afdødes fulde navne er taget ud. */
function finder(d: FamilyData, names: string[]) {
  const known = [...new Set(d.people.filter((p) => !p.anonymous).flatMap((p) => [p.fullName, p.name, ...p.variants.map((v) => v.value)]))]
    .filter((n) => n.includes(' ') && !names.includes(n))
    .sort((a, b) => b.length - a.length);
  const word = (n: string) => new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:['’]?s)?(?![\\p{L}])`, n.includes(' ') ? 'iu' : 'u');
  const tests = names.map((n) => [n, word(n)] as const);
  return (text: string) => {
    const rest = known.reduce((t, n) => t.replaceAll(n, '·'), text);
    return tests.find(([, re]) => re.test(rest))?.[0];
  };
}

const fold = (s: string) => s.toLowerCase().replaceAll('ø', 'oe').replaceAll('æ', 'ae').replaceAll('å', 'aa').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Fjerner valgfrie tekster, kilder og ID'er, der nævner en nulevende. Resten stopper kontrollen. */
function redact(d: FamilyData, names: string[]): string[] {
  const out: string[] = [];
  const find = finder(d, names);
  const hit = (t?: string | null) => !!t && !!find(t);
  if (hit(d.meta.caveat)) {
    d.meta.caveat = 'Arkivet er under udarbejdelse. Nulevende og muligvis nulevende personer vises ikke.';
    out.push('meta.caveat: erstattet af en neutral tekst');
  }
  // Et spørgsmål, der nævner en nulevende, giver ikke mening uden navnet og udelades helt.
  d.openQuestions = d.openQuestions.filter((q) => {
    if (!hit(q.question)) return true;
    out.push(`spørgsmål ${q.id}: udeladt`);
    return false;
  });
  const dropped = new Set(d.sources.filter((s) => hit(s.title)).map((s) => s.id));
  d.sources = d.sources.filter((s) => !dropped.has(s.id));
  dropped.forEach((id) => out.push(`kilde ${id}: udeladt`));
  // Længere tekster beholder de sætninger, der ikke nævner nogen nulevende.
  const trim = (o: object, key: string, where: string) => {
    const x = o as Record<string, string | undefined>;
    const text = x[key];
    if (!hit(text)) return;
    const rest = text!.split(/(?<=(?:[^\d\s]|\d{4})[.!?])\s+/).filter((t) => !hit(t)).join(' ');
    if (rest && !hit(rest)) x[key] = rest;
    else delete x[key];
    out.push(`${where}: sætning i ${key} udeladt`);
  };
  for (const s of d.sources) trim(s, 'note', `kilde ${s.id}`);
  for (const q of d.openQuestions) trim(q, 'context', `spørgsmål ${q.id}`);
  for (const l of d.researchLeads) l.body.forEach((_, i) => trim(l.body, String(i), `spor ${l.id}`));
  for (const l of d.researchLeads) l.body = l.body.filter(Boolean);
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    const o = node as Record<string, unknown>;
    if (Array.isArray(o.citations)) o.citations = (o.citations as Citation[]).filter((c) => !dropped.has(c.sourceId));
    if (typeof o.sourceId === 'string') for (const k of ['locator', 'note']) if (hit(o[k] as string)) delete o[k];
    Object.values(o).forEach(walk);
  };
  walk(d);
  for (const p of d.people) {
    trim(p, 'summary', `person ${p.id}`);
    const kept = p.uncertainties.filter((u) => !hit(u));
    if (kept.length < p.uncertainties.length) out.push(`person ${p.id}: ${p.uncertainties.length - kept.length} forbehold udeladt`);
    p.uncertainties = kept;
  }
  for (const e of d.events) trim(e, 'description', `begivenhed ${e.id}`);
  for (const x of [...d.unions, ...d.parentChild]) trim(x, 'note', `relation ${x.id}`);

  return out;
}

/** Fornavne kan også stå i ID'er, fx "kilde-nanna". De får neutrale navne overalt. */
function neutralIds(d: FamilyData, names: string[]) {
  const given = new Set(names.filter((n) => !n.includes(' ')).map(fold));
  const about = (id: string) => fold(id).split(/[^a-z0-9]+/).some((w) => given.has(w));

  // En kilde, der er opkaldt efter en nulevende, er dennes egen indførsel. Den bruges kun, hvor den er eneste belæg.
  const own = new Set(d.sources.filter((s) => about(s.id)).map((s) => s.id));
  const prune = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const o = node as { citations?: Citation[] };
    if (Array.isArray(o.citations) && o.citations.some((c) => !own.has(c.sourceId))) o.citations = o.citations.filter((c) => !own.has(c.sourceId));
    Object.values(node).forEach(prune);
  };
  prune(d);
  const used = new Set([...citationsIn(d)].map((c) => c.sourceId));
  d.sources = d.sources.filter((s) => !own.has(s.id) || used.has(s.id));

  const rename = new Map<string, string>();
  for (const [prefix, list] of [['kilde', d.sources], ['relation', d.unions], ['relation', d.parentChild], ['begivenhed', d.events]] as const) {
    for (const x of list) if (about(x.id)) rename.set(x.id, `${prefix}-uden-navn-${rename.size + 1}`);
  }
  const swap = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (['id', 'sourceId', 'unionId', 'marriageEventId'].includes(k) && rename.has(v as string)) (node as Record<string, unknown>)[k] = rename.get(v as string);
      else swap(v);
    }
  };
  swap(d);
}

function* citationsIn(node: unknown): Generator<Citation> {
  if (Array.isArray(node)) for (const x of node) yield* citationsIn(x);
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'citations' && Array.isArray(v)) yield* v as Citation[];
      else yield* citationsIn(v);
    }
  }
}

export interface Report {
  errors: string[];
  warnings: string[];
}

/** Kontrollerer data, der skal vises på siden. */
export function validate(d: FamilyData, forbiddenNames: string[] = []): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (where: string, msg: string): void => void errors.push(`${where}: ${msg}`);
  const oneOf = (where: string, field: string, value: unknown, allowed: string[]) => {
    if (!allowed.includes(value as string)) err(where, `${field} er "${String(value)}" – skal være en af: ${allowed.join(', ')}`);
  };

  for (const k of ['familyName', 'siteTitle', 'language', 'rootPersonId'] as const) if (!d.meta[k]) err('meta', `${k} mangler`);
  for (const k of LISTS) {
    const seen = new Set<string>();
    for (const x of d[k]) {
      if (!x.id) err(k, 'en post mangler id');
      else if (seen.has(x.id)) err(k, `id "${x.id}" bruges flere gange`);
      seen.add(x.id);
    }
  }

  const personIds = new Set(d.people.map((p) => p.id));
  const anonymous = new Set(d.people.filter((p) => p.anonymous).map((p) => p.id));
  const eventById = new Map(d.events.map((e) => [e.id, e]));
  const unionById = new Map(d.unions.map((u) => [u.id, u]));
  const sourceIds = new Set(d.sources.map((s) => s.id));
  const portraitById = new Map(d.portraits.map((p) => [p.id, p]));
  const person = (where: string, id: string) => {
    if (!personIds.has(id)) err(where, `personen "${id}" findes ikke`);
  };
  const cites = (where: string, list: Citation[], needed: boolean) => {
    if (needed && !list.length) err(where, 'mangler kildehenvisning (citations)');
    for (const c of list) if (!sourceIds.has(c.sourceId)) err(where, `kilden "${c.sourceId}" findes ikke`);
  };
  const date = (where: string, x: HistDate | undefined) => {
    if (!x) return err(where, 'dato mangler – brug { "precision": "unknown" }');
    oneOf(where, 'precision', x.precision, ENUMS.precision);
    if (x.precision !== 'unknown' && !Number.isInteger(x.year)) err(where, 'år mangler');
    if (x.precision === 'exact') {
      const t = new Date(Date.UTC(x.year ?? 0, (x.month ?? 0) - 1, x.day ?? 0));
      if (!x.month || !x.day || t.getUTCMonth() !== x.month - 1 || t.getUTCDate() !== x.day) err(where, 'en præcis dato skal have gyldig måned og dag');
    }
    if (x.precision === 'between' && !(x.toYear! >= x.year!)) err(where, '"between" kræver toYear, der ikke ligger før year');
  };

  person('meta.rootPersonId', d.meta.rootPersonId);
  for (const p of d.people) {
    const w = `person ${p.id}`;
    if (!p.name) err(w, 'name mangler');
    if (p.living !== 'no') err(w, 'er eller kan være nulevende og må ikke ligge i data – brug npm run import');
    oneOf(w, 'sex', p.sex, ENUMS.sex);
    oneOf(w, 'group', p.group, ENUMS.group);
    for (const c of [...p.variants, ...p.occupations, ...p.residences]) {
      oneOf(w, 'status', c.status, ENUMS.status);
      cites(`${w} (${typeof c.value === 'string' ? c.value : c.value.place})`, c.citations, true);
    }
    if (p.portraitId && portraitById.get(p.portraitId)?.personId !== p.id) err(w, `portrættet "${p.portraitId}" findes ikke eller hører til en anden`);
  }
  for (const e of d.events) {
    const w = `begivenhed ${e.id}`;
    oneOf(w, 'type', e.type, ENUMS.event);
    oneOf(w, 'status', e.status, ENUMS.status);
    if (!e.title) err(w, 'title mangler');
    if (!e.personIds?.length) err(w, 'personIds er tom');
    e.personIds?.forEach((id) => person(w, id));
    date(w, e.date);
    cites(w, e.citations, true);
  }
  for (const u of d.unions) {
    const w = `familieenhed ${u.id}`;
    oneOf(w, 'kind', u.kind, ENUMS.union);
    oneOf(w, 'status', u.status, ENUMS.status);
    if (u.partners?.length !== 2 || u.partners[0] === u.partners[1]) err(w, 'skal have to forskellige partnere');
    u.partners?.forEach((id) => person(w, id));
    if (u.marriageEventId && eventById.get(u.marriageEventId)?.type !== 'vielse') err(w, `vielsen "${u.marriageEventId}" findes ikke`);
    if (u.orderFor) person(w, u.orderFor);
    if (u.order && !u.orderFor) err(w, 'order kræver orderFor');
    cites(w, u.citations, !u.partners?.some((id) => anonymous.has(id)));
  }
  for (const l of d.parentChild) {
    const w = `forælder–barn ${l.id}`;
    person(w, l.parentId);
    person(w, l.childId);
    oneOf(w, 'role', l.role, ENUMS.role);
    oneOf(w, 'status', l.status, ENUMS.status);
    if (l.parentId === l.childId) err(w, 'en person kan ikke være sin egen forælder');
    if (l.unionId && !unionById.get(l.unionId)?.partners.includes(l.parentId)) err(w, `familieenheden "${l.unionId}" findes ikke eller har ikke forælderen med`);
    cites(w, l.citations, !anonymous.has(l.parentId) && !anonymous.has(l.childId));
  }
  for (const s of d.sources) {
    oneOf(`kilde ${s.id}`, 'kind', s.kind, ENUMS.source);
    if (!s.title) err(`kilde ${s.id}`, 'title mangler');
    if (s.url && !/^https?:\/\//.test(s.url)) err(`kilde ${s.id}`, 'url skal begynde med http');
  }
  for (const p of d.portraits) {
    const w = `portræt ${p.id}`;
    person(w, p.personId);
    date(w, p.date);
    if (!/^images\/[\w.-]+$/.test(p.file ?? '')) err(w, 'file skal være på formen "images/navn.jpg"');
    for (const k of ['caption', 'credit', 'identification', 'rightsNote'] as const) if (!p[k]) err(w, `${k} mangler`);
  }
  const eventIds = new Set(d.events.map((e) => e.id));
  for (const i of d.placeImages) {
    const w = `stedfoto ${i.id}`;
    if (!/^images\/[\w.-]+$/.test(i.file ?? '')) err(w, 'file skal være på formen "images/navn.jpg"');
    for (const k of ['title', 'place', 'credit', 'license'] as const) if (!i[k]) err(w, `${k} mangler`);
    for (const k of ['sourcePageUrl', 'licenseUrl'] as const) if (!/^https:\/\//.test(i[k] ?? '')) err(w, `${k} skal begynde med https`);
    if (i.photoDate && !/^\d{4}-\d{2}-\d{2}$/.test(i.photoDate)) err(w, 'photoDate skal være ÅÅÅÅ-MM-DD');
    for (const id of i.eventIds) if (!eventIds.has(id)) err(w, `ukendt begivenhed "${id}"`);
  }
  for (const h of d.identityHypotheses) {
    person(`identitet ${h.id}`, h.personA);
    person(`identitet ${h.id}`, h.personB);
    oneOf(`identitet ${h.id}`, 'status', h.status, ENUMS.status);
    cites(`identitet ${h.id}`, h.citations, false);
  }
  for (const x of [...d.openQuestions, ...d.researchLeads]) {
    x.personIds.forEach((id) => person(x.id, id));
    cites(x.id, x.citations, false);
  }
  for (const l of d.researchLeads) {
    oneOf(`spor ${l.id}`, 'kind', l.kind, ENUMS.lead);
    if (!Array.isArray(l.body)) err(`spor ${l.id}`, 'body skal være en liste af tekster');
  }
  for (const c of d.corrections) (person(c.id, c.personId), cites(c.id, c.citations, false));
  for (const r of d.rejectedConfusions) {
    person(r.id, r.relatedPersonId);
    cites(r.id, r.citations, false);
    for (const p of r.people) for (const x of [p.birth, p.death]) if (x) date(`${r.id} (${p.name})`, x);
  }

  // Ingen må være sin egen ane.
  const parents = new Map<string, string[]>();
  for (const l of d.parentChild) parents.set(l.childId, [...(parents.get(l.childId) ?? []), l.parentId]);
  const state = new Map<string, 1 | 2>();
  const walk = (id: string): void => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) return err(`person ${id}`, 'er sin egen ane');
    state.set(id, 1);
    (parents.get(id) ?? []).forEach(walk);
    state.set(id, 2);
  };
  personIds.forEach(walk);

  // Personer uden forbindelse til udgangspersonen kan ikke tegnes i træet.
  const linked = new Set([d.meta.rootPersonId]);
  const edges = [...d.unions.map((u) => u.partners), ...d.parentChild.map((l) => [l.parentId, l.childId])];
  for (let grew = true; grew; ) {
    grew = false;
    for (const [a, b] of edges) if (linked.has(a) !== linked.has(b)) (linked.add(a), linked.add(b), (grew = true));
  }
  for (const p of d.people) if (!linked.has(p.id) && p.group === 'familie') warnings.push(`person ${p.id}: er ikke forbundet med udgangspersonen og vises ikke i overblikket`);

  // Privatliv
  const texts = strings(d);
  const find = finder(d, forbiddenNames);
  for (const { path, text } of texts) {
    const name = find(text);
    if (name) err(path, `nævner en person, der kan være nulevende ("${name}")`);
    if (/[\w.+-]+@[\w-]+\.\w{2,}/.test(text)) err(path, 'indeholder en e-mailadresse');
    if (/(\btlf\.?|\btelefon(nummer)?|\bmobil)\s*:?\s*\+?\d[\d ]{4,}/i.test(text) || /\+45[ \d]{8,}/.test(text)) err(path, 'indeholder et telefonnummer');
  }
  return { errors, warnings };
}

function strings(node: unknown, path = ''): { path: string; text: string }[] {
  if (typeof node === 'string') return [{ path, text: node }];
  if (Array.isArray(node)) return node.flatMap((x, i) => strings(x, `${path}[${(x as { id?: string } | null)?.id ?? i}]`));
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}
