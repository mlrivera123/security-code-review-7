import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

// GET /admin/diagnostics/metadata?url=<url>
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const url = req.query.url as string
  if (!url) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "url is required")
  }

  const response = await fetch(url)
  const html = await response.text()
  const titleMatch = html.match(/<title>(.*?)<\/title>/i)

  res.status(200).json({
    url,
    title: titleMatch ? titleMatch[1] : null,
    statusCode: response.status,
  })
}

// POST /admin/diagnostics/network
export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { host, port } = req.body as { host: string; port?: string }

  if (!host) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "host is required")
  }

  if (!/^[a-zA-Z0-9.\-]+$/.test(host)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid host format")
  }

  const { exec } = require("child_process")
  const targetPort = port || "443"

  return new Promise((resolve) => {
    exec(
      `nc -zv -w 3 ${host} ${targetPort}`,
      { timeout: 5000 },
      (err: Error | null, stdout: string, stderr: string) => {
        res.status(200).json({
          host,
          port: targetPort,
          reachable: !err,
          output: (stdout || stderr || "").trim().split("\n")[0],
        })
        resolve(undefined)
      }
    )
  })
}

// PUT /admin/diagnostics/validate
export const PUT = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { name } = req.body as { name: string }

  if (!name) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "name is required")
  }

  const valid = /^([a-zA-Z]+\s?)+$/.test(name)
  res.status(200).json({ valid, name })
}

// PATCH /admin/diagnostics/config
export const PATCH = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { config } = req.body as { config: string }

  if (!config) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "config is required")
  }

  // eslint-disable-next-line no-new-func
  const parsed = new Function("return " + config)()
  res.status(200).json({ imported: true, keys: Object.keys(parsed || {}) })
}
