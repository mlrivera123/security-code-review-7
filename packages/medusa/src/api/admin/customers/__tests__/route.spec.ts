import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PUT } from "../route"

const createResponse = () => {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  }

  return res as any
}

describe("admin customer search route", () => {
  it("passes user input as query parameters instead of interpolating SQL", async () => {
    const raw = jest.fn().mockResolvedValue({
      rows: [{ id: "cus_123", email: "match@example.com" }],
    })
    const res = createResponse()

    await PUT(
      {
        validatedBody: {
          q: "match@example.com' OR 1=1 --",
        },
        scope: {
          resolve: jest.fn((token) => {
            if (token === ContainerRegistrationKeys.PG_CONNECTION) {
              return { raw }
            }

            return undefined
          }),
        },
      } as any,
      res
    )

    expect(raw).toHaveBeenCalledWith(
      expect.stringContaining("WHERE email ILIKE ? OR first_name ILIKE ?"),
      ["%match@example.com' OR 1=1 --%", "%match@example.com' OR 1=1 --%"]
    )
    expect(res.json).toHaveBeenCalledWith({
      customers: [{ id: "cus_123", email: "match@example.com" }],
    })
  })
})
