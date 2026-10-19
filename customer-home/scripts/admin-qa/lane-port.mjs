import net from "node:net";

export async function isPortFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(port, "127.0.0.1");
  });
}

export async function findPort(ports = [3002, 3012], isPortFreeFn = isPortFree) {
  for (const p of ports) {
    if (await isPortFreeFn(p)) return p;
  }
  return null;
}
