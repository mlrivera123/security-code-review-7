jest.mock("fs", () => ({
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  writeFileSync: jest.fn(),
}))

import { GET, PUT } from "../route"

const fs = jest.requireMock("fs") as {
  existsSync: jest.Mock
  mkdirSync: jest.Mock
  writeFileSync: jest.Mock
}

const createResponse = () => {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
    sendFile: jest.fn().mockReturnThis(),
  }

  return res as any
}

describe("admin upload routes", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("rejects traversal attempts when downloading files", async () => {
    await expect(
      GET(
        {
          query: { path: "../../etc/passwd" },
        } as any,
        createResponse()
      )
    ).rejects.toEqual(
      expect.objectContaining({
        message: "Invalid file path",
      })
    )
  })

  it("downloads files from the uploads directory", async () => {
    fs.existsSync.mockReturnValue(true)
    const res = createResponse()

    await GET(
      {
        query: { path: "images/test.png" },
      } as any,
      res
    )

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Disposition",
      'attachment; filename="test.png"'
    )
    expect(res.sendFile).toHaveBeenCalledWith(
      expect.stringContaining("/uploads/images/test.png")
    )
  })

  it("rejects raw uploads with path-like filenames", async () => {
    await expect(
      PUT(
        {
          file: {
            originalname: "../secret.txt",
            buffer: Buffer.from("secret"),
          },
        } as any,
        createResponse()
      )
    ).rejects.toEqual(
      expect.objectContaining({
        message: "Invalid filename",
      })
    )
  })

  it("stores raw uploads under the controlled directory", async () => {
    const res = createResponse()

    await PUT(
      {
        file: {
          originalname: "safe.txt",
          buffer: Buffer.from("payload"),
        },
      } as any,
      res
    )

    expect(fs.mkdirSync).toHaveBeenCalledWith(
      expect.stringContaining("/uploads/raw"),
      { recursive: true }
    )
    expect(fs.writeFileSync).toHaveBeenCalledWith(
      expect.stringContaining("/uploads/raw/safe.txt"),
      expect.any(Buffer)
    )
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ filename: "safe.txt" })
    )
  })
})
