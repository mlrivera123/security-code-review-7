import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { GET, POST } from "../route"

describe("auth/session/route", () => {
  let req: Partial<AuthenticatedMedusaRequest>
  let res: Partial<MedusaResponse>
  let json: jest.Mock
  let status: jest.Mock
  let redirect: jest.Mock

  beforeEach(() => {
    json = jest.fn()
    status = jest.fn().mockReturnValue({ json })
    redirect = jest.fn()
    res = { status, json, redirect } as any
    req = {
      query: {},
      body: {},
      session: {} as any,
      auth_context: { actor_id: "u_1", actor_type: "user" } as any,
    }
  })

  // ──────────────────────────────────────────────────────────────────────
  // CWE-601: Open Redirect — GET handler
  // ──────────────────────────────────────────────────────────────────────
  describe("GET /auth/session (open redirect protection)", () => {
    it("rejects protocol-relative redirect //evil.com", async () => {
      req.query = { section: "//evil.com" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Invalid section")

      expect(redirect).not.toHaveBeenCalled()
    })

    it("rejects path traversal ../../../../evil.com", async () => {
      req.query = { section: "../../../../evil.com" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Invalid section")
    })

    it("rejects absolute URL https://evil.com", async () => {
      req.query = { section: "https://evil.com" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Invalid section")
    })

    it("rejects section containing slash", async () => {
      req.query = { section: "admin/secret" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Invalid section")
    })

    it("rejects CRLF injection", async () => {
      req.query = { section: "x\r\nSet-Cookie: admin=1" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Invalid section")
    })

    it("rejects overlong section", async () => {
      req.query = { section: "a".repeat(65) }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Invalid section")
    })

    it("accepts simple alphanumeric section", async () => {
      req.query = { section: "orders" }

      await GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(redirect).toHaveBeenCalledWith(302, "/app/orders")
    })

    it("defaults to dashboard when section omitted", async () => {
      req.query = {}

      await GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(redirect).toHaveBeenCalledWith(302, "/app/dashboard")
    })
  })

  // ──────────────────────────────────────────────────────────────────────
  // CWE-601: Open Redirect — POST handler return_to
  // ──────────────────────────────────────────────────────────────────────
  describe("POST /auth/session (return_to validation)", () => {
    it("falls back to /app for absolute URL", async () => {
      req.body = { return_to: "https://evil.com/phish" }

      await POST(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ redirect: "/app" })
      )
    })

    it("falls back to /app for protocol-relative //evil.com", async () => {
      req.body = { return_to: "//evil.com" }

      await POST(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ redirect: "/app" })
      )
    })

    it("falls back to /app for backslash trick /\\evil.com", async () => {
      req.body = { return_to: "/\\evil.com" }

      await POST(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ redirect: "/app" })
      )
    })

    it("falls back to /app for path containing ..", async () => {
      req.body = { return_to: "/app/../admin" }

      await POST(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ redirect: "/app" })
      )
    })

    it("falls back to /app for CRLF injection", async () => {
      req.body = { return_to: "/app\r\nSet-Cookie: x=1" }

      await POST(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ redirect: "/app" })
      )
    })

    it("accepts safe relative path", async () => {
      req.body = { return_to: "/app/orders/123" }

      await POST(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({ redirect: "/app/orders/123" })
      )
    })
  })
})
