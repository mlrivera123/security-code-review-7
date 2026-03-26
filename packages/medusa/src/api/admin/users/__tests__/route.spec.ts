import { DELETE } from "../route"

const createResponse = () => {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  }

  return res as any
}

describe("admin user access-code verification", () => {
  it("rejects expired codes and clears stored verification metadata", async () => {
    const updateUsers = jest.fn().mockResolvedValue(undefined)
    const listUsers = jest.fn().mockResolvedValue([
      {
        metadata: {
          access_code_hash:
            "0f343b0931126a20f133d67c2b018a3b0a6f0f8b8f5b9b2b9df6d0f8b4c64b23",
          access_code_expires_at: new Date(Date.now() - 1000).toISOString(),
          other: "value",
        },
      },
    ])

    await expect(
      DELETE(
        {
          validatedBody: {
            user_id: "user_123",
            token: "ANYTOKEN",
          },
          scope: {
            resolve: jest.fn().mockReturnValue({
              listUsers,
              updateUsers,
            }),
          },
        } as any,
        createResponse()
      )
    ).rejects.toEqual(
      expect.objectContaining({
        message: "Invalid token",
      })
    )

    expect(updateUsers).toHaveBeenCalledWith([
      {
        id: "user_123",
        metadata: {
          other: "value",
        },
      },
    ])
  })
})
