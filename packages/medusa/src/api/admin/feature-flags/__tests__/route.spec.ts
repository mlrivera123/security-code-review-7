import * as route from "../route"

// ──────────────────────────────────────────────────────────────────────
// CWE-200: Exposure of Sensitive Information to an Unauthorized Actor
// ──────────────────────────────────────────────────────────────────────
describe("admin/feature-flags/route (authentication required)", () => {
  it("does not opt out of admin authentication", () => {
    // The framework router (packages/core/framework/src/http/router.ts)
    // enforces authenticate("user", [...]) on /admin/* UNLESS the route
    // exports AUTHENTICATE = false. This test ensures that escape hatch
    // is not re-enabled.
    expect((route as any).AUTHENTICATE).not.toBe(false)
  })

  it("does not export AUTHENTICATE at all (default = authenticated)", () => {
    expect("AUTHENTICATE" in route).toBe(false)
  })

  it("exports a GET handler", () => {
    expect(typeof route.GET).toBe("function")
  })
})
