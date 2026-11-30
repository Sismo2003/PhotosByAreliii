// Small JSON files the API keeps next to settings.json (push keys, mail watcher position).
import fs from 'node:fs/promises';
import path from 'node:path';

/** The parsed file, or null when it doesn't exist yet. */
export async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

/** Write .tmp (owner only) + rename, so a crash never leaves half a file. */
export async function writeJsonAtomic(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(`${file}.tmp`, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  await fs.rename(`${file}.tmp`, file);
}
