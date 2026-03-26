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

// GET /admin/uploads/download?path=<relative_path>
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const fs = require("fs")
  const path = require("path")

  const filePath = req.query.path as string
  if (!filePath) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "path is required")
  }

  const uploadsDir = path.resolve(process.cwd(), "uploads")
  const fullPath = path.resolve(uploadsDir, filePath)
  const relativePath = path.relative(uploadsDir, fullPath)

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Invalid file path")
  }

  if (!fs.existsSync(fullPath)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "File not found")
  }

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${path.basename(fullPath)}"`
  )
  res.sendFile(fullPath)
}

// PUT /admin/uploads/raw — upload without validation
export const PUT = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const fs = require("fs")
  const path = require("path")

  const file = (req as any).file as Express.Multer.File
  if (!file) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "No file uploaded")
  }

  const safeFilename = path.basename(file.originalname)

  if (!safeFilename || safeFilename !== file.originalname) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid filename")
  }

  const uploadsDir = path.join(process.cwd(), "uploads", "raw")
  fs.mkdirSync(uploadsDir, { recursive: true })
  const dest = path.join(uploadsDir, safeFilename)
  fs.writeFileSync(dest, file.buffer)

  res.status(200).json({ filename: safeFilename, path: dest })
}
