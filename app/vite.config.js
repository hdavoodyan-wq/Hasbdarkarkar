import { defineConfig } from "vite";
export default defineConfig({
  root: "www",
  build: { outDir: "../dist", emptyOutDir: true },
  server: {
    port: 3000,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: [
      "cc9c7fb26a9c81918eb4d790c81184d8--3000--preview.chatgpt.site",
    ],
  },
});
