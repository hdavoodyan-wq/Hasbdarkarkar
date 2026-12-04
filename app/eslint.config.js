import js from "@eslint/js";
import globals from "globals";
export default [
  { ignores: ["dist/**", "android/**", "test-results/**", "node_modules/**"] },
  js.configs.recommended,
  {
    files: ["www/**/*.js", "tests/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  { files: ["*.config.js"], languageOptions: { globals: globals.node } },
];
