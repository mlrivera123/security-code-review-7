import { UpdateProviderRequest } from "../validators"

// ──────────────────────────────────────────────────────────────────────
// CWE-915: Mass Assignment / Improperly Controlled Modification of
// Dynamically-Determined Object Attributes
// ──────────────────────────────────────────────────────────────────────
describe("auth/validators — UpdateProviderRequest", () => {
  describe("rejects privileged/server-controlled fields", () => {
    it.each([
      ["entity_id", { entity_id: "victim_user_id", password: "x" }],
      ["auth_identity_id", { auth_identity_id: "auth_forged", password: "x" }],
      ["provider", { provider: "emailpass", password: "x" }],
      ["provider_metadata", { provider_metadata: { admin: true } }],
      ["app_metadata", { app_metadata: { roles: ["superadmin"] } }],
      ["id", { id: "identity_1" }],
    ])("rejects body containing %s", (field, body) => {
      const result = UpdateProviderRequest.safeParse(body)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path.includes(field))).toBe(
          true
        )
        expect(
          result.error.issues.some((i) =>
            i.message.includes("cannot be set via this endpoint")
          )
        ).toBe(true)
      }
    })

    it("reports all reserved keys when multiple are present", () => {
      const result = UpdateProviderRequest.safeParse({
        entity_id: "x",
        auth_identity_id: "y",
        password: "newpass",
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        const paths = result.error.issues.flatMap((i) => i.path)
        expect(paths).toContain("entity_id")
        expect(paths).toContain("auth_identity_id")
      }
    })
  })

  describe("accepts legitimate provider-specific fields", () => {
    it("accepts password update", () => {
      const result = UpdateProviderRequest.safeParse({
        password: "new-secure-password",
      })

      expect(result.success).toBe(true)
    })

    it("accepts email update", () => {
      const result = UpdateProviderRequest.safeParse({
        email: "new@example.com",
      })

      expect(result.success).toBe(true)
    })

    it("accepts arbitrary non-reserved provider fields", () => {
      const result = UpdateProviderRequest.safeParse({
        password: "x",
        mfa_token: "123456",
        custom_field: "value",
      })

      expect(result.success).toBe(true)
    })

    it("accepts empty body", () => {
      const result = UpdateProviderRequest.safeParse({})

      expect(result.success).toBe(true)
    })
  })
})
