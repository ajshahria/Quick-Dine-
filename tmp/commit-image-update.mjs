import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const git = (...args) => {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout);
  return result.stdout.trim();
};
const normalize = value => value.replace(/\r\n/g, '\n');
const original = normalize(readFileSync('README.md', 'utf8'));
writeFileSync('tmp/readme-before-40-commits.md', original);
let content = normalize(git('show', 'HEAD:README.md')) + '\n';
const steps = [];
const change = (message, before, after) => {
  if (!content.includes(before)) throw new Error(`Missing anchor: ${message}`);
  content = content.replace(before, after);
  steps.push({ message, content });
};
const add = (message, text) => change(message, '## Technology stack', `${text}\n\n## Technology stack`);
const extend = (message, before, after) => change(message, before, before + after);
const storage = 'Restaurant images uploaded by owners are held temporarily in memory and streamed to Cloudinary.';
extend('docs: explain project-hosted restaurant images', storage, " Listings can also use images served from the client's `public/` directory.");
extend('docs: describe restaurant image references in MongoDB', "directory. Restaurant profiles", " Each restaurant's `image` field in MongoDB stores either a Cloudinary URL or a public image path.");
// Move the inserted storage explanation before the existing profile sentence.
content = content.replace("directory. Restaurant profiles Each restaurant's `image` field in MongoDB stores either a Cloudinary URL or a public image path.", "directory. Each restaurant's `image` field in MongoDB stores either a Cloudinary URL or a public image path. Restaurant profiles");
steps[steps.length - 1].content = content;
add('docs: introduce restaurant cover image guide', '## Restaurant cover images');
add('docs: identify generated interior cover images', 'Cupstory and Madgrill use generated indoor views as illustrative cover images.');
extend('docs: clarify illustrative image provenance', 'as illustrative cover images.', ' These are not verified photographs of the actual venues.');
add('docs: structure restaurant cover asset reference', '| Restaurant | Cover | Source asset |\n|---|---|---|');
extend('docs: link Cupstory cafe interior asset', '|---|---|---|\n\n## Technology stack', '');
// Add the first cover row to this section only.
content = content.replace('|---|---|---|\n\n## Technology stack', '|---|---|---|\n| Cupstory | Cozy café interior | [cupstory-interior.png](client/public/images/restaurants/cupstory-interior.png) |\n\n## Technology stack');
steps[steps.length - 1].content = content;
change('docs: link Madgrill restaurant interior asset', '| Cupstory | Cozy café interior | [cupstory-interior.png](client/public/images/restaurants/cupstory-interior.png) |', '| Cupstory | Cozy café interior | [cupstory-interior.png](client/public/images/restaurants/cupstory-interior.png) |\n| Madgrill | Warm grill restaurant interior | [madgrill-interior.png](client/public/images/restaurants/madgrill-interior.png) |');
add('docs: list public interior image paths', 'These images are served at `/images/restaurants/cupstory-interior.png` and `/images/restaurants/madgrill-interior.png`.');
extend('docs: explain image inclusion in client builds', '`/images/restaurants/madgrill-interior.png`.', ' They are included in the client build and do not require Cloudinary.');
extend('docs: record reason for project-hosted image storage', 'and do not require Cloudinary.', ' Cloudinary uploads returned HTTP 403 during this update, so the project-hosted assets were used.');
add('docs: show read-only restaurant image preview command', 'To inspect the two matching database records without changing them, run from the project root after installing server dependencies and configuring `server/.env`:\n\n```bash\ncd server\nnode scripts/update-restaurant-images.mjs\n```');
add('docs: document database requirement for image updates', 'Both preview and apply modes require `MONGODB_URI` in `server/.env`.');
add('docs: show local interior image apply command', 'To apply the project-hosted interior images, continue from `server/`:\n\n```bash\nnode scripts/update-restaurant-images.mjs --apply --local\n```');
add('docs: document exact restaurant matching requirements', "The script requires exactly one record matching each restaurant's name and slug (`Cupstory` / `cupstory`, `Madgrill` / `madgrill`).");
extend('docs: describe bounded image field updates', '(`Cupstory` / `cupstory`, `Madgrill` / `madgrill`).', ' It updates only their image fields.');
extend('docs: explain saved image verification', 'It updates only their image fields.', ' It verifies the saved paths after each update.');
extend('docs: document restaurant image audit records', 'It verifies the saved paths after each update.', ' Previous and new values are recorded under `docs/evidence/restaurant-images/`.');
extend('docs: clarify missing restaurant behavior', 'under `docs/evidence/restaurant-images/`.', ' The script does not create missing restaurants.');
extend('docs: distinguish image updates from database seeding', 'does not create missing restaurants.', ' It does not run the destructive seed script.');
add('docs: show Cloudinary image apply option', 'For Cloudinary hosting, configure `CLOUDINARY_URL` and run `node scripts/update-restaurant-images.mjs --apply` without `--local`.');
extend('docs: describe persisted Cloudinary image URLs', 'without `--local`.', ' This uploads the images and saves their Cloudinary URLs instead.');
add('docs: explain frontend publication of local image assets', 'After changing project-hosted images, rebuild and deploy the frontend so the hosted website can serve the files.');
extend('docs: clarify database and asset deployment dependency', 'can serve the files.', ' Updating the database alone does not publish new image assets.');
extend('docs: clarify credentials for local image storage', 'Both preview and apply modes require `MONGODB_URI` in `server/.env`.', ' The `--local` mode does not require `CLOUDINARY_URL`.');
extend('docs: document safe preview mode behavior', 'The `--local` mode does not require `CLOUDINARY_URL`.', ' Without `--apply`, the script does not upload images or write database changes.');
extend('docs: describe Cloudinary image delivery verification', 'saves their Cloudinary URLs instead.', ' It checks that each uploaded URL returns an image before saving it to the database.');
change('docs: include maintenance scripts in project structure', '│   ├── routes/                 # REST endpoint declarations\n', '│   ├── routes/                 # REST endpoint declarations\n│   ├── scripts/                # Image updates, audits, and development utilities\n');
change('docs: list client test command', '| `npm run preview` | Preview the production build locally |', '| `npm run preview` | Preview the production build locally |\n| `npm test` | Run the client test suite |');
change('docs: list client test coverage command', '| `npm test` | Run the client test suite |', '| `npm test` | Run the client test suite |\n| `npm run test:coverage` | Run client tests with coverage |');
change('docs: correct server development watcher command', '| `npm run server` | Start the API with Nodemon and TSX |', '| `npm run server` / `npm run dev` | Start the API with TSX watch mode |');
change('docs: correct compiled server start command', '| `npm start` | Start the API directly with TSX |', '| `npm start` | Run the compiled API from `dist/server.js` after building |');
change('docs: list server test command', '| `npm run build` | Compile TypeScript into `server/dist/` |', '| `npm run build` | Compile TypeScript into `server/dist/` |\n| `npm test` | Build the server and run the Jest suite |');
change('docs: list server coverage command', '| `npm test` | Build the server and run the Jest suite |', '| `npm test` | Build the server and run the Jest suite |\n| `npm run test:coverage` | Run server tests with coverage |');
change('docs: add image maintenance command to script reference', '| `npm run test:coverage` | Run server tests with coverage |', '| `npm run test:coverage` | Run server tests with coverage |\n| `node scripts/update-restaurant-images.mjs` | Preview Cupstory and Madgrill image updates; see [restaurant cover images](#restaurant-cover-images) for apply options |');
change('docs: clarify same-origin API environment configuration', '| `VITE_PUBLIC_API_URL` | Recommended | Full API base URL ending in `/api` |', '| `VITE_PUBLIC_API_URL` | Recommended | Use `/api` for the same-origin proxy, or a full API base URL ending in `/api` |');

if (steps.length !== 36) throw new Error(`Expected 36 documentation commits, found ${steps.length}`);
for (let i = 1; i < steps.length; i++) if (steps[i].content === steps[i - 1].content) throw new Error('Empty documentation commit');
writeFileSync('tmp/readme-final-40-commits.md', content);
if (!process.argv.includes('--apply')) {
  console.log(`Prepared ${steps.length + 4} nonempty commits. No Git changes made.`);
  process.exit(0);
}
if (git('branch', '--show-current') !== 'codex/lecturer-improvements') throw new Error('Unexpected starting branch');
if (git('diff', '--cached', '--name-only')) throw new Error('Index must be empty');
const start = git('rev-parse', 'HEAD');
git('switch', '-c', 'backend_development');
const commitFile = (path, message) => {
  git('add', '--', path);
  git('commit', '-m', message);
  console.log(git('log', '-1', '--format=%h %s'));
};
commitFile('client/public/images/restaurants/cupstory-interior.png', 'assets: add Cupstory indoor cafe cover image');
commitFile('client/public/images/restaurants/madgrill-interior.png', 'assets: add Madgrill indoor restaurant cover image');
commitFile('server/scripts/update-restaurant-images.mjs', 'feat: add scoped restaurant cover image update utility');
commitFile('docs/evidence/restaurant-images/2026-10-17T14-53-03-108Z.json', 'docs: record verified indoor image database updates');
for (const step of steps) {
  writeFileSync('README.md', step.content);
  commitFile('README.md', step.message);
}
const count = git('rev-list', '--count', `${start}..HEAD`);
if (count !== '40') throw new Error(`Unexpected commit count ${count}`);
console.log(`Verified ${count} new commits since ${start}.`);
