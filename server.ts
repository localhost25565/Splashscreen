// Static server for the production build: `bun run build && bun run preview`
const root = new URL("./dist/", import.meta.url).pathname;
const port = Number(process.env.PORT ?? 4173);
Bun.serve({
  port,
  async fetch(req) {
    let path = decodeURIComponent(new URL(req.url).pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = Bun.file(root + path.replace(/^\/+/, "").replace(/\.\.\//g, ""));
    if (await file.exists()) return new Response(file);
    return new Response(Bun.file(root + "index.html"));
  },
});
console.log(`Splashscreen preview → http://localhost:${port}`);
