const { jestConfig } = require("@salesforce/sfdx-lwc-jest/config");

module.exports = {
  ...jestConfig,
  setupFiles: [
    ...(jestConfig.setupFiles ?? []),
    "<rootDir>/test/jest-mocks/browserApis.js"
  ],
  moduleFileExtensions: [...jestConfig.moduleFileExtensions, "css"],
  moduleNameMapper: {
    ...jestConfig.moduleNameMapper,
    "^@salesforce/community/basePath$":
      "<rootDir>/test/jest-mocks/@salesforce/community/basePath.js"
  },
  modulePathIgnorePatterns: ["<rootDir>/.localdevserver"]
};
