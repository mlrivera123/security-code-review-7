import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  adminHeaders,
  createAdminUser,
} from "../../../../helpers/create-admin-user"

jest.setTimeout(30000)

medusaIntegrationTestRunner({
  testSuite: ({ dbConnection, getContainer, api }) => {
    beforeEach(async () => {
      await createAdminUser(dbConnection, adminHeaders, getContainer())
    })

    describe("diagnostics middleware hardening", () => {
      it("does not reflect arbitrary origins for diagnostics preflight requests", async () => {
        const error = await api
          .options("/admin/diagnostics", {
            headers: {
              Origin: "https://evil.example",
              "Access-Control-Request-Method": "GET",
            },
          })
          .catch((e) => e)

        expect(error.response.status).toEqual(403)
        expect(
          error.response.headers["access-control-allow-origin"]
        ).toBeUndefined()
      })

      it("does not include stack traces in error responses", async () => {
        const error = await api
          .get("/admin/diagnostics?url=not-a-url", adminHeaders)
          .catch((e) => e)

        expect(error.response.status).toEqual(400)
        expect(error.response.data.type).toEqual("invalid_data")
        expect(error.response.data.message).toEqual("Invalid url")
        expect(error.response.data.trace).toBeUndefined()
      })
    })
  },
})
