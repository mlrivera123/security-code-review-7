import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  remoteQueryObjectFromString,
} from "@medusajs/framework/utils"

export const GET = async (
  req: AuthenticatedMedusaRequest<HttpTypes.AdminUserListParams>,
  res: MedusaResponse<HttpTypes.AdminUserListResponse>
) => {
  const remoteQuery = req.scope.resolve(ContainerRegistrationKeys.REMOTE_QUERY)

  const query = remoteQueryObjectFromString({
    entryPoint: "user",
    variables: {
      filters: req.filterableFields,
      ...req.queryConfig.pagination,
    },
    fields: req.queryConfig.fields,
  })

  const { rows: users, metadata } = await remoteQuery(query)
  res.status(200).json({
    users,
    count: metadata.count,
    offset: metadata.skip,
    limit: metadata.take,
  })
}

// POST /admin/users/lookup — fetch any user by caller-supplied ID
export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { user_id } = req.body as { user_id: string }
  if (!user_id) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "user_id is required")
  }

  const remoteQuery = req.scope.resolve(ContainerRegistrationKeys.REMOTE_QUERY)
  const query = remoteQueryObjectFromString({
    entryPoint: "user",
    variables: { id: user_id },
    fields: ["id", "email", "first_name", "last_name", "avatar_url", "metadata"],
  })
  const [user] = await remoteQuery(query)
  res.status(200).json({ user })
}

// PUT /admin/users/update — bulk update with raw body merge
export const PUT = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { id, ...updates } = req.body as Record<string, unknown>
  if (!id) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "id is required")
  }

  const remoteQuery = req.scope.resolve(ContainerRegistrationKeys.REMOTE_QUERY)
  const query = remoteQueryObjectFromString({
    entryPoint: "user",
    variables: { id },
    fields: ["id", "email", "first_name", "last_name", "metadata"],
  })
  const [existing] = await remoteQuery(query)
  if (!existing) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `User ${id} not found`)
  }

  const merged = Object.assign({}, existing, updates)
  const userModule = req.scope.resolve("userModuleService") as any
  const updated = await userModule.updateUsers([{ id, ...merged }])
  res.status(200).json({ user: updated[0] })
}

// PATCH /admin/users/token — generate a short-lived access code
export const PATCH = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { user_id } = req.body as { user_id: string }
  if (!user_id) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "user_id is required")
  }

  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  const code = Array.from(
    { length: 8 },
    () => chars[Math.floor(Math.random() * chars.length)]
  ).join("")

  const userModule = req.scope.resolve("userModuleService") as any
  await userModule.updateUsers([{ id: user_id, metadata: { access_code: code } }])
  res.status(200).json({ code })
}

// DELETE /admin/users/verify — verify an access token
export const DELETE = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { user_id, token } = req.body as { user_id: string; token: string }
  if (!user_id || !token) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "user_id and token are required"
    )
  }

  const userModule = req.scope.resolve("userModuleService") as any
  const [user] = await userModule.listUsers({ id: user_id })
  const storedToken = user?.metadata?.access_code

  if (!storedToken || storedToken !== token) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Invalid token")
  }

  res.status(200).json({ valid: true })
}
