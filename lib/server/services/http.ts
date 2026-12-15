import 'server-only'

import { NextResponse } from 'next/server'
import { ZodError, type ZodType } from 'zod'

export class ServiceError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ServiceError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function validationError(error: ZodError) {
  return new ServiceError(400, 'validation_error', 'The request data is invalid.', error.flatten())
}

const MAX_JSON_BODY_BYTES = 64 * 1024

export async function readBoundedRequestText(request: Request, maxBytes: number) {
  const declaredLength = Number.parseInt(request.headers.get('content-length') ?? '', 10)
  if (Number.isInteger(declaredLength) && declaredLength > maxBytes) {
    throw new ServiceError(413, 'request_too_large', 'The request body is too large.')
  }
  if (!request.body) return ''

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let byteLength = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value) continue
    byteLength += value.byteLength
    if (byteLength > maxBytes) {
      await reader.cancel()
      throw new ServiceError(413, 'request_too_large', 'The request body is too large.')
    }
    chunks.push(value)
  }
  return new TextDecoder().decode(Buffer.concat(chunks))
}

export async function parseJsonBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown
  try {
    body = JSON.parse(await readBoundedRequestText(request, MAX_JSON_BODY_BYTES))
  } catch (error) {
    if (error instanceof ServiceError) throw error
    throw new ServiceError(400, 'validation_error', 'Request body must be valid JSON.')
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw validationError(parsed.error)
  return parsed.data
}

export function parseQuery<T>(request: Request, schema: ZodType<T>): T {
  const url = new URL(request.url)
  const input = Object.fromEntries(url.searchParams.entries())
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw validationError(parsed.error)
  return parsed.data
}

export function jsonError(error: unknown) {
  if (error instanceof ServiceError) {
    return noStore(NextResponse.json(
      { error: { code: error.code, message: error.message, details: error.details ?? {} } },
      { status: error.status }
    ))
  }

  console.error('unexpected_api_error', {
    errorType: error instanceof Error ? error.name : 'unknown',
    message: error instanceof Error ? error.message : 'Unknown error'
  })
  return noStore(NextResponse.json(
    { error: { code: 'internal_error', message: 'Something went wrong. Please try again.', details: {} } },
    { status: 500 }
  ))
}

export function noStore(response: NextResponse) {
  response.headers.set('Cache-Control', 'no-store')
  return response
}
