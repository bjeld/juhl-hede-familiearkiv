import { describe, expect, it } from 'vitest';
import { events } from '../data/events';
import { sources } from '../data/sources';
import { byDate, sortKey } from './dates';
import { ROOT_ID } from './graph';
import { buildStory, sceneDuration, storyLine } from './story';

describe('den filmiske fortælling', () => {
  const scenes = buildStory();
  const byId = new Map(events.map((e) => [e.id, e]));
  const used = scenes.filter((s) => s.kind === 'begivenhed').map((s) => byId.get(s.eventId!)!);

  it('starter med titel og slutter med forbehold om nulevende', () => {
    expect(scenes[0].kind).toBe('titel');
    expect(scenes.at(-1)!.kind).toBe('slut');
    expect(scenes.at(-1)!.lines.join(' ')).toMatch(/Nulevende/);
  });

  it('bygger kun på arkivets begivenheder i kronologisk rækkefølge', () => {
    expect(used.every((e) => e && e.status !== 'afvist' && e.status !== 'uafklaret')).toBe(true);
    const keys = used.map((e) => sortKey(e.date));
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it('viser fødslen før dåben, når de har samme dato', () => {
    const [birth] = events.filter((e) => e.type === 'fødsel');
    const baptism = { ...birth, id: 'dåb', type: 'dåb' as const };
    expect([baptism, birth].sort(byDate)).toEqual([birth, baptism]);
  });

  it('tæller kilder og begivenheder direkte fra data', () => {
    expect(scenes[0].lines.join(' ')).toContain(`${sources.length} kilder og ${events.length} registrerede begivenheder`);
  });

  it('udgår fra arkivets udgangsperson og har en overskuelig længde', () => {
    expect(storyLine().get(ROOT_ID)).toBe(0);
    expect(scenes.reduce((t, s) => t + sceneDuration(s), 0)).toBeLessThan(6 * 60 * 1000);
  });
});
