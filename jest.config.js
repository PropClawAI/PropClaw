'use strict';

/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.test.json',
        diagnostics: { ignoreCodes: [151002] },
      },
    ],
  },
  testMatch: ['**/*.test.ts'],
  moduleNameMapper: {
    // Strip .js extension so CommonJS resolution works for TS source files
    '^(\\.{1,2}/.*)\\.js$': '$1',
    // Workspace package aliases for tests
    '^@propclaw/enterprise-pack/(.*)$': '<rootDir>/packages/enterprise-pack/src/$1',
    '^@propclaw/enterprise-pack$': '<rootDir>/packages/enterprise-pack/src/index',
  },
  collectCoverageFrom: ['packages/*/src/**/*.ts', '!packages/*/src/**/*.d.ts'],
  coverageDirectory: 'coverage',
};
