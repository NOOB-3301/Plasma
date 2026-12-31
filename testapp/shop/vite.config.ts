import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { createApi } from "./server/api.mjs";

// The API runs inside the dev server, so that `vite` alone is the whole app.
const api: Plugin = { name: "shop-api", configureServer(server) { server.middlewares.use(createApi()); } };
export default defineConfig({ plugins: [react(), tailwind(), api], server: { host: "127.0.0.1", port: 4180 }, build: { chunkSizeWarningLimit: 900 } });
