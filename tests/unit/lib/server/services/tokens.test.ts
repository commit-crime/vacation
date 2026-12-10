import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  decryptCancellationToken,
  encryptCancellationToken,
  generateCancellationToken,
  hashCancellationToken,
  verifyCancellationToken
} from '@/lib/server/services/tokens'

describe('cancellation token security', () => {
  beforeEach(() => {
    vi.stubEnv('TOKEN_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64'))
  })

  it('generates high-entropy URL-safe tokens and validates hashes constant-time style', () => {
    const token = generateCancellationToken()
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/)
    const hash = hashCancellationToken(token)
    expect(hash).not.toBe(token)
    expect(hash).toMatch(/^[a-f0-9]{64}$/)
    expect(verifyCancellationToken(token, hash)).toBe(true)
    expect(verifyCancellationToken(`${token}x`, hash)).toBe(false)
  })

  it('encrypts and decrypts a recoverable copy without storing plaintext', () => {
    const token = generateCancellationToken()
    const ciphertext = encryptCancellationToken(token)
    expect(ciphertext).not.toContain(token)
    expect(ciphertext.split('.')).toHaveLength(4)
    expect(decryptCancellationToken(ciphertext)).toBe(token)
  })

  it('rejects malformed ciphertext', () => {
    expect(() => decryptCancellationToken('bad')).toThrow()
  })
})
