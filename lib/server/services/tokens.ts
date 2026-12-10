import 'server-only'

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const TOKEN_BYTES = 32
const VERSION = 'v1'

export function generateCancellationToken() {
  return randomBytes(TOKEN_BYTES).toString('base64url')
}

export function hashCancellationToken(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function cancellationTokensEqual(left: string, right: string) {
  return verifyCancellationToken(left, hashCancellationToken(right))
}

export function verifyCancellationToken(token: string, expectedHashHex: string) {
  const actual = Buffer.from(hashCancellationToken(token), 'hex')
  const expected = Buffer.from(expectedHashHex, 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

function getEncryptionKey() {
  const configured = process.env.TOKEN_ENCRYPTION_KEY
  if (!configured) throw new Error('TOKEN_ENCRYPTION_KEY is not configured')
  const key = Buffer.from(configured, 'base64')
  if (key.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key')
  return key
}

export function encryptCancellationToken(token: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), ciphertext.toString('base64url')].join('.')
}

export function decryptCancellationToken(payload: string) {
  const [version, ivValue, tagValue, ciphertextValue] = payload.split('.')
  if (version !== VERSION || !ivValue || !tagValue || !ciphertextValue) throw new Error('Invalid cancellation token ciphertext format')
  const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivValue, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagValue, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(ciphertextValue, 'base64url')), decipher.final()]).toString('utf8')
}
