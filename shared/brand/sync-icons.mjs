// Copies the app icon set (shared/brand/icons/) into the public/ folder of every app, so the
// landing, the client portal (and /login) and the admin show the same tab and home-screen icon.
// Run after changing any file in shared/brand/icons/:  node shared/brand/sync-icons.mjs
// The copies are committed (each app's Docker build only sees its own public/ folder at build time).

import { copyFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const source = join(root, "shared/brand/icons");
// app-icon-1024.png is the store/source size: it stays in shared/ only.
const files = readdirSync(source).filter((f) => f !== "app-icon-1024.png");

for (const app of ["Frontend", "admin", "client"]) {
  for (const file of files) copyFileSync(join(source, file), join(root, app, "public", file));
  console.log(`${app}/public ← ${files.join(", ")}`);
}
