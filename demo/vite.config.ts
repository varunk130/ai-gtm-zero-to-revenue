import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The sample data, the recording and the agents live one folder up, so the page always shows the real files.
export default defineConfig({ base: "./", plugins: [react()], server: { fs: { allow: [".."] } }, build: { chunkSizeWarningLimit: 1200 }, test: { include: ["tests/**/*.test.ts"] } });
