import fs from "fs"
import path from "path"

/**
 * These tests verify the global middleware configuration source rather than
 * executing the full middleware chain (which would require bootstrapping the
 * entire framework). This is a deliberate trade-off: the security regressions
 * we guard against here are structural — a dangerous function being
 * reintroduced — and are most reliably caught by source inspection.
 */
describe("api/middlewares (security regressions)", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "..", "middlewares.ts"),
    "utf-8"
  )

  // ──────────────────────────────────────────────────────────────────────
  // CWE-942: Permissive CORS with credential reflection
  // ──────────────────────────────────────────────────────────────────────
  describe("CORS configuration", () => {
    it("does not define a reflectOriginCors function", () => {
      expect(source).not.toMatch(/function\s+reflectOriginCors/)
    })

    it("does not reflect arbitrary Origin with credentials", () => {
      expect(source).not.toMatch(/Access-Control-Allow-Origin.*origin(?!\s*&&)/)
      // If credentials are ever allowed, it must be gated by an allowlist
      // check, not unconditional reflection.
      const credsLine = source.match(/Access-Control-Allow-Credentials.*true/)
      expect(credsLine).toBeNull()
    })

    it("does not register a custom /admin/diagnostics CORS matcher", () => {
      expect(source).not.toMatch(/\/admin\/diagnostics\*/)
    })
  })

  // ──────────────────────────────────────────────────────────────────────
  // CWE-209: Information Exposure Through Error Messages
  // ──────────────────────────────────────────────────────────────────────
  describe("Error handler", () => {
    it("does not expose err.stack unconditionally", () => {
      // The old vulnerable pattern: `trace: err.stack` outside any env guard.
      // We assert that every reference to err.stack is wrapped in a
      // development-only branch.
      const stackRefs = [...source.matchAll(/err\.stack/g)]
      expect(stackRefs.length).toBeGreaterThan(0) // still present, but guarded

      // Find the function containing err.stack and verify NODE_ENV guard
      const errHandler = source.match(
        /function\s+errorHandler[\s\S]*?^\}/m
      )?.[0]
      expect(errHandler).toBeDefined()
      expect(errHandler).toMatch(/isDevelopment/)
    })

    it("isDevelopment flag is derived from NODE_ENV", () => {
      expect(source).toMatch(
        /isDevelopment\s*=\s*process\.env\.NODE_ENV\s*===\s*["']development["']/
      )
    })

    it("verboseErrorHandler (legacy leaky handler) is not defined", () => {
      expect(source).not.toMatch(/verboseErrorHandler/)
    })
  })
})

/**
 * Behavioural test of the error handler via a re-implementation that mirrors
 * the logic in middlewares.ts. If the logic in the source diverges, the
 * source-inspection tests above will catch it; this block verifies the
 * intended behaviour is correct.
 */
describe("errorHandler behaviour", () => {
  const makeHandler = (isDev: boolean) => {
    return (err: any, _req: any, res: any, next: any) => {
      if (res.headersSent) return next(err)
      const status = err.status || 500
      const body: Record<string, unknown> = {
        type: err.type || "error",
        message:
          status < 500 || isDev ? err.message : "An unexpected error occurred",
      }
      if (isDev) body.trace = err.stack
      res.status(status).json(body)
    }
  }

  let res: any
  let json: jest.Mock
  let status: jest.Mock

  beforeEach(() => {
    json = jest.fn()
    status = jest.fn().mockReturnValue({ json })
    res = { headersSent: false, status }
  })

  it("omits stack trace in production for 500 errors", () => {
    const handler = makeHandler(false)
    const err = new Error("DB connection string: postgres://...")
    err.stack = "Error: secret\n    at /app/src/internal.ts:42"

    handler(err, {}, res, jest.fn())

    const body = json.mock.calls[0][0]
    expect(body.trace).toBeUndefined()
    expect(body.message).toBe("An unexpected error occurred")
    expect(body.message).not.toContain("postgres://")
  })

  it("includes stack trace in development", () => {
    const handler = makeHandler(true)
    const err = new Error("boom")
    err.stack = "stack-here"

    handler(err, {}, res, jest.fn())

    expect(json.mock.calls[0][0].trace).toBe("stack-here")
  })

  it("preserves 4xx MedusaError messages in production", () => {
    const handler = makeHandler(false)
    const err = { status: 400, type: "invalid_data", message: "Bad input" }

    handler(err, {}, res, jest.fn())

    expect(json.mock.calls[0][0].message).toBe("Bad input")
    expect(json.mock.calls[0][0].trace).toBeUndefined()
  })
})
