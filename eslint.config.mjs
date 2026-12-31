import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Official convention: underscore-prefixed names mark "omit this
      // sensitive field" destructuring (e.g. publicAssessment strips
      // _acceptedAnswers / _referenceSolution) and intentionally unused
      // params. Warn-free by design.
      "@typescript-eslint/no-unused-vars": [
        "error",
        { varsIgnorePattern: "^_", argsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["app/**/opengraph-image.*", "app/**/twitter-image.*"],
    rules: {
      // ImageResponse (next/og) requires standard <img> elements; next/image is not supported.
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Self-hosted monaco AMD build, synced from node_modules by
    // scripts/sync-monaco.mjs — vendored third-party code, not ours.
    "public/vs/**",
    // The backend has its own Python quality gates. Its virtualenv and generated
    // third-party assets are outside this frontend lint boundary.
    "backend/**",
    ".pytest_cache/**",
    ".pytest_cache",
    // Workspace AI agent skills & companion scripts are outside the app lint boundary.
    ".agents/**",
  ]),
]);

export default eslintConfig;
