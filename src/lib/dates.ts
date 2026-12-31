import type { HistDate, LifeEvent } from '../data/types';

const MONTHS = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];

function dayMonthYear(d: HistDate): string {
  if (d.year == null) return 'ukendt';
  if (d.month && d.day) return `${d.day}. ${MONTHS[d.month - 1]} ${d.year}`;
  if (d.month) return `${MONTHS[d.month - 1]} ${d.year}`;
  return String(d.year);
}

/** Fuld visning af en historisk dato med præcision. */
export function formatDate(d: HistDate | undefined): string {
  if (!d) return 'ukendt';
  switch (d.precision) {
    case 'exact':
      return dayMonthYear(d);
    case 'year':
      return d.year != null ? String(d.year) : 'ukendt';
    case 'about':
      if (d.year == null) return 'ukendt';
      return d.decade ? `ca. ${d.year}’erne` : `ca. ${d.year}`;
    case 'before':
      return `før ${dayMonthYear(d)}`;
    case 'between':
      return d.year != null && d.toYear != null ? `${d.year}–${d.toYear}` : 'ukendt';
    case 'unknown':
    default:
      return 'ukendt';
  }
}

/** Kort årstalsvisning til kort i træet. */
export function formatYear(d: HistDate | undefined): string | null {
  if (!d || d.precision === 'unknown' || d.year == null) return null;
  switch (d.precision) {
    case 'about':
      return d.decade ? `ca. ${d.year}’erne` : `ca. ${d.year}`;
    case 'before':
      return `før ${d.year}`;
    case 'between':
      return `${d.year}–${d.toYear}`;
    default:
      return String(d.year);
  }
}

export function precisionLabel(d: HistDate | undefined): string {
  switch (d?.precision) {
    case 'exact': return 'Præcis dato';
    case 'year': return 'Kun år';
    case 'about': return 'Cirka';
    case 'before': return 'Før en dato';
    case 'between': return 'Mellem to årstal';
    default: return 'Ukendt';
  }
}

/** Sorteringsnøgle; ukendte datoer sidst. */
export function sortKey(d: HistDate): number {
  if (d.year == null || d.precision === 'unknown') return Number.POSITIVE_INFINITY;
  return d.year * 10000 + (d.month ?? 0) * 100 + (d.day ?? 0) - (d.precision === 'before' ? 0.5 : 0);
}

const DAY_ORDER: Partial<Record<LifeEvent['type'], number>> = { fødsel: 0, dåb: 1, død: 3, begravelse: 4 };

/** Kronologisk; på samme dato kommer fødsel før dåb og død før begravelse. */
export function byDate(a: LifeEvent, b: LifeEvent): number {
  return sortKey(a.date) - sortKey(b.date) || (DAY_ORDER[a.type] ?? 2) - (DAY_ORDER[b.type] ?? 2);
}
