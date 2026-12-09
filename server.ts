// Static server for the production build: `bun run build && bun run preview`
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./dist/", import.meta.url));
const port = Number(process.env.PORT ?? 4173);
Bun.serve({
  port,
  async fetch(req) {
    let path: string;
    try {
      path = decodeURIComponent(new URL(req.url).pathname);
    } catch {
      return new Response("Bad request", { status: 400 });
    }
    if (path.endsWith("/")) path += "index.html";
    // resolve, then refuse anything that lands outside dist/ (../, ....//, ..\ and the like)
    const full = resolve(root, "." + path);
    if (full.startsWith(resolve(root) + sep)) {
      const file = Bun.file(full);
      if (await file.exists()) return new Response(file);
    }
    return new Response(Bun.file(resolve(root, "index.html")));
  },
});
console.log(`Splashscreen preview → http://localhost:${port}`);
