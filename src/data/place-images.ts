import { family } from './family';
import type { PlaceImage } from './types';

/** Nyere fotos af steder i familiens historie. De viser aldrig familiens medlemmer. */
export const placeImages = family.placeImages;
const byEvent = new Map<string, PlaceImage>();
for (const i of placeImages) for (const id of i.eventIds) if (!byEvent.has(id)) byEvent.set(id, i);
export const placeImageFor = (eventId: string) => byEvent.get(eventId);
