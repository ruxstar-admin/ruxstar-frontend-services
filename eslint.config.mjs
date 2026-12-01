import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [".next/**", "out/**", "build/**", "next-env.d.ts", "lib/api/schema.d.ts"],
  },
  {
    // React Compiler rules from eslint-plugin-react-hooks. They flag existing data-loading and
    // render-time patterns across about 15 screens. Kept as warnings so they stay visible; fix them
    // screen by screen rather than in one risky sweep.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/globals": "warn",
    },
  },
];

export default eslintConfig;
