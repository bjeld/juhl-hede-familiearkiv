import { useMemo, useState } from 'react';
import { events } from '../../data/events';
import { meta } from '../../data/family';
import { placeImageFor } from '../../data/place-images';
import type { LifeEvent } from '../../data/types';
import { formatDate, precisionLabel, byDate } from '../../lib/dates';
import { getPerson } from '../../lib/graph';
import { CitationList } from '../common/Citations';
import { PlacePhoto } from '../common/PlacePhoto';
import { StatusBadge } from '../common/StatusBadge';

const TYPE_LABEL: Record<LifeEvent['type'], string> = {
  fødsel: 'Fødsel', dåb: 'Dåb', konfirmation: 'Konfirmation', navneændring: 'Navn', vielse: 'Vielse', død: 'Død', begravelse: 'Begravelse',
  uddannelse: 'Uddannelse', erhverv: 'Erhverv', bopæl: 'Bopæl', flytning: 'Flytning', registrering: 'Registrering',
  fotografi: 'Fotografi', omtale: 'Omtale',
};

interface ListProps {
  items: LifeEvent[];
  showPersons?: boolean;
  currentPersonId?: string;
  onSelectPerson?: (id: string) => void;
}

export function TimelineList({ items, showPersons, currentPersonId, onSelectPerson }: ListProps) {
  if (!items.length) return <p className="muted">Ingen dokumenterede begivenheder registreret.</p>;
  // Familiens hovedbegivenheder viser altid stedet. Ellers vises det kun første gang på listen.
  const photos = items.map((e) => placeImageFor(e.id));
  return (
    <ol className="timeline">
      {items.map((e, n) => {
        const photo = e.familyTimeline || photos.indexOf(photos[n]) === n ? photos[n] : undefined;
        const others = e.personIds.filter((id) => id !== currentPersonId);
        return (
          <li key={e.id} className={`tl-item tl-status--${e.status}`}>
            <span className="tl-dot" aria-hidden="true" />
            <div className="tl-date">
              <time title={precisionLabel(e.date)}>{formatDate(e.date)}</time>
              {e.date.precision !== 'exact' && <span className="tl-precision">{precisionLabel(e.date)}</span>}
            </div>
            <div className="tl-body">
              <div className="tl-head">
                <span className="tl-type">{TYPE_LABEL[e.type]}</span>
                <span className="tl-title">{e.title}</span>
              </div>
              {e.place && <div className="tl-place">{e.place}</div>}
              {e.description && <p className="tl-desc">{e.description}</p>}
              {photo && <PlacePhoto image={photo} />}
              {(showPersons || others.length > 0) && onSelectPerson && (
                <div className="tl-persons">
                  {(showPersons ? e.personIds : others).map((id) => (
                    <button key={id} type="button" className="chip" onClick={() => onSelectPerson(id)}>{getPerson(id).name}</button>
                  ))}
                </div>
              )}
              <div className="tl-meta">
                <StatusBadge status={e.status} />
                <CitationList citations={e.citations} />
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Familiens samlede tidslinje. */
export function FamilyTimeline({ onSelectPerson }: { onSelectPerson: (id: string) => void }) {
  const [all, setAll] = useState(() => !events.some((e) => e.familyTimeline));
  const items = useMemo(
    () => events.filter((e) => all || e.familyTimeline).sort(byDate),
    [all],
  );
  return (
    <div className="page">
      <header className="page-head">
        <h1>Tidslinje for familien {meta.familyName}</h1>
        <p className="lede">
          Dokumenterede begivenheder i familiens historie. En registrering i en adresse- eller telefonbog
          angiver årgangen – ikke en eksakt indflytningsdato.
        </p>
        <label className="switch">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
          <span>Vis alle registrerede begivenheder ({events.length})</span>
        </label>
      </header>
      <TimelineList items={items} showPersons onSelectPerson={onSelectPerson} />
    </div>
  );
}
