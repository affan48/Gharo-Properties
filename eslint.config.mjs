import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Three.js scene code mutates GPU-side objects (materials, uniforms, cameras) imperatively
    // inside useFrame/effects by design; the React Compiler immutability rule does not model this.
    files: ["src/components/three/**/*.tsx", "src/components/connectivity/ConnectivityCanvas.tsx", "src/components/about/ApproachCanvas.tsx"],
    rules: { "react-hooks/immutability": "off" },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "scripts/**", "public/maplibre/**"]),
]);
