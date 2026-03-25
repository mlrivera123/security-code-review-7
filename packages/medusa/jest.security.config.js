/**
 * Standalone Jest config for security regression tests.
 * Does not require the full monorepo to be built/installed — uses lightweight
 * mocks for @medusajs/framework/* so the route handlers can be unit-tested
 * in isolation.
 *
 * Run with:  npx jest --config jest.security.config.js
 */
module.exports = {
  testEnvironment: "node",
  rootDir: ".",
  testMatch: [
    "<rootDir>/src/api/admin/diagnostics/__tests__/**/*.spec.ts",
    "<rootDir>/src/api/admin/uploads/__tests__/**/*.spec.ts",
    "<rootDir>/src/api/admin/feature-flags/__tests__/**/*.spec.ts",
    "<rootDir>/src/api/auth/utils/__tests__/**/*.spec.ts",
    "<rootDir>/src/api/auth/session/__tests__/**/*.spec.ts",
    "<rootDir>/src/api/auth/__tests__/**/*.spec.ts",
    "<rootDir>/src/api/__tests__/middlewares.spec.ts",
  ],
  moduleNameMapper: {
    "^@medusajs/framework/zod$": "zod",
    "^@medusajs/framework/utils$":
      "<rootDir>/src/api/__tests__/__mocks__/framework-utils.ts",
    "^@medusajs/framework/http$":
      "<rootDir>/src/api/__tests__/__mocks__/framework-http.ts",
    "^@medusajs/framework/types$":
      "<rootDir>/src/api/__tests__/__mocks__/framework-types.ts",
    "^@medusajs/core-flows$":
      "<rootDir>/src/api/__tests__/__mocks__/core-flows.ts",
    "^../../../feature-flags/rbac$":
      "<rootDir>/src/api/__tests__/__mocks__/rbac-flag.ts",
  },
  transform: {
    "^.+\\.ts$": [
      "ts-jest",
      {
        diagnostics: false,
        tsconfig: { isolatedModules: true, module: "commonjs" },
      },
    ],
  },
  modulePathIgnorePatterns: ["__fixtures__", "dist"],
}
