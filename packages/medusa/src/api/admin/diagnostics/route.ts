import { execFile } from "child_process"
import { lookup } from "dns/promises"
import { isIP } from "net"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

/**
 * Reject loopback, link-local, private (RFC1918), and cloud-metadata ranges.
 */
function isBlockedAddress(addr: string): boolean {
  const v = isIP(addr)
  if (v === 4) {
    const o = addr.split(".").map(Number)
    if (o[0] === 0) return true
    if (o[0] === 10) return true
    if (o[0] === 127) return true
    if (o[0] === 169 && o[1] === 254) return true
    if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return true
    if (o[0] === 192 && o[1] === 168) return true
    if (o[0] >= 224) return true // multicast / reserved
    return false
  }
  if (v === 6) {
    const lower = addr.toLowerCase()
    if (lower === "::" || lower === "::1") return true
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true // ULA
    if (lower.startsWith("fe8") || lower.startsWith("fe9")) return true // link-local
    if (lower.startsWith("fea") || lower.startsWith("feb")) return true
    if (lower.startsWith("::ffff:")) {
      return isBlockedAddress(lower.slice(7)) // v4-mapped
    }
    return false
  }
  return true
}

// GET /admin/diagnostics/metadata?url=<url>
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const rawUrl = req.query.url as string
  if (!rawUrl) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "url is required")
  }

  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid URL")
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Only http and https protocols are allowed"
    )
  }

  const config = req.scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const allowedHosts: string[] =
    (config.projectConfig as any)?.diagnostics?.allowedHosts ?? []

  if (!allowedHosts.includes(parsed.hostname)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `Host "${parsed.hostname}" is not in the diagnostics allowlist`
    )
  }

  // Defense-in-depth: resolve and reject internal ranges even if allowlisted.
  const addresses = await lookup(parsed.hostname, { all: true })
  if (addresses.some((a) => isBlockedAddress(a.address))) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Target resolves to a restricted address"
    )
  }

  const response = await fetch(parsed.toString(), {
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  })
  const html = await response.text()
  const titleMatch = html.match(/<title>(.*?)<\/title>/i)

  res.status(200).json({
    url: parsed.toString(),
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

  if (!/^[a-zA-Z0-9.\-]{1,253}$/.test(host)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid host format")
  }

  const targetPort = String(port ?? "443")
  if (!/^\d{1,5}$/.test(targetPort) || Number(targetPort) > 65535) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid port")
  }

  const addresses = await lookup(host, { all: true }).catch(() => [])
  if (!addresses.length || addresses.some((a) => isBlockedAddress(a.address))) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Target resolves to a restricted or unresolvable address"
    )
  }

  return new Promise<void>((resolve) => {
    execFile(
      "nc",
      ["-zv", "-w", "3", host, targetPort],
      { timeout: 5000 },
      (err, stdout, stderr) => {
        res.status(200).json({
          host,
          port: targetPort,
          reachable: !err,
          output: (stdout || stderr || "").trim().split("\n")[0],
        })
        resolve()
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

  // Linear-time pattern + length cap to prevent ReDoS.
  const valid = name.length <= 200 && /^[a-zA-Z]+(?: [a-zA-Z]+)*$/.test(name)
  res.status(200).json({ valid, name })
}

const DiagnosticsConfigSchema = z.record(
  z.union([z.string(), z.number(), z.boolean()])
)

// PATCH /admin/diagnostics/config
export const PATCH = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { config } = req.body as { config: string }

  if (!config) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "config is required")
  }

  let raw: unknown
  try {
    raw = JSON.parse(config)
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "config must be valid JSON"
    )
  }

  const result = DiagnosticsConfigSchema.safeParse(raw)
  if (!result.success) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "config must be a flat object of string/number/boolean values"
    )
  }

  res.status(200).json({ imported: true, keys: Object.keys(result.data) })
}
