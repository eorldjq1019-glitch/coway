import net from "node:net";
import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createFaultProxy, validateMode } from "./fault-proxy.mjs";

describe("ds.lane.faultProxy", () => {
  let echoServer;
  let echoPort;

  beforeAll(async () => {
    echoServer = net.createServer((sock) => sock.pipe(sock));
    await new Promise((resolve) => echoServer.listen(0, "127.0.0.1", resolve));
    echoPort = echoServer.address().port;
  });

  afterAll(async () => {
    await new Promise((resolve) => echoServer.close(resolve));
  });

  function sendAndRecv(port, data, timeoutMs = 2000) {
    return new Promise((resolve, reject) => {
      const sock = net.createConnection({ host: "127.0.0.1", port });
      const chunks = [];
      const timer = setTimeout(() => {
        sock.destroy();
        reject(new Error("ETIMEDOUT"));
      }, timeoutMs);

      sock.on("data", (c) => chunks.push(c));
      sock.on("end", () => {
        clearTimeout(timer);
        resolve(Buffer.concat(chunks));
      });
      sock.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      if (data) sock.write(data);
      sock.end();
    });
  }

  it("passes data in pass mode and handles 0-byte connection", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort });
    try {
      const resp = await sendAndRecv(proxy.port, Buffer.from("hello world"));
      expect(resp.toString()).toBe("hello world");

      const emptyResp = await sendAndRecv(proxy.port, Buffer.alloc(0));
      expect(emptyResp.length).toBe(0);
    } finally {
      await proxy.close();
      await proxy.close(); // test idempotent close
    }
  });

  it("handles 1MB payload integrity and bi-directional concurrent transfer", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort });
    try {
      const payload = crypto.randomBytes(1024 * 1024);
      const expectedHash = crypto.createHash("sha256").update(payload).digest("hex");
      const resp = await sendAndRecv(proxy.port, payload, 5000);
      const actualHash = crypto.createHash("sha256").update(resp).digest("hex");
      expect(actualHash).toBe(expectedHash);
    } finally {
      await proxy.close();
    }
  });

  it("hang mode queues bytes and drains on resume to pass", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort, initialMode: "hang" });
    try {
      const sock = net.createConnection({ host: "127.0.0.1", port: proxy.port });
      const chunks = [];
      sock.on("data", (c) => chunks.push(c));

      sock.write("queued-message");
      await new Promise((r) => setTimeout(r, 150));
      expect(chunks.length).toBe(0);

      proxy.setMode("pass");
      await new Promise((r) => setTimeout(r, 150));
      expect(Buffer.concat(chunks).toString()).toBe("queued-message");
      sock.end();
    } finally {
      await proxy.close();
    }
  });

  it("reset mode triggers ECONNRESET", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort, initialMode: "reset" });
    try {
      await expect(sendAndRecv(proxy.port, Buffer.from("fail"))).rejects.toThrow();
    } finally {
      await proxy.close();
    }
  });

  it("delay mode delays all chunks", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort, initialMode: "delay:100" });
    try {
      const start = Date.now();
      const resp = await sendAndRecv(proxy.port, Buffer.from("delay-test"));
      const elapsed = Date.now() - start;
      expect(resp.toString()).toBe("delay-test");
      expect(elapsed).toBeGreaterThanOrEqual(80);
    } finally {
      await proxy.close();
    }
  });

  it("cut mode gracefully ends active and new connections", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort, initialMode: "cut" });
    try {
      const resp = await sendAndRecv(proxy.port, Buffer.from("cut-test"));
      expect(resp.length).toBe(0);
    } finally {
      await proxy.close();
    }
  });

  it("switches mode while connection is open (pass -> hang -> pass, pass -> reset)", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort });
    try {
      const sock = net.createConnection({ host: "127.0.0.1", port: proxy.port });
      const chunks = [];
      sock.on("data", (c) => chunks.push(c));

      sock.write("chunk1-");
      await new Promise((r) => setTimeout(r, 60));
      expect(Buffer.concat(chunks).toString()).toBe("chunk1-");

      proxy.setMode("hang");
      sock.write("chunk2-");
      await new Promise((r) => setTimeout(r, 60));
      expect(Buffer.concat(chunks).toString()).toBe("chunk1-");

      proxy.setMode("pass");
      await new Promise((r) => setTimeout(r, 60));
      expect(Buffer.concat(chunks).toString()).toBe("chunk1-chunk2-");

      proxy.setMode("reset");
      await new Promise((r) => setTimeout(r, 60));
      expect(sock.destroyed).toBe(true);
    } finally {
      await proxy.close();
    }
  });

  it("handles 50 concurrent connections", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort });
    try {
      const tasks = Array.from({ length: 50 }, (_, i) =>
        sendAndRecv(proxy.port, Buffer.from(`conn-${i}`))
      );
      const results = await Promise.all(tasks);
      results.forEach((buf, i) => expect(buf.toString()).toBe(`conn-${i}`));
    } finally {
      await proxy.close();
    }
  });

  it("validates mode boundaries and rejects invalid inputs without altering mode", async () => {
    const proxy = await createFaultProxy({ targetPort: echoPort, initialMode: "pass" });
    try {
      const invalid = [
        "delay:-1", "delay:NaN", "delay:Infinity", "delay:abc", "delay:",
        "delay:1.5", "delay:1e3", "delay:0x10", "delay: 5", "delay:５",
        "delay:60001", "delay:999999999999", "delay:00005", "DELAY:5",
        "unknown", "", null, undefined, 5, {},
      ];
      for (const bad of invalid) {
        expect(() => proxy.setMode(bad)).toThrow();
        expect(proxy.getMode()).toBe("pass");
      }

      proxy.setMode("delay:0");
      expect(proxy.getMode()).toBe("delay:0");
      proxy.setMode("delay:60000");
      expect(proxy.getMode()).toBe("delay:60000");
      proxy.setMode("pass");
    } finally {
      await proxy.close();
    }
  });
});
