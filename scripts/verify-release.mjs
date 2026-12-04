import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const errors = [];

const file = (...parts) => resolve(root, ...parts);
const assert = (condition, message) => {
  if (!condition) {
    errors.push(message);
  }
};

const listFiles = (directory) => {
  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(directory, entry.name);
    return entry.isDirectory() ? listFiles(entryPath) : [entryPath];
  });
};

const source = readFileSync(file('src', 'DesktopSite.tsx'), 'utf8');
const styles = readFileSync(file('src', 'desktopVersion.css'), 'utf8');
const builtIndexPath = file('dist', 'index.html');
const vercelConfigPath = file('vercel.json');
const patientApiContractPath = file('docs', 'PATIENT_API_CONTRACT.md');
const robotsPath = file('public', 'robots.txt');
assert(existsSync(builtIndexPath), 'Manca dist/index.html: esegui prima la build.');
assert(existsSync(vercelConfigPath), 'Manca vercel.json per il deploy frontend previsto.');
assert(existsSync(patientApiContractPath), 'Manca il contratto di integrazione dell’area pazienti.');
assert(existsSync(robotsPath), 'Manca public/robots.txt per escludere le rotte API dai crawler.');

if (existsSync(robotsPath)) {
  const robots = readFileSync(robotsPath, 'utf8');
  assert(robots.includes('Disallow: /api/'), 'robots.txt non esclude le rotte API.');
}

if (existsSync(vercelConfigPath)) {
  const vercelConfig = JSON.parse(readFileSync(vercelConfigPath, 'utf8'));
  const configuredHeaders = vercelConfig.headers?.flatMap((rule) => rule.headers ?? []) ?? [];
  for (const expectedHeader of [
    'Content-Security-Policy',
    'Permissions-Policy',
    'Referrer-Policy',
    'X-Content-Type-Options',
    'X-Frame-Options',
  ]) {
    assert(
      configuredHeaders.some((header) => header.key === expectedHeader),
      `Header di sicurezza assente in vercel.json: ${expectedHeader}`,
    );
  }
}

if (existsSync(builtIndexPath)) {
  const builtIndex = readFileSync(builtIndexPath, 'utf8');
  assert(
    builtIndex.includes('<title>Studio Dentistico Menini | Dentista a Belluno</title>'),
    'Il titolo SEO atteso non e presente nella build.',
  );
  assert(builtIndex.includes('application/ld+json'), 'I dati strutturati JSON-LD non sono presenti nella build.');
  assert(!builtIndex.includes('fonts.googleapis.com'), 'Google Fonts e ancora caricato dalla pagina.');
  assert(
    builtIndex.includes('rel="preload" as="image" href="/images/generated/hero/hero-main.webp"'),
    'Manca il preload dell’immagine hero.',
  );
  assert(
    builtIndex.includes('rel="preload" as="font" href="/fonts/manrope-600.ttf"'),
    'Manca il preload del font critico.',
  );
}

for (const weight of [400, 500, 600, 700, 800]) {
  assert(existsSync(file('public', 'fonts', `manrope-${weight}.ttf`)), `Manca il font locale Manrope ${weight}.`);
}

const privateLayout = readFileSync(file('src', 'PrivateAreaLayout.tsx'), 'utf8');
const staticAssetReferences = [...(source + privateLayout).matchAll(/['"](\/images\/[^'"\s)]+)['"]/g)].map(
  ([, assetPath]) => assetPath,
);

for (const assetPath of staticAssetReferences) {
  assert(existsSync(file('public', assetPath.slice(1))), `Asset referenziato ma assente: ${assetPath}`);
}

for (let index = 1; index <= 20; index += 1) {
  const caseId = String(index).padStart(2, '0');
  for (const variant of ['before', 'after']) {
    const assetPath = `images/generated/before-after/case-${caseId}-${variant}.webp`;
    assert(existsSync(file('public', assetPath)), `Manca il confronto prima/dopo: ${assetPath}`);
  }
}

for (const disallowedText of ['+39 000 0000000', 'info@studiodentisticomenini.it', 'Placeholder pronto']) {
  assert(!source.includes(disallowedText), `Testo segnaposto ancora presente: ${disallowedText}`);
}

assert(!source.includes('/images/servizi/sbiancamento.png'), 'La card sbiancamento deve usare la variante WebP ottimizzata.');

assert(
  source.includes('className="clinic-map-embed"') && source.includes('GOOGLE_MAPS_EMBED_URL'),
  'La mappa della clinica deve essere incorporata.',
);
assert(
  (source.match(/<iframe/g) ?? []).length === 1,
  'Nel sito pubblico è consentito un solo iframe (mappa clinica).',
);
assert(!source.includes('href="#"'), 'È presente un collegamento vuoto nel sito pubblico.');
assert(styles.includes('.desktop-root button:focus-visible'), 'Manca un indicatore di focus coerente per la navigazione da tastiera.');
assert(source.includes('aria-label="Navigazione area pazienti"'), 'Manca un nome accessibile per la navigazione dell’area pazienti.');

const hashLinks = [...source.matchAll(/href="#([^"]+)"/g)].map(([, target]) => target);
for (const target of hashLinks) {
  assert(source.includes(`id="${target}"`), `Il collegamento interno #${target} non punta a un elemento esistente.`);
}

for (const directory of [file('public'), file('dist')]) {
  for (const candidate of listFiles(directory)) {
    assert(!candidate.endsWith('.DS_Store'), `Metadata macOS incluso nel bundle: ${candidate}`);
    assert(!candidate.includes(`${join('before-after', 'raw-case-')}`), `Asset raw pubblicato: ${candidate}`);
  }
}

if (errors.length > 0) {
  console.error(`Verifica release non superata (${errors.length} errori):`);
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Verifica release superata: ${staticAssetReferences.length} asset statici e 20 coppie prima/dopo controllati.`);
