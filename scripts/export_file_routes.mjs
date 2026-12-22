// After `next build`, move each page in FILE_ROUTES from the folder the
// export writes (out/capitol/privacy/index.html) to its exact file
// (out/capitol/privacy.html), so the listed URL serves 200 with no redirect.
// Fails the build if a page is missing, so a renamed page can't ship a 404.

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { FILE_ROUTES } from '../lib/fileRoutes.mjs';

const OUT = path.join(process.cwd(), 'out');

for (const [route, file] of Object.entries(FILE_ROUTES)) {
  const exportedDir = path.join(OUT, route);
  const from = path.join(exportedDir, 'index.html');
  const to = path.join(OUT, file);
  if (!fs.existsSync(from)) {
    console.error(`export_file_routes: ${route} was not exported (${from} missing)`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(from, to);
  if (fs.readdirSync(exportedDir).length === 0) fs.rmdirSync(exportedDir);
  console.log(`export_file_routes: ${route}/ -> ${file}`);
}
