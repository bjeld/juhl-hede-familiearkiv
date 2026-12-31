import { family } from './family';

export const sources = family.sources;
export const sourceById = new Map(sources.map((s) => [s.id, s]));
