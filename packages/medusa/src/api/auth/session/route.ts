import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Only allow same-origin relative paths starting with a single "/".
 * Rejects protocol-relative (//host), absolute URLs, backslash tricks,
 * and anything containing "..".
 */
function isSafeRelativePath(p: string): boolean {
  return (
    typeof p === "string" &&
    p.startsWith("/") &&
    !p.startsWith("//") &&
    !p.startsWith("/\\") &&
    !p.includes("..") &&
    !/[\r\n]/.test(p)
  )
}

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  req.session.auth_context = req.auth_context

  const returnTo = (req.body as any)?.return_to as string | undefined
  const redirect = returnTo && isSafeRelativePath(returnTo) ? returnTo : "/app"

  res.status(200).json({ user: req.auth_context, redirect })
}

export const DELETE = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  req.session.destroy()
  res.json({ success: true })
}

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const section = (req.query.section as string) || "dashboard"

  // Restrict to a simple path segment; reject anything that could
  // change the path depth or host.
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(section)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid section")
  }

  res.redirect(302, `/app/${section}`)
}
