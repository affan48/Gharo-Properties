// Copies the self-contained MapLibre worker to /public so it can be served at a stable URL.
import fs from "node:fs";
fs.mkdirSync("public/maplibre", { recursive: true });
fs.copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre/maplibre-gl-worker.mjs");
console.log("maplibre worker copied");
