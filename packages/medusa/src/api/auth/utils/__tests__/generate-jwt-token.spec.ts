import jwt from "jsonwebtoken"
import { refreshSessionToken } from "../generate-jwt-token"

describe("auth/utils/generate-jwt-token", () => {
  // ──────────────────────────────────────────────────────────────────────
  // CWE-798: Hardcoded Credentials
  // ──────────────────────────────────────────────────────────────────────
  describe("refreshSessionToken — hardcoded secret removed", () => {
    it("throws when no secret is configured", () => {
      const token = jwt.sign({ actor_id: "u_1" }, "anything")

      expect(() => refreshSessionToken(token, undefined as any)).toThrow(
        /JWT secret is not configured/
      )
    })

    it("throws when secret is empty string", () => {
      const token = jwt.sign({ actor_id: "u_1" }, "anything")

      expect(() => refreshSessionToken(token, "")).toThrow(
        /JWT secret is not configured/
      )
    })

    it("rejects token signed with the old hardcoded default secret", () => {
      const legacyDefault = "medusa_jwt_secret_default_2024"
      const forged = jwt.sign(
        { actor_id: "admin", actor_type: "user" },
        legacyDefault
      )

      expect(() =>
        refreshSessionToken(forged, "real-configured-secret")
      ).toThrow()
    })
  })

  // ──────────────────────────────────────────────────────────────────────
  // CWE-347: Improper Verification of Cryptographic Signature
  // ──────────────────────────────────────────────────────────────────────
  describe("refreshSessionToken — algorithm confusion protection", () => {
    const secret = "test-secret-key-for-regression-tests"

    it("rejects token with alg=none", () => {
      // Manually construct an unsigned token
      const header = Buffer.from(
        JSON.stringify({ alg: "none", typ: "JWT" })
      ).toString("base64url")
      const payload = Buffer.from(
        JSON.stringify({
          actor_id: "admin_123",
          actor_type: "user",
          auth_identity_id: "auth_1",
        })
      ).toString("base64url")
      const noneToken = `${header}.${payload}.`

      expect(() => refreshSessionToken(noneToken, secret)).toThrow()
    })

    it("rejects token with alg=HS512 when only HS256 is pinned", () => {
      const token = jwt.sign(
        { actor_id: "u_1", actor_type: "user", auth_identity_id: "a_1" },
        secret,
        { algorithm: "HS512" }
      )

      expect(() => refreshSessionToken(token, secret)).toThrow()
    })

    it("rejects token signed with wrong secret", () => {
      const token = jwt.sign(
        { actor_id: "u_1", actor_type: "user", auth_identity_id: "a_1" },
        "attacker-key",
        { algorithm: "HS256" }
      )

      expect(() => refreshSessionToken(token, secret)).toThrow()
    })

    it("accepts and refreshes a valid HS256 token", () => {
      const token = jwt.sign(
        { actor_id: "u_1", actor_type: "user", auth_identity_id: "a_1" },
        secret,
        { algorithm: "HS256" }
      )

      const refreshed = refreshSessionToken(token, secret)
      const decoded = jwt.verify(refreshed, secret, {
        algorithms: ["HS256"],
      }) as jwt.JwtPayload

      expect(decoded.actor_id).toBe("u_1")
      expect(decoded.actor_type).toBe("user")
      expect(decoded.auth_identity_id).toBe("a_1")
    })

    it("output token is always HS256 regardless of input header claims", () => {
      const token = jwt.sign(
        { actor_id: "u_1", actor_type: "user", auth_identity_id: "a_1" },
        secret,
        { algorithm: "HS256" }
      )

      const refreshed = refreshSessionToken(token, secret)
      const header = JSON.parse(
        Buffer.from(refreshed.split(".")[0], "base64url").toString()
      )

      expect(header.alg).toBe("HS256")
    })
  })
})
