// Reversible encryption for values Areli must see again (download PIN, gallery password —
// database/handoff.md D3). AES-256-GCM; the key comes from GALLERY_ENC_KEY in .env (any long
// random string). Never change it afterwards: what was encrypted with the old key can't be read.
//
// Production refuses to start without it. Only development falls back to a key derived from
// JWT_SECRET, so the app works out of the box; in production that would tie the PINs to the JWT,
// and rotating the JWT would silently make every PIN and gallery password unreadable.
import crypto from 'node:crypto';
import { JWT_SECRET, NODE_ENV } from '../config/main.js';

/**
 * The first of `names` set in the environment. Missing in production → throws at boot (the
 * container never becomes healthy and rollout.sh stops). Missing in development → a key derived
 * from JWT_SECRET.
 */
export function encryptionKey(...names) {
  for (const name of names) if (process.env[name]) return process.env[name];
  if (NODE_ENV === 'production') {
    throw new Error(`${names[0]} is not set — required in production (see Backend/.env.example).`);
  }
  return `dev:${JWT_SECRET}`;
}

/** An encrypt/decrypt pair keyed by `secret` (any long string; it is hashed to 32 bytes). */
export function createCipher(secret) {
  const key = crypto.createHash('sha256').update(secret).digest();
  return {
    /** text → "iv.tag.ciphertext" (base64url). */
    encrypt(text) {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const data = Buffer.concat([cipher.update(String(text), 'utf8'), cipher.final()]);
      return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
    },
    /** The inverse of encrypt(); null when the value is empty or can't be decrypted. */
    decrypt(value) {
      if (!value) return null;
      try {
        const [iv, tag, data] = value.split('.').map((p) => Buffer.from(p, 'base64url'));
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
      } catch {
        return null;
      }
    },
  };
}

const gallery = createCipher(encryptionKey('GALLERY_ENC_KEY'));
export const encrypt = gallery.encrypt;
export const decrypt = gallery.decrypt;

/** A random 4-digit PIN ("0042" is possible). */
export const randomPin = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');
