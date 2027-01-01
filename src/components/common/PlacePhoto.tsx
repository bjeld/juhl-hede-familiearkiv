import type { PlaceImage } from '../../data/types';
import { formatDate } from '../../lib/dates';

const photoDate = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number);
  return formatDate({ precision: 'exact', year, month, day });
};

/** Fotograf, kilde og licens, som licensen kræver det. */
export function PlaceCredit({ image, changes }: { image: PlaceImage; changes?: string }) {
  const changed = changes ?? (!image.changes || image.changes === 'Ingen' ? 'Uændret' : image.changes);
  return (
    <>
      Foto: {image.credit} · <a href={image.sourcePageUrl} target="_blank" rel="noopener noreferrer">Kilde ↗</a> ·{' '}
      <a href={image.licenseUrl} target="_blank" rel="license noopener noreferrer">{image.license} ↗</a> · {changed}
    </>
  );
}

export function PlacePhoto({ image }: { image: PlaceImage }) {
  return (
    <figure className="place-photo">
      <img src={image.file} alt={image.title} width={image.width} height={image.height} loading="lazy" />
      <figcaption>
        <span><strong>{image.title}</strong> · nyere foto af stedet</span>
        {image.note && <span>{image.note}</span>}
        {image.photoDate && <span>Fotodato ifølge kilden: {photoDate(image.photoDate)}</span>}
        <span><PlaceCredit image={image} /></span>
      </figcaption>
    </figure>
  );
}
