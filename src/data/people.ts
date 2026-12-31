import { family } from './family';

export const people = family.people;
export const personById = new Map(people.map((p) => [p.id, p]));
