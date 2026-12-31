import type { FamilyData } from './types';
import raw from './family.json';

/** Alle familiens data. Ret dem i family.json via `npm run import` – ikke her. */
export const family = raw as unknown as FamilyData;
export const meta = family.meta;
