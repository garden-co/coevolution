// One long-lived process: the web app (Next.js), the shared data (Jazz, on disk),
// and the world, which runs forever and streams to browsers at /world.
import { createServer, type IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { parse } from "node:url";
import next from "next";
import { WebSocketServer } from "ws";
import { jazz } from "./jazz.server";
import { startWorld } from "./server/world-host";
import { app } from "./jazz.generated";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);

const web = next({ dev, dir: process.cwd() });
const handle = web.getRequestHandler();
await web.prepare();
await jazz.ready();

const server = createServer((req, res) => {
  if (req.url?.startsWith(jazz.basePath)) return jazz.nodeHandler(req, res);
  if (req.url === "/healthz") return res.end("ok");
  // The suggestion box, as JSON: public, like everything else people write here.
  if (req.url === "/api/suggestions") {
    jazz.db
      .all(app.suggestions.select("text", "author", "gap", "$createdAt").orderBy("$createdAt", "desc").limit(200))
      .then((rows) => {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(rows));
      })
      .catch((e) => {
        res.statusCode = 500;
        res.end(String(e));
      });
    return;
  }
  handle(req, res, parse(req.url ?? "/", true));
});

const host = startWorld();
const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });
// The world's sockets go to the world alone. Next adds its own upgrade listener on
// its first request and would close them, so take them before anyone else sees them.
const emit = server.emit;
server.emit = function (this: typeof server, event: string, ...args: unknown[]) {
  if (event === "upgrade") {
    const [req, socket, head] = args as [IncomingMessage, Duplex, Buffer];
    if (req.url?.startsWith("/world")) {
      wss.handleUpgrade(req, socket, head, (ws) => host.accept(ws));
      return true;
    }
  }
  return emit.call(this, event, ...args);
} as typeof server.emit;
await jazz.attach(server);

server.listen(port, () => console.log(`coevolution: http://localhost:${port}`));
