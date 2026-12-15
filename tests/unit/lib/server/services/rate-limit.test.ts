import { afterEach, describe, expect, it, vi } from 'vitest'
import { getClientIp } from '@/lib/server/services/rate-limit'

function requestWithHeaders(headers: Record<string, string>) {
  return new Request('http://localhost/api/test', { headers })
}

describe('getClientIp', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('prefers Vercel platform forwarding headers only when running on Vercel', () => {
    vi.stubEnv('VERCEL', '1')
    const request = requestWithHeaders({
      'x-vercel-forwarded-for': '198.51.100.10',
      'x-real-ip': '203.0.113.20',
      'x-forwarded-for': '192.0.2.30'
    })
    expect(getClientIp(request)).toBe('198.51.100.10')
  })

  it('ignores client-supplied forwarding headers outside a trusted proxy deployment', () => {
    vi.stubEnv('VERCEL', '')
    vi.stubEnv('TRUST_PROXY_HEADERS', '')
    expect(getClientIp(requestWithHeaders({ 'x-real-ip': '203.0.113.20', 'x-forwarded-for': '192.0.2.30' }))).toBe('unknown')
  })


  it('collapses IPv6 clients to their /64 rate-limit identity without merging IPv4-mapped addresses', () => {
    vi.stubEnv('VERCEL', '1')
    expect(getClientIp(requestWithHeaders({ 'x-vercel-forwarded-for': '2001:db8:abcd:1234:1111:2222:3333:4444' }))).toBe('2001:db8:abcd:1234::/64')
    expect(getClientIp(requestWithHeaders({ 'x-vercel-forwarded-for': '2001:db8:abcd:1234:aaaa:bbbb:cccc:dddd' }))).toBe('2001:db8:abcd:1234::/64')
    expect(getClientIp(requestWithHeaders({ 'x-vercel-forwarded-for': '::ffff:203.0.113.20' }))).toBe('203.0.113.20')
    expect(getClientIp(requestWithHeaders({ 'x-vercel-forwarded-for': '::ffff:cb00:7114' }))).toBe('203.0.113.20')
  })

  it('uses the right-most forwarded address only when proxy headers are explicitly trusted', () => {
    vi.stubEnv('VERCEL', '')
    vi.stubEnv('TRUST_PROXY_HEADERS', 'true')
    expect(getClientIp(requestWithHeaders({ 'x-forwarded-for': '192.0.2.30, 203.0.113.20' }))).toBe('203.0.113.20')
    expect(getClientIp(requestWithHeaders({ 'x-real-ip': '198.51.100.10' }))).toBe('198.51.100.10')
  })
})
