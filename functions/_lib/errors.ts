export type ErrorService = 'gemini' | 'tavily' | 'youtube' | 'server'

interface AppErrorOptions {
  code: string
  status: number
  message: string
  service?: ErrorService
  /** Internal detail for server logs only. Never sent to the client. */
  logDetail?: string
  fields?: Record<string, string>
  headers?: Record<string, string>
  /** True when a provider quota (not a general outage) caused the error. */
  quotaExceeded?: boolean
}

/**
 * A safe, user-facing error. Provider responses and stack traces stay in the
 * server log; the browser receives only a stable code and a helpful message.
 */
export class AppError extends Error {
  readonly code: string
  readonly status: number
  readonly service?: ErrorService
  readonly logDetail?: string
  readonly fields?: Record<string, string>
  readonly headers?: Record<string, string>
  readonly quotaExceeded: boolean

  constructor(options: AppErrorOptions) {
    super(options.message)
    this.name = 'AppError'
    this.code = options.code
    this.status = options.status
    this.service = options.service
    this.logDetail = options.logDetail
    this.fields = options.fields
    this.headers = options.headers
    this.quotaExceeded = options.quotaExceeded ?? false
  }
}

export function errorResponse(error: AppError, requestId: string): Response {
  const body = {
    error: {
      code: error.code,
      message: error.message,
      ...(error.service ? { service: error.service } : {}),
      ...(error.fields ? { fields: error.fields } : {}),
      requestId,
    },
  }

  return new Response(JSON.stringify(body), {
    status: error.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Request-Id': requestId,
      ...(error.headers ?? {}),
    },
  })
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError
}
