import { describe, expect, it } from 'vitest';
import example from '../../examples/family.example.json';
import { family } from './family';
import { addPortraits, confirmDeceased, normalize, omitLiving, validate } from './prepare';
import type { FamilyData, Person } from './types';

const YEAR = 2026;
const fresh = (): FamilyData => normalize(structuredClone(example));
const prepared = (d: FamilyData) => {
  const r = omitLiving(d, YEAR);
  return { ...r, ...validate(r.data, r.names) };
};

describe('arkivets data', () => {
  it('src/data/family.json er gyldig og uden nulevende', () => {
    expect(validate(normalize(family)).errors).toEqual([]);
    expect(omitLiving(normalize(family), YEAR).removed).toEqual([]);
  });
});

describe('import', () => {
  it('fjerner nulevende og alt, der hører til dem', () => {
    const { data, removed, errors } = prepared(fresh());
    expect(errors).toEqual([]);
    expect(removed).toEqual(['Nulev Eksempel']);
    expect(JSON.stringify(data)).not.toMatch(/nulev-eksempel|Nulev Eksempel/);
    expect(data.meta.livingOmitted).toBe(true);
  });

  it('oversætter andre skrivemåder for typer', () => {
    const raw = structuredClone(example) as unknown as Record<'events' | 'sources' | 'researchLeads', Record<string, unknown>[]>;
    raw.events[0].type = 'dåbens publikation';
    raw.sources[0].kind = 'privat slægtsside';
    raw.researchLeads[0].kind = 'billedspor';
    const d = normalize(raw);
    expect([d.events[0].type, d.sources[0].kind, d.researchLeads[0].kind]).toEqual(['registrering', 'privat slægtstræ', 'kildespor']);
  });

  it('oversætter typerne fra gårdhistorier og skifter og kender konfirmation', () => {
    const raw = structuredClone(example) as unknown as Record<'events' | 'sources' | 'researchLeads', Record<string, unknown>[]>;
    raw.events[0].type = 'testamente';
    raw.events[1].type = 'valg';
    raw.events[2].type = 'konfirmation';
    raw.sources[0].kind = 'gårdhistorie';
    raw.researchLeads[0].kind = 'originalkontrol';
    const d = normalize(raw);
    expect(d.events.slice(0, 3).map((e) => e.type)).toEqual(['registrering', 'erhverv', 'konfirmation']);
    expect([d.sources[0].kind, d.researchLeads[0].kind]).toEqual(['lokalhistorie', 'kildespor']);
  });

  it('tilføjer faste portrætter, men aldrig af nulevende', () => {
    const d = fresh();
    const free = d.people.find((p) => p.living === 'no' && !p.portraitId)!;
    const portrait = (personId: string) => ({
      id: `foto-${personId}`, personId, file: 'images/a.jpg', caption: 'Portræt', date: { precision: 'unknown' as const }, archive: 'Arkiv',
      sourcePageUrl: 'https://example.org', imageUrl: 'https://example.org/a.jpg', credit: 'Fotograf', identification: 'Navngivet', rightsNote: 'Fri',
    });
    addPortraits(d, [portrait(free.id), portrait('nulev-eksempel'), portrait('findes-ikke')]);
    const r = prepared(d);
    expect(r.errors).toEqual([]);
    expect(r.data.people.find((p) => p.id === free.id)!.portraitId).toBe(`foto-${free.id}`);
    expect(r.data.portraits.map((p) => p.id)).not.toContain('foto-nulev-eksempel');
    expect(r.data.portraits.map((p) => p.id)).not.toContain('foto-findes-ikke');
  });

  it('beholder stedfotos ved kendte begivenheder og fjerner resten', () => {
    const d = fresh();
    const hidden = d.events.find((e) => e.personIds.includes('nulev-eksempel'));
    const shown = d.events.find((e) => !e.personIds.includes('nulev-eksempel'))!;
    const photo = {
      id: 'sted', file: 'images/kirke.jpg', title: 'Kirken', place: 'Kirken', credit: 'Fotograf', license: 'CC BY-SA 2.5',
      sourcePageUrl: 'https://example.org/foto', licenseUrl: 'https://example.org/licens', eventIds: [shown.id, ...(hidden ? [hidden.id] : [])], personIds: ['nulev-eksempel'],
    };
    d.placeImages = [photo, { ...photo, id: 'med-person', depictedPersonIds: ['x'] } as typeof photo];
    const r = prepared(d);
    expect(r.errors).toEqual([]);
    expect(r.data.placeImages.map((i) => [i.id, i.eventIds])).toEqual([['sted', [shown.id]]]);
    expect(r.data.placeImages[0]).not.toHaveProperty('personIds');
    r.data.placeImages[0].eventIds.push('findes-ikke');
    expect(validate(r.data, []).errors.join()).toMatch(/ukendt begivenhed/);
  });

  it('regner en person uden living-felt og uden død som muligvis nulevende', () => {
    const d = fresh();
    delete (d.people.find((p) => p.id === 'nulev-eksempel') as Partial<Person>).living;
    expect(prepared(d).removed).toEqual(['Nulev Eksempel']);
  });

  it('lader familiens bekræftelse gælde ved "possibly", men ikke ved "yes"', () => {
    const d = fresh();
    expect(confirmDeceased(d, ['nulev-eksempel'])).toEqual([]);
    d.people.find((p) => p.id === 'nulev-eksempel')!.living = 'possibly';
    expect(confirmDeceased(d, ['nulev-eksempel'])).toEqual(['Nulev Eksempel']);
    expect(prepared(d).removed).toEqual([]);
  });

  it('gør en nulevende udgangsperson anonym, så træet hænger sammen', () => {
    const d = fresh();
    d.meta.rootPersonId = 'nulev-eksempel';
    const { data, errors, warnings, removed } = prepared(d);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(removed).toEqual([]);
    const root = data.people.find((p) => p.id === data.meta.rootPersonId)!;
    expect(root).toMatchObject({ name: 'Nulevende', anonymous: true, sex: 'U' });
    expect(data.parentChild.filter((l) => l.childId === root.id)).toHaveLength(2);
    expect(data.events.some((e) => e.personIds.includes(root.id))).toBe(false);
    expect(JSON.stringify(data)).not.toMatch(/nulev-eksempel|Nulev Eksempel|1975/);
  });

  it('fjerner valgfrie tekster, kilder, ID-navne og ukendte felter, der røber en nulevende', () => {
    const d = fresh();
    d.meta.caveat = 'Oplyst af Nulev.';
    d.people[0].summary = 'Far til Nulev Eksempel.';
    d.sources[0].note = 'Læst i original. Fortalt af Nulev. Side 4.';
    d.researchLeads[0].body = ['Se Nulevs fødselsindførsel.'];
    d.sources.push({ id: 'kilde-familie', title: 'Nulev og de andre', kind: 'familieoplysning' }, { id: 'kilde-nulev-2', title: 'Kirkebog', kind: 'kirkebog' });
    d.events[0].citations.push({ sourceId: 'kilde-familie' }, { sourceId: 'kilde-nulev-2', locator: 'Nulevs oplysning, Nulev' });
    d.openQuestions.push({ id: 'q-navn', question: 'Er det Nulev på billedet?', context: 'Uvist.', personIds: [], citations: [] });
    Object.assign(d.people[0], { imageReferenceIds: ['img-hemmelig'] });
    Object.assign(d, { siblings: [{ personIds: ['nulev-eksempel'] }] });
    const { data, errors, ignored } = prepared(d);
    expect(errors).toEqual([]);
    expect(ignored).toEqual(['siblings']);
    expect(JSON.stringify(data)).not.toMatch(/nulev(?!ende)/i);
    expect(JSON.stringify(data)).not.toContain('img-hemmelig');
    expect(data.openQuestions.some((q) => q.id === 'q-navn')).toBe(false);
    expect(data.sources[0].note).toBe('Læst i original. Side 4.');
    expect(data.events[0].citations).toHaveLength(1);
  });

  it('beholder en nulevendes egen indførsel uden navn, når den er eneste belæg', () => {
    const d = fresh();
    d.sources.push({ id: 'kilde-nulev-2', title: 'Kirkebog', kind: 'kirkebog' });
    d.events[0].citations = [{ sourceId: 'kilde-nulev-2' }];
    const { data, errors } = prepared(d);
    expect(errors).toEqual([]);
    expect(data.events[0].citations[0].sourceId).toBe('kilde-uden-navn-1');
  });

  it('fjerner kilder, der kun vedrører en nulevende, også når navnet står i kildens ID', () => {
    const d = fresh();
    d.sources.push({ id: 'kilde-nulev', title: 'Kirkebog, fødte', kind: 'kirkebog' });
    d.events.find((e) => e.personIds[0] === 'nulev-eksempel')!.citations = [{ sourceId: 'kilde-nulev' }];
    expect(prepared(d).data.sources).toHaveLength(d.sources.length - 1);
  });

  it('forveksler ikke en afdød med en nulevende, hvis navn indgår i den afdødes', () => {
    const d = fresh();
    d.people.find((p) => p.id === 'nulev-eksempel')!.name = d.people.find((p) => p.id === 'nulev-eksempel')!.fullName = 'Folmer Eksempel';
    const f = d.people.find((p) => p.id === 'folmer-eksempel')!;
    f.name = f.fullName = 'Niels Folmer Eksempel';
    d.sources[0].note = 'Niels Folmer Eksempel står i bogen.';
    const { data, errors } = prepared(d);
    expect(errors).toEqual([]);
    expect(data.sources[0].note).toBe('Niels Folmer Eksempel står i bogen.');
  });

  it('afviser titler, der nævner en nulevende, og tekster med e-mail eller telefonnummer', () => {
    const d = fresh();
    d.events[0].title = 'Født, senere far til Nulev';
    d.people[1].summary = 'Skriv til test@example.com.';
    d.people[2].summary = 'Tlf. 12 34 56 78';
    expect(prepared(d).errors).toHaveLength(3);
  });

  it('finder manglende kilder, ukendte henvisninger, ugyldige datoer og ringe i slægten', () => {
    const d = fresh();
    d.events[0].citations = [];
    d.events[1].personIds = ['findes-ikke'];
    d.events[2].date = { precision: 'exact', year: 1900, month: 2, day: 30 };
    d.parentChild.push({ ...d.parentChild[2], id: 'ring', parentId: 'egon-eksempel', childId: 'didrik-eksempel', unionId: undefined });
    const text = prepared(d).errors.join('\n');
    expect(text).toMatch(/mangler kildehenvisning/);
    expect(text).toMatch(/"findes-ikke" findes ikke/);
    expect(text).toMatch(/gyldig måned og dag/);
    expect(text).toMatch(/sin egen ane/);
  });
});
