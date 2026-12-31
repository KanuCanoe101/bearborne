// Tiny static server for local play: `bun server.js`
import { resolve, sep } from 'node:path';

const ROOT = resolve(import.meta.dir);
const PORT = Number(process.env.PORT ?? 4173);

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: PORT,
  async fetch(request) {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return new Response('Bad request', { status: 400 });
    }
    if (pathname === '/') pathname = '/index.html';

    // Resolve before checking, so ".." cannot reach files outside the project.
    const filePath = resolve(ROOT, `.${pathname}`);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) {
      return new Response('Forbidden', { status: 403 });
    }

    const file = Bun.file(filePath);
    if (!(await file.exists())) {
      return new Response('Not found', { status: 404 });
    }
    return new Response(file, {
      headers: { 'Cache-Control': 'no-store' }
    });
  }
});

console.log(`Bearborne running at http://127.0.0.1:${server.port}`);
