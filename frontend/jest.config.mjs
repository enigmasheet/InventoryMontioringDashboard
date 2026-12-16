import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  // Load next.config.ts and Next.js environment files for the test runtime.
  dir: "./",
});

/** @type {import('jest').Config} */
const config = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    // `server-only` is a build-time guard; server helpers are imported directly in tests.
    "^server-only$": "<rootDir>/test/server-only.ts",
  },
  testPathIgnorePatterns: ["<rootDir>/node_modules/", "<rootDir>/.next/"],
};

export default createJestConfig(config);
