import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** Serves /api/assist in `pnpm dev` and `pnpm preview`, reading keys from .env.local on this machine only. */
type Server = typeof import("./server/assist.js");

function assistant(env: Record<string, string>): Plugin {
  const middleware = (load: () => Promise<Server>): Connect.NextHandleFunction => async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const { handle } = await load();
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 20_000) return void res.writeHead(413).end();
        chunks.push(chunk);
      }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      headers.delete("x-forwarded-for");
      const response = await handle(new Request("http://local/api/assist", { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch {
      res.writeHead(500).end();
    }
  };
  return {
    name: "assistant",
    configureServer(server) {
      server.middlewares.use("/api/assist", middleware(() => server.ssrLoadModule("/server/assist.ts") as Promise<Server>));
    },
    async configurePreviewServer(server) {
      // Preview has no module loader, so borrow a short-lived Vite one.
      const { createServer } = await import("vite");
      const loader = await createServer({ configFile: false, envFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });
      server.middlewares.use("/api/assist", middleware(() => loader.ssrLoadModule("/server/assist.ts") as Promise<Server>));
    },
  };
}

export default defineConfig(({ mode }) => ({
  // Relative base so the built files work from any folder or static host.
  base: "./",
  plugins: [react(), tailwindcss(), assistant({ ...loadEnv(mode, process.cwd(), ""), ...(process.env as Record<string, string>) })],
}));
