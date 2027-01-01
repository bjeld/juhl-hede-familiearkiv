/**
 * npm run import -- incoming/family.json [--check]
 *
 * Kontrollerer en ny datafil, fjerner nulevende og skriver src/data/family.json.
 * Billeder hentes fra mappen images/ ved siden af filen. Stedfotos kan også stå i manifest.json samme sted. --check skriver intet.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { addPortraits, confirmDeceased, normalize, omitLiving, validate } from '../src/data/prepare.ts';

const args = process.argv.slice(2);
const check = args.includes('--check');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Brug: npm run import -- incoming/family.json [--check]');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const say = (title: string, list: string[]) => {
  if (list.length) console.log(`\n${title} (${list.length}):\n${list.map((x) => `  - ${x}`).join('\n')}`);
};

try {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const manifest = join(dirname(resolve(file)), 'manifest.json');
  if (!raw.placeImages && existsSync(manifest)) raw.placeImages = JSON.parse(readFileSync(manifest, 'utf8')).placeImages;
  const incoming = normalize(raw);
  addPortraits(incoming, JSON.parse(readFileSync(join(root, 'scripts/portraits.json'), 'utf8')));
  const confirmed = confirmDeceased(incoming, JSON.parse(readFileSync(join(root, 'scripts/confirmed-deceased.json'), 'utf8')));
  const { data, removed, anonymised, ignored, redacted, names } = omitLiving(incoming, new Date().getFullYear());
  const { errors, warnings } = validate(data, names);
  const images = [...data.portraits, ...data.placeImages].map((p) => ({ from: join(dirname(resolve(file)), p.file ?? ''), to: join(root, 'public', p.file ?? '') }));
  for (const i of images) if (!existsSync(i.from) && !existsSync(i.to)) errors.push(`billedet findes ikke: ${i.from}`);

  say('Bekræftet døde af familien (scripts/confirmed-deceased.json)', confirmed);
  say('Udeladt som nulevende eller muligvis nulevende', removed);
  say('Vises kun som "Nulevende" eller "Muligvis nulevende"', anonymised);
  say('Felter, arkivet ikke bruger, og som ikke er taget med', ignored);
  say('Udeladt, fordi en nulevende nævnes', redacted);
  say('Advarsler', warnings);
  say('Fejl', errors);
  if (errors.length) {
    console.error('\nIntet er gemt. Ret fejlene, og prøv igen.');
    process.exit(1);
  }
  console.log(`\n${data.people.length} personer, ${data.events.length} begivenheder, ${data.sources.length} kilder, ${data.portraits.length} portrætter, ${data.placeImages.length} stedfotos.`);
  if (check) console.log('Kun kontrol – intet er gemt.');
  else {
    mkdirSync(join(root, 'public/images'), { recursive: true });
    for (const i of images) if (existsSync(i.from) && i.from !== i.to) copyFileSync(i.from, i.to);
    writeFileSync(join(root, 'src/data/family.json'), `${JSON.stringify(data, null, 2)}\n`);
    console.log('Gemt i src/data/family.json.');
  }
} catch (e) {
  console.error(`Filen kunne ikke læses: ${(e as Error).message}`);
  process.exit(1);
}
