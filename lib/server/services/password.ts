import 'server-only'

import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
function scrypt(password: string, salt: string, params: { N: number; r: number; p: number }) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, params, (error, derivedKey) => {
      if (error) reject(error)
      else resolve(derivedKey)
    })
  })
}
const KEY_LENGTH = 64
const PARAMS = { N: 16384, r: 8, p: 1 } as const
const FORMAT = 'scrypt'
const VERSION = 'v1'

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('base64url')
  const derived = await scrypt(password, salt, PARAMS)
  return [FORMAT, VERSION, PARAMS.N, PARAMS.r, PARAMS.p, salt, derived.toString('base64url')].join(':')
}

export async function verifyPassword(password: string, storedHash: string) {
  const [format, version, nValue, rValue, pValue, salt, expected] = storedHash.split(':')
  if (format !== FORMAT || version !== VERSION || !nValue || !rValue || !pValue || !salt || !expected) return false
  const N = Number.parseInt(nValue, 10)
  const r = Number.parseInt(rValue, 10)
  const p = Number.parseInt(pValue, 10)
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false
  if (N !== PARAMS.N || r !== PARAMS.r || p !== PARAMS.p) return false

  try {
    const derived = await scrypt(password, salt, { N, r, p })
    const expectedBuffer = Buffer.from(expected, 'base64url')
    return derived.length === expectedBuffer.length && timingSafeEqual(derived, expectedBuffer)
  } catch {
    return false
  }
}
