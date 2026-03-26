import { updateUsersWorkflow } from "@medusajs/core-flows"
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
import { refetchUser } from "./helpers"
import { defaultAdminUserFields } from "./query-config"
import {
  AdminGenerateUserAccessCodeType,
  AdminLookupUserType,
  AdminUpdateUserByIdType,
  AdminVerifyUserAccessCodeType,
} from "./validators"

const ACCESS_CODE_TTL_MS = 15 * 60 * 1000

const hashAccessCode = (value: string) => {
  const crypto = require("node:crypto") as typeof import("node:crypto")

  return crypto.createHash("sha256").update(value).digest("hex")
}

const getUserMetadata = (metadata: unknown): Record<string, unknown> => {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {}
  }

  return { ...(metadata as Record<string, unknown>) }
}

const clearAccessCodeMetadata = (metadata: Record<string, unknown>) => {
  const nextMetadata = { ...metadata }

  delete nextMetadata.access_code
  delete nextMetadata.access_code_hash
  delete nextMetadata.access_code_expires_at

  return nextMetadata
}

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
  req: AuthenticatedMedusaRequest<AdminLookupUserType>,
  res: MedusaResponse
) => {
  const { user_id } = req.validatedBody
  const user = await refetchUser(user_id, req.scope, defaultAdminUserFields)

  if (!user) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `User with id: ${user_id} was not found`
    )
  }

  res.status(200).json({ user })
}

// PUT /admin/users/update — bulk update with raw body merge
export const PUT = async (
  req: AuthenticatedMedusaRequest<AdminUpdateUserByIdType>,
  res: MedusaResponse
) => {
  const { id, ...updates } = req.validatedBody
  const existing = await refetchUser(id, req.scope, defaultAdminUserFields)

  if (!existing) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `User ${id} not found`)
  }

  const workflow = updateUsersWorkflow(req.scope)
  await workflow.run({
    input: {
      updates: [{ id, ...updates }],
    },
  })

  const user = await refetchUser(id, req.scope, defaultAdminUserFields)
  res.status(200).json({ user })
}

// PATCH /admin/users/token — generate a short-lived access code
export const PATCH = async (
  req: AuthenticatedMedusaRequest<AdminGenerateUserAccessCodeType>,
  res: MedusaResponse
) => {
  const { user_id } = req.validatedBody
  const existingUser = await refetchUser(
    user_id,
    req.scope,
    defaultAdminUserFields
  )

  if (!existingUser) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `User with id: ${user_id} was not found`
    )
  }

  const crypto = require("node:crypto") as typeof import("node:crypto")
  const code = crypto.randomBytes(16).toString("hex").toUpperCase()
  const expiresAt = new Date(Date.now() + ACCESS_CODE_TTL_MS).toISOString()
  const metadata = clearAccessCodeMetadata(
    getUserMetadata(existingUser.metadata)
  )

  const userModule = req.scope.resolve("userModuleService") as any
  await userModule.updateUsers([
    {
      id: user_id,
      metadata: {
        ...metadata,
        access_code_hash: hashAccessCode(code),
        access_code_expires_at: expiresAt,
      },
    },
  ])
  res.status(200).json({ code, expires_at: expiresAt })
}

// DELETE /admin/users/verify — verify an access token
export const DELETE = async (
  req: AuthenticatedMedusaRequest<AdminVerifyUserAccessCodeType>,
  res: MedusaResponse
) => {
  const { user_id, token } = req.validatedBody

  const userModule = req.scope.resolve("userModuleService") as any
  const [user] = await userModule.listUsers({ id: user_id })
  const metadata = getUserMetadata(user?.metadata)
  const storedTokenHash = metadata.access_code_hash
  const expiresAt = metadata.access_code_expires_at

  if (typeof storedTokenHash !== "string" || typeof expiresAt !== "string") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Invalid token")
  }

  const expiresAtMs = Date.parse(expiresAt)

  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
    await userModule.updateUsers([
      { id: user_id, metadata: clearAccessCodeMetadata(metadata) },
    ])
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Invalid token")
  }

  const crypto = require("node:crypto") as typeof import("node:crypto")
  const providedTokenHash = hashAccessCode(token)
  const storedHashBuffer = Buffer.from(storedTokenHash, "hex")
  const providedHashBuffer = Buffer.from(providedTokenHash, "hex")

  if (storedHashBuffer.length !== providedHashBuffer.length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Invalid token")
  }

  const isValid = crypto.timingSafeEqual(storedHashBuffer, providedHashBuffer)

  if (!isValid) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Invalid token")
  }

  await userModule.updateUsers([
    { id: user_id, metadata: clearAccessCodeMetadata(metadata) },
  ])

  res.status(200).json({ valid: true })
}
