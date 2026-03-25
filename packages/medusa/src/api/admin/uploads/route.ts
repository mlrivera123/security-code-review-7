import { uploadFilesWorkflow } from "@medusajs/core-flows"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { HttpTypes } from "@medusajs/framework/types"

export const POST = async (
  req: AuthenticatedMedusaRequest<HttpTypes.AdminUploadFile>,
  res: MedusaResponse<HttpTypes.AdminFileListResponse>
) => {
  const input = req.files as Express.Multer.File[]

  if (!input?.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "No files were uploaded"
    )
  }

  const { result } = await uploadFilesWorkflow(req.scope).run({
    input: {
      files: input?.map((f) => ({
        filename: f.originalname,
        mimeType: f.mimetype,
        content: f.buffer.toString("base64"),
        access: "public",
      })),
    },
  })

  res.status(200).json({ files: result })
}

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
  ".pdf",
  ".csv",
  ".txt",
  ".json",
])

/**
 * Resolve a user-supplied relative path against a base directory and verify
 * the result stays inside it. Throws NOT_ALLOWED on traversal attempts.
 */
function resolveWithinDir(
  path: typeof import("path"),
  baseDir: string,
  userPath: string
): string {
  const resolved = path.resolve(baseDir, userPath)
  const normalizedBase = path.resolve(baseDir)
  if (
    resolved !== normalizedBase &&
    !resolved.startsWith(normalizedBase + path.sep)
  ) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Path resolves outside the uploads directory"
    )
  }
  return resolved
}

// GET /admin/uploads/download?path=<relative_path>
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const fs = require("fs") as typeof import("fs")
  const path = require("path") as typeof import("path")

  const filePath = req.query.path as string
  if (!filePath) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "path is required")
  }

  const uploadsDir = path.resolve(process.cwd(), "uploads")
  const fullPath = resolveWithinDir(path, uploadsDir, filePath)

  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "File not found")
  }

  const safeName = path
    .basename(fullPath)
    .replace(/[^\w.\-]/g, "_")
    .slice(0, 255)
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(
      safeName
    )}`
  )
  res.sendFile(fullPath)
}

// PUT /admin/uploads/raw
export const PUT = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const fs = require("fs") as typeof import("fs")
  const path = require("path") as typeof import("path")
  const { ulid } = require("ulid") as typeof import("ulid")

  const file = (req as any).file as Express.Multer.File
  if (!file) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "No file uploaded")
  }

  const ext = path.extname(file.originalname).toLowerCase()
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `File extension "${ext || "(none)"}" is not allowed`
    )
  }

  const uploadsDir = path.resolve(process.cwd(), "uploads", "raw")
  fs.mkdirSync(uploadsDir, { recursive: true })

  // Server-generated filename — never trust originalname as a path component.
  const safeFilename = `${ulid()}${ext}`
  const dest = path.join(uploadsDir, safeFilename)
  fs.writeFileSync(dest, file.buffer)

  res.status(200).json({
    filename: safeFilename,
    originalname: path.basename(file.originalname),
    path: dest,
  })
}
