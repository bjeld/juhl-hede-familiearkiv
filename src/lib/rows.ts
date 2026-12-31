import type { ParentChild, Union } from '../data/types';

/**
 * Beregner rækkerne i overblikket: ældste generation øverst, ægtefæller ved siden af
 * hinanden og søskende samlet. Hver person får en vandret nøgle:
 *
 * - Aner fordeles ved halvering, så faderens slægt står til venstre og moderens til højre.
 * - Søskende til en ane lægger sig på ydersiden af anen.
 * - Børn uden for den lige linje lægger sig under deres forældre.
 * - Til sidst stilles forældrepar i samme rækkefølge som deres børn, så linjerne ikke krydser.
 */
export interface Rows {
  rows: string[][];
  /** Rækken med udgangspersonen. */
  rootRow: number;
}

export function computeRows(rootId: string, unions: Union[], links: ParentChild[], birthKey: (id: string) => number, loose: string[] = []): Rows {
  const byBirth = (a: string, b: string) => birthKey(a) - birthKey(b) || a.localeCompare(b);
  const partners = new Map<string, string[]>();
  const parents = new Map<string, ParentChild[]>();
  const children = new Map<string, string[]>();
  const add = <T,>(m: Map<string, T[]>, k: string, v: T) => {
    const list = m.get(k) ?? [];
    if (!list.includes(v)) m.set(k, [...list, v]);
  };
  for (const u of unions) (add(partners, u.partners[0], u.partners[1]), add(partners, u.partners[1], u.partners[0]));
  for (const l of links) (add(parents, l.childId, l), add(children, l.parentId, l.childId));

  // Generation i forhold til udgangspersonen (positiv = ældre)
  const gen = new Map<string, number>([[rootId, 0]]);
  for (const id of gen.keys()) {
    const g = gen.get(id)!;
    const visit = (x: string, d: number) => void (gen.has(x) || gen.set(x, d));
    (partners.get(id) ?? []).forEach((x) => visit(x, g));
    (parents.get(id) ?? []).forEach((l) => visit(l.parentId, g + 1));
    (children.get(id) ?? []).forEach((x) => visit(x, g - 1));
  }

  const pos = new Map<string, number>();
  /** Hvilken side søskende lægger sig på, og hvor tæt. */
  const side = new Map<string, number>();
  const eps = new Map<string, number>();
  const place = (id: string, x: number, s: number, e: number) => {
    if (pos.has(id)) return false;
    pos.set(id, x);
    side.set(id, s);
    eps.set(id, e);
    return true;
  };

  const placeAncestors = (id: string, x: number, width: number, s: number) => {
    if (!place(id, x, s, width / 64)) return;
    for (const l of parents.get(id) ?? []) {
      const dir = l.role === 'far' ? -1 : 1;
      placeAncestors(l.parentId, x + (dir * width) / 4, width / 2, dir);
    }
  };
  const SPAN = 1024;
  placeAncestors(rootId, 0, SPAN, -1);
  (partners.get(rootId) ?? []).forEach((id, i) => placeAncestors(id, SPAN * (i + 1), SPAN, 1));

  const direct = new Set(pos.keys());

  // Resten placeres ud fra dem, de er i familie med
  const queue = [...pos.keys()];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    const x = pos.get(id)!;
    const e = eps.get(id)!;
    const put = (other: string, at: number, s: number, near: number) => void (place(other, at, s, near) && queue.push(other));

    // Søskende på ydersiden af den, der allerede er placeret
    const sibs = [...new Set((parents.get(id) ?? []).flatMap((l) => children.get(l.parentId) ?? []))].filter((s) => s !== id).sort(byBirth);
    const s = side.get(id)!;
    const ordered = s < 0 ? sibs.reverse() : sibs;
    ordered.forEach((sib, k) => put(sib, x + (s * e * (k + 1)) / (ordered.length + 1), s, e / 64));
    // Ægtefællen står yderst, så dennes forældre ikke krydser søskendeflokkens linjer
    (partners.get(id) ?? []).forEach((p, k) => put(p, x + (s * e * (k + 1)) / 256, s, e / 64));
    const kids = [...(children.get(id) ?? [])].sort(byBirth);
    kids.forEach((c, k) => put(c, x + (e / 8) * ((k + 1) / (kids.length + 1) - 0.5), 1, e / 64));
    (parents.get(id) ?? []).forEach((l) => put(l.parentId, x + (e / 8) * (l.role === 'far' ? -1 : 1), l.role === 'far' ? -1 : 1, e / 64));
  }

  const gens = [...gen.values()];
  const top = Math.max(...gens);
  const blockRows: string[][][] = [];
  for (let g = top; g >= Math.min(...gens); g--) {
    const members = [...gen].filter(([, x]) => x === g).map(([id]) => id).sort((a, b) => pos.get(a)! - pos.get(b)!);
    blockRows.push(arrange(members, partners, pos, direct));
  }
  // Nedefra og op, så hver række retter sig efter den færdige række under den
  for (let r = blockRows.length - 2; r >= 0; r--) blockRows[r] = followChildren(blockRows[r], blockRows[r + 1].flat(), children);
  const rows = blockRows.map((blocks) => blocks.flat());
  // Personer uden slægtslinje (mulig samme person) står yderst til venstre i udgangspersonens række
  rows[top].unshift(...loose.filter((id) => !gen.has(id)));
  return { rows, rootRow: top };
}

/** Samler ægtefæller i sammenhængende blokke. En person med to ægtefæller står imellem dem. */
function arrange(members: string[], partners: Map<string, string[]>, pos: Map<string, number>, direct: Set<string>): string[][] {
  const inRow = new Set(members);
  const mates = (id: string) => (partners.get(id) ?? []).filter((p) => inRow.has(p));
  const seen = new Set<string>();
  const blocks: { ids: string[]; x: number }[] = [];
  for (const id of members) {
    if (seen.has(id)) continue;
    const group = [id];
    for (const g of group) for (const m of mates(g)) if (!group.includes(m)) group.push(m);
    group.sort((a, b) => pos.get(a)! - pos.get(b)!);
    const start = group.find((g) => mates(g).length === 1) ?? group[0];
    const ids: string[] = [];
    const walk = (x: string) => {
      ids.push(x);
      seen.add(x);
      for (const m of mates(x)) if (!seen.has(m)) walk(m);
    };
    walk(start);
    if (pos.get(ids[0])! > pos.get(ids[ids.length - 1])!) ids.reverse();
    // Anerne bestemmer pladsen, så en tidligere ægtefælle ikke trækker blokken væk fra børnene
    const line = ids.some((m) => direct.has(m)) ? ids.filter((m) => direct.has(m)) : ids;
    blocks.push({ ids, x: line.reduce((sum, m) => sum + pos.get(m)!, 0) / line.length });
  }
  return blocks.sort((a, b) => a.x - b.x).map((b) => b.ids);
}

/** Bytter om på blokke med børn i rækken under, så de står i børnenes rækkefølge. Blokke uden børn bliver, hvor de er. */
function followChildren(blocks: string[][], below: string[], children: Map<string, string[]>): string[][] {
  const at = new Map(below.map((id, i) => [id, i]));
  const center = (ids: string[]) => {
    const xs = [...new Set(ids.flatMap((id) => children.get(id) ?? []))].flatMap((c) => at.get(c) ?? []);
    return xs.length ? xs.reduce((sum, x) => sum + x, 0) / xs.length : null;
  };
  const withKids = blocks.flatMap((ids) => {
    const x = center(ids);
    return x == null ? [] : [{ ids, x }];
  });
  const moved = new Set(withKids.map((b) => b.ids));
  withKids.sort((a, b) => a.x - b.x);
  let next = 0;
  return blocks.map((ids) => (moved.has(ids) ? withKids[next++].ids : ids));
}

const OLDER = ['Forældre', 'Bedsteforældre', 'Oldeforældre', 'Tipoldeforældre'];
const YOUNGER = ['Børn', 'Børnebørn', 'Oldebørn', 'Tipoldebørn'];

/** "Forældre", "2 × tipoldeforældre" osv. ud fra afstanden til udgangspersonen. */
export function generationLabel(distance: number, rootLabel: string): string {
  if (distance === 0) return rootLabel;
  const list = distance > 0 ? OLDER : YOUNGER;
  const n = Math.abs(distance);
  return n <= 4 ? list[n - 1] : `${n - 3} × ${list[3].toLowerCase()}`;
}
