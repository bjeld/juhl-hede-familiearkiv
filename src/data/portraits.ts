import { family } from './family';

/** Kun identificerede historiske fotografier. Ingen genererede eller erstattende portrætter. */
export const portraits = family.portraits;
export const portraitById = new Map(portraits.map((p) => [p.id, p]));
