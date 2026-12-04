import { defineConfig } from "eslint/config";
import { sldsCssPlugin } from "@salesforce-ux/eslint-plugin-slds";

export default defineConfig([
  {
    plugins: {
      ...sldsCssPlugin()
    },
    extends: ["@salesforce-ux/slds/recommended"],
    rules: {
      "@salesforce-ux/slds/no-slds-class-overrides": "warn",
      "@salesforce-ux/slds/no-deprecated-classes-slds2": "error",
      "@salesforce-ux/slds/lwc-token-to-slds-hook": "off",
      "@salesforce-ux/slds/enforce-sds-to-slds-hooks": "off",
      "@salesforce-ux/slds/no-sldshook-fallback-for-lwctoken": "warn",
      "@salesforce-ux/slds/no-unsupported-hooks-slds2": "off",
      "@salesforce-ux/slds/no-slds-var-without-fallback": "warn",
      "@salesforce-ux/slds/no-slds-namespace-for-custom-hooks": "warn",
      "@salesforce-ux/slds/enforce-component-hook-naming-convention": "error",
      "@salesforce-ux/slds/no-slds-private-var": "warn",
      "@salesforce-ux/slds/no-hardcoded-values-slds2": "off",
      "@salesforce-ux/slds/reduce-annotations": "warn",
      "@salesforce-ux/slds/enforce-bem-usage": "error",
      "@salesforce-ux/slds/modal-close-button-issue": "error"
    }
  }
]);
