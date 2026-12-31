import { describe, expect, it } from 'vitest';
import { parentChild, unions } from '../data/relationships';
import { birthKey, DEFAULT_FILTERS, getPerson, ROOT_ID, START_ID, visibleSet } from './graph';
import { computeLayout } from './layout';
import { computeRows, generationLabel } from './rows';

const union = (a: string, b: string) => ({ id: `${a}-${b}`, partners: [a, b] as [string, string], kind: 'ægteskab' as const, status: 'kirkebog' as const, citations: [] });
const pc = (parentId: string, childId: string, role: 'far' | 'mor') => ({ id: `${parentId}-${childId}`, parentId, childId, role, status: 'kirkebog' as const, citations: [] });
const age: Record<string, number> = { storebror: 1, lillebror: 3 };

describe('rækker i overblikket', () => {
  it('stiller faderens slægt til venstre, moderens til højre og søskende yderst', () => {
    const { rows, rootRow } = computeRows(
      'barn',
      [union('far', 'mor'), union('farfar', 'farmor'), union('morfar', 'mormor')],
      [
        pc('far', 'barn', 'far'), pc('mor', 'barn', 'mor'), pc('farfar', 'far', 'far'), pc('farmor', 'far', 'mor'), pc('morfar', 'mor', 'far'), pc('mormor', 'mor', 'mor'),
        pc('farfar', 'storebror', 'far'), pc('farmor', 'storebror', 'mor'), pc('morfar', 'moster', 'far'), pc('mormor', 'moster', 'mor'),
      ],
      (id) => age[id] ?? 2,
    );
    expect(rows).toEqual([['farfar', 'farmor', 'morfar', 'mormor'], ['storebror', 'far', 'mor', 'moster'], ['barn']]);
    expect(rootRow).toBe(2);
  });

  it('sætter en onkels hustru yderst, så hendes forældre ikke krydser hans', () => {
    const { rows } = computeRows(
      'barn',
      [union('far', 'mor'), union('farfar', 'farmor'), union('onkel', 'tante'), union('tantefar', 'tantemor')],
      [
        pc('far', 'barn', 'far'), pc('mor', 'barn', 'mor'), pc('farfar', 'far', 'far'), pc('farmor', 'far', 'mor'), pc('farfar', 'onkel', 'far'), pc('farmor', 'onkel', 'mor'),
        pc('tantefar', 'tante', 'far'), pc('tantemor', 'tante', 'mor'),
      ],
      () => 0,
    );
    expect(rows.slice(0, 2)).toEqual([['tantefar', 'tantemor', 'farfar', 'farmor'], ['tante', 'onkel', 'far', 'mor']]);
  });

  it('flytter ikke bedsteforældrene, når farfar også har været gift før', () => {
    const { rows } = computeRows(
      'barn',
      [union('far', 'mor'), union('farfar', 'farmor'), union('farfar', 'første kone'), union('onkel', 'tante'), union('tantefar', 'tantemor')],
      [
        pc('far', 'barn', 'far'), pc('mor', 'barn', 'mor'), pc('farfar', 'far', 'far'), pc('farmor', 'far', 'mor'), pc('farfar', 'onkel', 'far'), pc('farmor', 'onkel', 'mor'),
        pc('tantefar', 'tante', 'far'), pc('tantemor', 'tante', 'mor'),
      ],
      () => 0,
    );
    expect(rows[0]).toEqual(['tantefar', 'tantemor', 'første kone', 'farfar', 'farmor']);
  });

  it('stiller svigerforældre over deres børn, når flere sidegrene har kendte forældre', () => {
    const { rows } = computeRows(
      'barn',
      [union('far', 'mor'), union('farfar', 'farmor'), union('farfar', 'kone1'), union('onkel', 'tante'), union('tantefar', 'tantemor'), union('A1', 'A2'), union('B1', 'B2'), union('C1', 'C2'), union('D1', 'D2')],
      [
        pc('far', 'barn', 'far'), pc('mor', 'barn', 'mor'), pc('farfar', 'far', 'far'), pc('farmor', 'far', 'mor'), pc('farfar', 'onkel', 'far'), pc('farmor', 'onkel', 'mor'),
        pc('tantefar', 'tante', 'far'), pc('tantemor', 'tante', 'mor'), pc('A1', 'tantefar', 'far'), pc('A2', 'tantefar', 'mor'), pc('B1', 'tantemor', 'far'), pc('B2', 'tantemor', 'mor'),
        pc('C1', 'kone1', 'far'), pc('C2', 'kone1', 'mor'), pc('D1', 'farfar', 'far'), pc('D2', 'farfar', 'mor'),
      ],
      () => 0,
    );
    expect(rows[1]).toEqual(['tantefar', 'tantemor', 'kone1', 'farfar', 'farmor']);
    expect(rows[0]).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D1', 'D2']);
  });

  it('sætter en person med to ægtefæller mellem dem', () => {
    const { rows } = computeRows('barn', [union('mand', 'kone1'), union('mand', 'kone2')], [pc('mand', 'barn', 'far'), pc('kone1', 'barn', 'mor')], () => 0);
    expect(rows[0]).toHaveLength(3);
    expect(rows[0][1]).toBe('mand');
  });

  it('navngiver slægtled ud fra udgangspersonen', () => {
    expect([2, 0, -1, 5].map((n) => generationLabel(n, 'Anna'))).toEqual(['Bedsteforældre', 'Anna', 'Børn', '2 × tipoldeforældre']);
  });
});

describe('layout med arkivets data', () => {
  it.each([true, false])('placerer alle synlige uden overlap (sidegrene: %s)', (showSideBranches) => {
    const visible = visibleSet({ ...DEFAULT_FILTERS, showSideBranches });
    const layout = computeLayout(visible);
    expect(new Set(layout.nodes.filter((n) => n.kind === 'person').map((n) => n.id))).toEqual(visible.persons);
    for (const a of layout.nodes) {
      expect(Number.isFinite(a.x) && Number.isFinite(a.y)).toBe(true);
      for (const b of layout.nodes) if (a.id < b.id && a.row === b.row) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(a.w);
    }
    expect(layout.byId.get(ROOT_ID)!.row).toBe(layout.rootRow);
  });

  it('åbner på en person med navn', () => {
    expect(getPerson(START_ID).anonymous).toBeFalsy();
  });

  it('har hver person i netop én række', () => {
    const ids = computeRows(ROOT_ID, unions, parentChild, birthKey).rows.flat();
    expect(new Set(ids).size).toBe(ids.length);
  });
});
