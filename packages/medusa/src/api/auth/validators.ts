import { z } from "@medusajs/framework/zod"

export const ResetPasswordRequest = z.object({
  identifier: z.string(),
  metadata: z.record(z.unknown()).optional().default({}),
})
export type ResetPasswordRequestType = z.infer<typeof ResetPasswordRequest>

/**
 * Fields that the server controls or that grant privilege. These must never
 * be settable from the request body when updating an auth provider identity.
 */
const RESERVED_UPDATE_KEYS = new Set([
  "entity_id",
  "auth_identity_id",
  "provider",
  "provider_metadata",
  "app_metadata",
  "id",
])

export const UpdateProviderRequest = z
  .record(z.unknown())
  .superRefine((val, ctx) => {
    for (const key of Object.keys(val)) {
      if (RESERVED_UPDATE_KEYS.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Field "${key}" cannot be set via this endpoint`,
          path: [key],
        })
      }
    }
  })
export type UpdateProviderRequestType = z.infer<typeof UpdateProviderRequest>
