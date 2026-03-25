/* Minimal mock of @medusajs/framework/utils for security regression tests */

export class MedusaError extends Error {
  static Types = {
    INVALID_DATA: "invalid_data",
    NOT_ALLOWED: "not_allowed",
    NOT_FOUND: "not_found",
    UNAUTHORIZED: "unauthorized",
    UNEXPECTED_STATE: "unexpected_state",
  }
  type: string
  constructor(type: string, message: string) {
    super(message)
    this.type = type
  }
}

export const MedusaErrorTypes = MedusaError.Types

export const ContainerRegistrationKeys = {
  CONFIG_MODULE: "configModule",
  QUERY: "query",
  REMOTE_QUERY: "remoteQuery",
  FEATURE_FLAG_ROUTER: "featureFlagRouter",
}

export const Modules = {
  AUTH: "auth",
  FILE: "file",
}

export const FeatureFlag = {
  isFeatureEnabled: () => false,
}

export const generateJwtToken = (payload: any, opts: any) => {
  const jwt = require("jsonwebtoken")
  return jwt.sign(payload, opts.secret, {
    expiresIn: opts.expiresIn,
    ...opts.jwtOptions,
  })
}

export const remoteQueryObjectFromString = (x: any) => x
export const PolicyOperation = { read: "read", create: "create", delete: "delete" }
