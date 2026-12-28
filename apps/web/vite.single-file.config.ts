import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { inlineIntoPage } from "./src/single-file";

/** Leaves one page in the bundle, with every script, style and font inside it. */
function singleFile(): Plugin {
  return {
    name: "single-file",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const files = new Map<string, string>();
        for (const [name, file] of Object.entries(bundle)) {
          files.set(name, file.type === "chunk" ? file.code : String(file.source));
          delete bundle[name];
        }
        this.emitFile({ type: "asset", fileName: "single-file.html", source: inlineIntoPage(files) });
      },
    },
  };
}

// The page the Worker sends to browsers that cannot make a second request to Cloudflare:
// see "Smart TV meno recenti" in docs/architettura.md. Runs after the normal build, into the same folder.
export default defineConfig({
  plugins: [react(), singleFile()],
  publicDir: false,
  build: {
    target: ["chrome69", "safari14"],
    emptyOutDir: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 3000,
    rollupOptions: { output: { codeSplitting: false } },
  },
});
