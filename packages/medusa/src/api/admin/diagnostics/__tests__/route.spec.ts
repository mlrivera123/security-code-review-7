jest.mock("node:dns/promises", () => ({
  lookup: jest.fn(),
}))

import { GET, PATCH, POST } from "../route"

const dns = jest.requireMock("node:dns/promises") as {
  lookup: jest.Mock
}

const createResponse = () => {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  }

  return res as any
}

describe("admin diagnostics routes", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(global as any).fetch = jest.fn()
  })

  it("rejects private network targets for metadata fetches", async () => {
    dns.lookup.mockResolvedValue([{ address: "127.0.0.1", family: 4 }])

    await expect(
      GET(
        {
          query: { url: "http://internal.example" },
        } as any,
        createResponse()
      )
    ).rejects.toEqual(
      expect.objectContaining({
        message:
          "Private, loopback, and link-local network targets are not allowed",
      })
    )

    expect(global.fetch).not.toHaveBeenCalled()
  })

  it("fetches public metadata with redirect handling disabled", async () => {
    dns.lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }])
    ;(global.fetch as jest.Mock).mockResolvedValue({
      status: 200,
      text: jest.fn().mockResolvedValue("<html><title>Example</title></html>"),
    })

    const res = createResponse()

    await GET(
      {
        query: { url: "https://example.com" },
      } as any,
      res
    )

    expect(global.fetch).toHaveBeenCalledWith(
      "https://example.com/",
      expect.objectContaining({
        redirect: "error",
        signal: expect.any(Object),
      })
    )
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({
      url: "https://example.com/",
      title: "Example",
      statusCode: 200,
    })
  })

  it("rejects invalid ports before attempting a socket connection", async () => {
    dns.lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }])

    await expect(
      POST(
        {
          body: { host: "example.com", port: "443; nc -e /bin/sh" },
        } as any,
        createResponse()
      )
    ).rejects.toEqual(
      expect.objectContaining({
        message: "Invalid port",
      })
    )
  })

  it("rejects non-JSON config payloads", async () => {
    await expect(
      PATCH(
        {
          body: { config: "process.exit(1)" },
        } as any,
        createResponse()
      )
    ).rejects.toEqual(
      expect.objectContaining({
        message: "config must be valid JSON",
      })
    )
  })

  it("accepts JSON object config payloads", async () => {
    const res = createResponse()

    await PATCH(
      {
        body: { config: '{"feature":true,"name":"safe"}' },
      } as any,
      res
    )

    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({
      imported: true,
      keys: ["feature", "name"],
    })
  })
})
