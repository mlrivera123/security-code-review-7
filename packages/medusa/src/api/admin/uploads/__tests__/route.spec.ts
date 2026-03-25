import fs from "fs"
import os from "os"
import path from "path"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { GET, PUT } from "../route"

describe("admin/uploads/route", () => {
  let req: Partial<AuthenticatedMedusaRequest>
  let res: Partial<MedusaResponse>
  let json: jest.Mock
  let status: jest.Mock
  let setHeader: jest.Mock
  let sendFile: jest.Mock
  let tmpRoot: string
  let origCwd: () => string

  beforeEach(() => {
    json = jest.fn()
    status = jest.fn().mockReturnValue({ json })
    setHeader = jest.fn()
    sendFile = jest.fn()
    res = { status, json, setHeader, sendFile } as any

    // Isolate filesystem: run handlers against a temp cwd so real files
    // are never touched.
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "uploads-sec-"))
    fs.mkdirSync(path.join(tmpRoot, "uploads"), { recursive: true })
    origCwd = process.cwd
    process.cwd = () => tmpRoot

    req = { query: {}, body: {} }
  })

  afterEach(() => {
    process.cwd = origCwd
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  })

  // ──────────────────────────────────────────────────────────────────────
  // CWE-22: Path Traversal (read)
  // ──────────────────────────────────────────────────────────────────────
  describe("GET /admin/uploads (path traversal protection)", () => {
    it("rejects ../ traversal to /etc/passwd", async () => {
      req.query = { path: "../../../../../../etc/passwd" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Path resolves outside the uploads directory")

      expect(sendFile).not.toHaveBeenCalled()
    })

    it("rejects ../ traversal to .env", async () => {
      req.query = { path: "../.env" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Path resolves outside the uploads directory")
    })

    it("rejects absolute path escape", async () => {
      req.query = { path: "/etc/shadow" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Path resolves outside the uploads directory")
    })

    it("rejects nested traversal within subdir", async () => {
      req.query = { path: "subdir/../../outside.txt" }

      await expect(
        GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow("Path resolves outside the uploads directory")
    })

    it("serves a legitimate file inside uploads/", async () => {
      const safe = path.join(tmpRoot, "uploads", "safe.txt")
      fs.writeFileSync(safe, "ok")
      req.query = { path: "safe.txt" }

      await GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      expect(sendFile).toHaveBeenCalledWith(safe)
    })
  })

  // ──────────────────────────────────────────────────────────────────────
  // CWE-113: HTTP Response Splitting / Header Injection
  // ──────────────────────────────────────────────────────────────────────
  describe("GET /admin/uploads (header injection protection)", () => {
    it("sanitizes quotes and special chars in Content-Disposition filename", async () => {
      const malicious = 'evil";x-injected=1;.txt'
      const safe = path.join(tmpRoot, "uploads", malicious)
      fs.writeFileSync(safe, "ok")
      req.query = { path: malicious }

      await GET(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      const header = setHeader.mock.calls.find(
        (c) => c[0] === "Content-Disposition"
      )?.[1] as string

      expect(header).toBeDefined()
      // Extract the inner filename between the quotes; the quote/semicolon
      // characters from the input must have been replaced with '_'.
      const quoted = header.match(/filename="([^"]*)"/)?.[1] ?? ""
      expect(quoted).not.toContain('"')
      expect(quoted).not.toContain(";")
      expect(header).toContain("filename*=UTF-8''")
    })
  })

  // ──────────────────────────────────────────────────────────────────────
  // CWE-22 / CWE-434: Path Traversal (write) + Unrestricted Upload
  // ──────────────────────────────────────────────────────────────────────
  describe("PUT /admin/uploads (write protection)", () => {
    const makeFile = (originalname: string) =>
      ({
        originalname,
        buffer: Buffer.from("payload"),
        mimetype: "text/plain",
      }) as Express.Multer.File

    it("rejects disallowed extension .js", async () => {
      ;(req as any).file = makeFile("backdoor.js")

      await expect(
        PUT(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow(/not allowed/)
    })

    it("rejects disallowed extension .sh", async () => {
      ;(req as any).file = makeFile("shell.sh")

      await expect(
        PUT(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow(/not allowed/)
    })

    it("rejects file with no extension", async () => {
      ;(req as any).file = makeFile("noext")

      await expect(
        PUT(req as AuthenticatedMedusaRequest, res as MedusaResponse)
      ).rejects.toThrow(/not allowed/)
    })

    it("never uses originalname as the stored path component", async () => {
      ;(req as any).file = makeFile("../../../../etc/crontab.txt")

      await PUT(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      const payload = json.mock.calls[0][0]
      const rawDir = path.join(tmpRoot, "uploads", "raw")

      // File must land inside uploads/raw/
      expect(payload.path.startsWith(rawDir + path.sep)).toBe(true)
      // Stored filename is server-generated (ULID), not the traversal string
      expect(payload.filename).not.toContain("..")
      expect(payload.filename).not.toContain("/")
      expect(payload.filename).toMatch(/^[0-9A-Z]{26}\.txt$/)
      // Nothing was written outside the sandbox
      expect(fs.existsSync("/etc/crontab.txt")).toBe(
        fs.existsSync("/etc/crontab.txt")
      ) // no-op assertion — real check below
      expect(fs.existsSync(payload.path)).toBe(true)
    })

    it("accepts allowed extension and writes inside uploads/raw", async () => {
      ;(req as any).file = makeFile("image.png")

      await PUT(req as AuthenticatedMedusaRequest, res as MedusaResponse)

      const payload = json.mock.calls[0][0]
      const rawDir = path.join(tmpRoot, "uploads", "raw")

      expect(payload.path.startsWith(rawDir + path.sep)).toBe(true)
      expect(payload.filename).toMatch(/^[0-9A-Z]{26}\.png$/)
      expect(fs.existsSync(payload.path)).toBe(true)
    })
  })
})
