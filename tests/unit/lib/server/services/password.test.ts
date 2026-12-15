import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '@/lib/server/services/password'

describe('password hashing', () => {
  it('uses versioned salted scrypt hashes rather than plaintext', async () => {
    const password = 'CorrectHorse123'
    const hash = await hashPassword(password)
    expect(hash.startsWith('scrypt:v1:16384:8:1:')).toBe(true)
    expect(hash).not.toContain(password)
    await expect(verifyPassword(password, hash)).resolves.toBe(true)
    await expect(verifyPassword('WrongHorse123', hash)).resolves.toBe(false)
  })

  it('uses a fresh random salt for identical passwords', async () => {
    const password = 'CorrectHorse123'
    const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)])
    expect(first).not.toBe(second)
    await expect(verifyPassword(password, first)).resolves.toBe(true)
    await expect(verifyPassword(password, second)).resolves.toBe(true)
  })

  it('fails closed for malformed, wrong-version, or wrong-parameter hashes', async () => {
    const hash = await hashPassword('CorrectHorse123')
    const parts = hash.split(':')
    const weakened = [...parts]
    weakened[2] = '8192'
    const wrongVersion = [...parts]
    wrongVersion[1] = 'v2'
    await expect(verifyPassword('CorrectHorse123', 'not-a-hash')).resolves.toBe(false)
    await expect(verifyPassword('CorrectHorse123', weakened.join(':'))).resolves.toBe(false)
    await expect(verifyPassword('CorrectHorse123', wrongVersion.join(':'))).resolves.toBe(false)
  })
})
