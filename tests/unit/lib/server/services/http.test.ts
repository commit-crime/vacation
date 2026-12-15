import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { parseJsonBody } from '@/lib/server/services/http'

const schema = z.object({ ok: z.boolean() }).strict()

function jsonRequest(body: string) {
  return new Request('http://localhost/api/test', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body
  })
}

describe('parseJsonBody', () => {
  it('parses valid bounded JSON bodies', async () => {
    await expect(parseJsonBody(jsonRequest('{"ok":true}'), schema)).resolves.toEqual({ ok: true })
  })

  it('rejects malformed JSON as a validation error', async () => {
    await expect(parseJsonBody(jsonRequest('{'), schema)).rejects.toMatchObject({ status: 400, code: 'validation_error' })
  })

  it('rejects oversized JSON bodies before unbounded memory use', async () => {
    const oversized = `{"ok":true,"padding":"${'x'.repeat(70 * 1024)}"}`
    await expect(parseJsonBody(jsonRequest(oversized), schema)).rejects.toMatchObject({ status: 413, code: 'request_too_large' })
  })
})
