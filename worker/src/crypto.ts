const ITERS = 100000 // plafond de PBKDF2 sur Workers

const enc = new TextEncoder()
const toHex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const fromHex = (h: string): Uint8Array<ArrayBuffer> => new Uint8Array((h.match(/../g) ?? []).map((x) => parseInt(x, 16)))

async function derive(pw: string, salt: Uint8Array<ArrayBuffer>, iters: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iters }, key, 256)
  return toHex(bits)
}

export type PasswordRecord = { hash: string; salt: string; iters: number }

export async function hashPassword(pw: string): Promise<PasswordRecord> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { hash: await derive(pw, salt, ITERS), salt: toHex(salt), iters: ITERS }
}

export async function verifyPassword(pw: string, rec: PasswordRecord): Promise<boolean> {
  return timingSafeEqual(await derive(pw, fromHex(rec.salt), rec.iters), rec.hash)
}

export const newToken = (): string => toHex(crypto.getRandomValues(new Uint8Array(32)))

export async function sha256Hex(s: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

const TEMP_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function tempPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return [...bytes].map((b) => TEMP_ALPHABET[b % TEMP_ALPHABET.length]).join('')
}
