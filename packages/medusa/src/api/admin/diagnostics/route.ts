import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

const PRIVATE_HOST_ERROR =
  "Private, loopback, and link-local network targets are not allowed"

const isPrivateIpAddress = (address: string) => {
  const net = require("node:net") as typeof import("node:net")

  if (address.startsWith("::ffff:")) {
    return isPrivateIpAddress(address.slice(7))
  }

  if (net.isIPv4(address)) {
    const [first, second] = address.split(".").map(Number)

    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168)
    )
  }

  if (net.isIPv6(address)) {
    const normalized = address.toLowerCase()

    return (
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80:")
    )
  }

  return false
}

const assertPublicHost = async (host: string) => {
  const dns = require("node:dns/promises") as typeof import("node:dns/promises")
  const normalizedHost = host.toLowerCase()

  if (normalizedHost === "localhost" || normalizedHost.endsWith(".localhost")) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, PRIVATE_HOST_ERROR)
  }

  const net = require("node:net") as typeof import("node:net")

  if (net.isIP(normalizedHost)) {
    if (isPrivateIpAddress(normalizedHost)) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, PRIVATE_HOST_ERROR)
    }

    return normalizedHost
  }

  const resolvedAddresses = await dns.lookup(normalizedHost, {
    all: true,
    verbatim: true,
  })

  if (!resolvedAddresses.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Host could not be resolved"
    )
  }

  if (resolvedAddresses.some((entry) => isPrivateIpAddress(entry.address))) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, PRIVATE_HOST_ERROR)
  }

  return normalizedHost
}

const validateExternalUrl = async (rawUrl: string) => {
  let parsedUrl: URL

  try {
    parsedUrl = new URL(rawUrl)
  } catch {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid url")
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Only http and https urls are allowed"
    )
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Urls with embedded credentials are not allowed"
    )
  }

  await assertPublicHost(parsedUrl.hostname)

  return parsedUrl.toString()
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

  const url = await validateExternalUrl(rawUrl)
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  })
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

  await assertPublicHost(host)

  const targetPort = Number.parseInt(port ?? "443", 10)

  if (!Number.isInteger(targetPort) || targetPort < 1 || targetPort > 65535) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid port")
  }

  return new Promise((resolve) => {
    const net = require("node:net") as typeof import("node:net")
    const socket = new net.Socket()
    let completed = false

    const finish = (reachable: boolean, output: string) => {
      if (completed) {
        return
      }

      completed = true
      socket.destroy()

      res.status(200).json({
        host,
        port: `${targetPort}`,
        reachable,
        output,
      })

      resolve(undefined)
    }

    socket.setTimeout(3000)
    socket.once("connect", () => finish(true, "Connection succeeded"))
    socket.once("timeout", () => finish(false, "Connection timed out"))
    socket.once("error", (err: Error & { code?: string }) => {
      const message = err.code ?? err.message ?? "Connection failed"

      finish(false, message)
    })
    socket.connect(targetPort, host)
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

  let parsed: Record<string, unknown>

  try {
    parsed = JSON.parse(config)
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "config must be valid JSON"
    )
  }

  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "config must be a JSON object"
    )
  }

  res.status(200).json({ imported: true, keys: Object.keys(parsed || {}) })
}
