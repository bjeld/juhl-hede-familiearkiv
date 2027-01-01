/**
 * Datamodel for familiearkivet.
 *
 * Dokumentation knyttes til det enkelte udsagn (Claim) og den enkelte relation,
 * aldrig til personen som helhed.
 */

/** Dokumentationsstatus for et konkret udsagn eller en konkret relation. */
export type EvidenceStatus =
  | 'kirkebog' // Original kirkebog kontrolleret i undersøgelsen
  | 'kommunalt' // Kommunalt register
  | 'folketaelling' // Original folketællingsliste kontrolleret
  | 'fagbiografi' // Samtidig fagbiografi eller årbog
  | 'vejviser' // Samtidig vejviser, adresse- eller telefonbog
  | 'trykt' // Trykt slægtshistorie
  | 'arkivkatalog' // Arkivkatalog eller lokalhistorisk registrering
  | 'familieoplysning' // Oplyst af familien, ikke efterprøvet i en kilde
  | 'sandsynlig' // Sandsynligt, men ikke bekræftet
  | 'uafklaret' // Uafklaret
  | 'afvist'; // Afvist navneforveksling

export type DatePrecision =
  | 'exact' // Præcis dato
  | 'year' // Kun år
  | 'about' // Cirka (evt. årti)
  | 'before' // Før en dato
  | 'between' // Mellem to årstal (fx bogårgange)
  | 'unknown'; // Ukendt

export interface HistDate {
  precision: DatePrecision;
  year?: number;
  month?: number;
  day?: number;
  /** For 'between': slutår. */
  toYear?: number;
  /** For 'about': angiver et årti (fx 1870'erne). */
  decade?: boolean;
  /** Hvordan en omtrentlig dato er udledt, fx "10 år i 1893". */
  derivation?: string;
}

export interface Citation {
  sourceId: string;
  /** Side, indførselsnummer o.l. */
  locator?: string;
  note?: string;
}

export interface Claim<T> {
  value: T;
  status: EvidenceStatus;
  citations: Citation[];
  note?: string;
}

export type Sex = 'M' | 'F' | 'U';
export type Living = 'no' | 'possibly' | 'yes';

/** Hvilken del af præsentationen personen hører til. */
export type PersonGroup =
  | 'familie' // Den dokumenterede familie
  | 'uafklaret-identitet'; // Mulig samme person som en anden, men ikke bekræftet

export interface Person {
  id: string;
  /** Visningsnavn, som det bruges i træet. */
  name: string;
  /** Fulde navn, så vidt kendt. */
  fullName: string;
  /** Pigenavn/efternavnstilføjelse til visning, fx "gift Hansen". */
  nameNote?: string;
  /** Navnevarianter med kilde-/statusoplysning. */
  variants: Claim<string>[];
  sex: Sex;
  /** Kun 'no' må ligge i src/data/family.json. Importen fjerner eller anonymiserer resten. */
  living: Living;
  /** Sat af importen: en nulevende person uden navn og oplysninger, som holder træet sammen. */
  anonymous?: boolean;
  group: PersonGroup;
  /** Sidegren (søskende, ægtefæller til søskende m.m.) – kan skjules. */
  sideBranch?: boolean;
  /** Kort undertitel på kortet, fx "smeden". */
  epithet?: string;
  occupations: Claim<string>[];
  /** Historiske bopæle. Aldrig nuværende adresser. */
  residences: Claim<{ place: string; period?: string }>[];
  portraitId?: string;
  /** Konkrete usikkerheder og manglende oplysninger. */
  uncertainties: string[];
  /** Rettelser til tidligere aflæsninger, som skal bevares. */
  corrections?: string[];
  /** Fri forklaring til panelet. */
  summary?: string;
}

export type EventType =
  | 'fødsel'
  | 'dåb'
  | 'konfirmation'
  | 'navneændring'
  | 'vielse'
  | 'død'
  | 'begravelse'
  | 'uddannelse'
  | 'erhverv'
  | 'bopæl'
  | 'flytning'
  | 'registrering'
  | 'fotografi'
  | 'omtale';

export interface LifeEvent {
  id: string;
  type: EventType;
  personIds: string[];
  date: HistDate;
  place?: string;
  /** Kort beskrivelse til tidslinjen. */
  title: string;
  description?: string;
  status: EvidenceStatus;
  citations: Citation[];
  /** Indgår i familiens samlede tidslinje og i filmen. */
  familyTimeline?: boolean;
}

/** En familieenhed: et ægteskab eller et forældrepar. Hvert ægteskab er sin egen enhed. */
export interface Union {
  id: string;
  partners: [string, string];
  kind: 'ægteskab' | 'forældrepar' | 'partner/ægtefælle';
  /** Rækkefølge for personer med flere ægteskaber, set fra `orderFor`. */
  order?: number;
  orderFor?: string;
  status: EvidenceStatus;
  citations: Citation[];
  marriageEventId?: string;
  note?: string;
}

/**
 * Et enkelt forælder–barn-forhold. Hver forælder registreres for sig,
 * så et barn aldrig automatisk får begge medlemmer af en familieenhed som forældre.
 */
export interface ParentChild {
  id: string;
  parentId: string;
  childId: string;
  role: 'far' | 'mor';
  /** Den familieenhed barnet visuelt hører under – kun når begge forældre er dokumenteret. */
  unionId?: string;
  status: EvidenceStatus;
  citations: Citation[];
  note?: string;
}

/** En mulig, men ubekræftet identitet mellem to person-ID'er. Aldrig en slægtslinje. */
export interface IdentityHypothesis {
  id: string;
  personA: string;
  personB: string;
  label: string;
  status: EvidenceStatus;
  explanation: string;
  citations: Citation[];
}

export type SourceKind =
  | 'kirkebog'
  | 'kommunalt register'
  | 'fagbiografi'
  | 'årbog'
  | 'vejviser'
  | 'trykt slægtshistorie'
  | 'arkivregistrering'
  | 'lokalhistorie'
  | 'privat slægtstræ'
  | 'folketælling'
  | 'militært register'
  | 'billede'
  | 'faglitteratur'
  | 'navneopslag'
  | 'privat familiearkiv'
  | 'avisindeks'
  | 'dødsannonce'
  | 'mindeside'
  | 'skoleberetning'
  | 'fotoregistrering'
  | 'familieoplysning'
  | 'brugeroplysning'
  | 'navneliste'
  | 'katalog'
  | 'arkivoversigt'
  | 'arkivsøgning'
  | 'søgning'
  | 'vejledning';

export interface Source {
  id: string;
  title: string;
  kind: SourceKind;
  url?: string;
  repository?: string;
  year?: string;
  note?: string;
}

export interface Portrait {
  id: string;
  personId: string;
  file: string;
  width?: number;
  height?: number;
  /** CSS object-position for beskæring i små kort (bevarer proportioner). */
  focus?: string;
  caption: string;
  date: HistDate;
  photographer?: string;
  archive: string;
  archiveRef?: string;
  sourcePageUrl: string;
  imageUrl: string;
  credit: string;
  identification: string;
  license?: string;
  licenseUrl?: string;
  rightsNote: string;
  caveat?: string;
}

/** Et nyere foto af et sted, hvor noget i familiens historie skete. Ingen personer fra familien er afbildet. */
export interface PlaceImage {
  id: string;
  file: string;
  width?: number;
  height?: number;
  title: string;
  place: string;
  /** ÅÅÅÅ-MM-DD, som kilden angiver den. */
  photoDate?: string | null;
  credit: string;
  sourcePageUrl: string;
  license: string;
  licenseUrl: string;
  changes?: string;
  note?: string;
  eventIds: string[];
}

export interface OpenQuestion {
  id: string;
  question: string;
  context: string;
  personIds: string[];
  citations: Citation[];
}

/** Personer i afviste navneforvekslinger. De indgår ikke i stamtræet. */
export interface RejectedPerson {
  id: string;
  name: string;
  birth?: HistDate;
  death?: HistDate;
  role: string;
}

export interface RejectedConfusion {
  id: string;
  title: string;
  summary: string;
  whyRejected: string[];
  relatedPersonId: string;
  people: RejectedPerson[];
  citations: Citation[];
  caveat: string;
}

export interface Correction {
  id: string;
  personId: string;
  wrong: string;
  right: string;
  basis: string;
  citations: Citation[];
}

export type LeadKind = 'arkivspor' | 'registerspor' | 'negativt fund' | 'adgangsproblem' | 'misvisende fund' | 'trukket tilbage' | 'kildespor' | 'søgespor' | 'avisindeks' | 'adgang og afgrænsning' | 'afklaret';

export interface ResearchLead {
  id: string;
  kind: LeadKind;
  title: string;
  body: string[];
  personIds: string[];
  citations: Citation[];
}

export interface Meta {
  familyName: string;
  siteTitle: string;
  subtitle?: string | null;
  language: string;
  /** Personen, træet og filmen udgår fra. */
  rootPersonId: string;
  /** Forbehold, der vises øverst på alle sider. */
  caveat?: string | null;
  /** Sættes af importen, når nulevende personer er udeladt. */
  livingOmitted?: boolean;
}

/** Hele indholdet af src/data/family.json. */
export interface FamilyData {
  meta: Meta;
  people: Person[];
  events: LifeEvent[];
  unions: Union[];
  parentChild: ParentChild[];
  sources: Source[];
  portraits: Portrait[];
  placeImages: PlaceImage[];
  identityHypotheses: IdentityHypothesis[];
  openQuestions: OpenQuestion[];
  researchLeads: ResearchLead[];
  corrections: Correction[];
  rejectedConfusions: RejectedConfusion[];
}
