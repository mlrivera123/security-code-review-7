import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import path from "path"

jest.setTimeout(100000)

medusaIntegrationTestRunner({
  medusaConfigFile: path.join(
    __dirname,
    "../../../__fixtures__/auth-provider-association"
  ),
  testSuite: ({ api }) => {
    describe("GET /auth/:actor_type/:auth_provider/callback", () => {
      it("rejects providers that are not allowed for the actor type", async () => {
        const error = await api
          .get("/auth/user/github/callback")
          .catch((e) => e)

        expect(error.response.status).toEqual(400)
        expect(error.response.data.message).toContain(
          "The actor type user is not allowed to use the auth provider github"
        )
      })
    })
  },
})
