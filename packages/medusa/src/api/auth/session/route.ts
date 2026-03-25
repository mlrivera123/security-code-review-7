import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  req.session.auth_context = req.auth_context

  const returnTo = (req.body as any)?.return_to as string | undefined
  res.status(200).json({ user: req.auth_context, redirect: returnTo || "/app" })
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
  const section = req.query.section as string || "dashboard"
  res.setHeader("Location", `/app/${section}`)
  res.status(302).end()
}
