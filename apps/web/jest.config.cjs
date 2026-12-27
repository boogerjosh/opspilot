const nextJest = require("next/jest");

const createJestConfig = nextJest({
  dir: "./",
});

/** @type {import('jest').Config} */
const customJestConfig = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^lucide-react$": "<rootDir>/src/test-utils/lucideMock.tsx",
  },
  testPathIgnorePatterns: ["<rootDir>/.next/", "<rootDir>/e2e/"],
};

module.exports = createJestConfig(customJestConfig);
