import { getAuthContextFromJwtToken } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { validateToken } from "../validate-token"

jest.mock("@medusajs/framework/http", () => ({
  getAuthContextFromJwtToken: jest.fn(),
}))

const mockedGetAuthContextFromJwtToken = jest.mocked(getAuthContextFromJwtToken)

describe("validateToken", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("rejects tokens issued for a different auth provider", async () => {
    mockedGetAuthContextFromJwtToken.mockReturnValue({
      entity_id: "user@example.com",
      actor_type: "user",
      provider: "emailpass",
    } as any)

    const listProviderIdentities = jest.fn()
    const resolve = jest.fn((token) => {
      if (token === ContainerRegistrationKeys.CONFIG_MODULE) {
        return {
          projectConfig: {
            http: {
              jwtSecret: "test-secret",
            },
          },
        }
      }

      if (token === Modules.AUTH) {
        return {
          listProviderIdentities,
        }
      }

      return undefined
    })

    const req = {
      params: {
        actor_type: "user",
        auth_provider: "phonepass",
      },
      headers: {
        authorization: "Bearer token",
      },
      scope: { resolve },
    } as any

    const next = jest.fn()

    await validateToken()(req, {} as any, next)

    expect(listProviderIdentities).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Invalid token",
        type: "unauthorized",
      })
    )
  })

  it("accepts tokens issued for the matching provider", async () => {
    mockedGetAuthContextFromJwtToken.mockReturnValue({
      entity_id: "user@example.com",
      actor_type: "user",
      provider: "emailpass",
    } as any)

    const providerIdentity = {
      auth_identity_id: "auth_123",
      entity_id: "user_123",
      user_metadata: { locale: "en" },
    }

    const resolve = jest.fn((token) => {
      if (token === ContainerRegistrationKeys.CONFIG_MODULE) {
        return {
          projectConfig: {
            http: {
              jwtSecret: "test-secret",
            },
          },
        }
      }

      if (token === Modules.AUTH) {
        return {
          listProviderIdentities: jest
            .fn()
            .mockResolvedValue([providerIdentity]),
        }
      }

      return undefined
    })

    const req = {
      params: {
        actor_type: "user",
        auth_provider: "emailpass",
      },
      headers: {
        authorization: "Bearer token",
      },
      scope: { resolve },
    } as any

    const next = jest.fn()

    await validateToken()(req, {} as any, next)

    expect(req.auth_context).toEqual({
      actor_type: "user",
      auth_identity_id: "auth_123",
      actor_id: "user_123",
      app_metadata: {},
      user_metadata: { locale: "en" },
    })
    expect(next).toHaveBeenCalledWith()
  })
})
