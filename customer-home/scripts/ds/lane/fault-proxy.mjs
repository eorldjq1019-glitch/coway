import net from "node:net";

export const DELAY_MAX_MS = 60000;

export function validateMode(mode) {
  if (typeof mode !== "string") {
    throw new Error(`Mode must be a string, got ${typeof mode}`);
  }
  if (mode === "pass" || mode === "hang" || mode === "reset" || mode === "cut") {
    return mode;
  }
  const match = mode.match(/^delay:(0|[1-9]\d{0,4})$/);
  if (!match) {
    throw new Error(`Invalid mode: ${mode}`);
  }
  const ms = parseInt(match[1], 10);
  if (ms < 0 || ms > DELAY_MAX_MS) {
    throw new Error(`Delay out of range (0-${DELAY_MAX_MS}): ${ms}`);
  }
  return mode;
}

function createPipe(target, getMode, getDelay, onDrained) {
  let queue = [];
  let timer = null;

  function schedule() {
    if (timer || queue.length === 0) return;
    const delay = Math.max(0, queue[0].at - Date.now());
    timer = setTimeout(() => {
      timer = null;
      while (queue.length > 0 && queue[0].at <= Date.now() + 1) {
        const item = queue.shift();
        if (target.destroyed) break;
        if (item.type === "data") target.write(item.chunk);
        else if (item.type === "end") target.end();
      }
      if (queue.length > 0 && !target.destroyed) {
        schedule();
      } else if (onDrained) {
        onDrained();
      }
    }, delay);
  }

  return {
    pushData(chunk) {
      const mode = getMode();
      if (mode === "hang") {
        queue.push({ type: "data", chunk });
      } else if (mode.startsWith("delay:")) {
        queue.push({ type: "data", chunk, at: Date.now() + getDelay() });
        schedule();
      } else if (!target.destroyed) {
        target.write(chunk);
      }
    },
    pushEnd() {
      const mode = getMode();
      if (mode === "hang") {
        queue.push({ type: "end" });
      } else if (mode.startsWith("delay:")) {
        queue.push({ type: "end", at: Date.now() + getDelay() });
        schedule();
      } else if (!target.destroyed) {
        target.end();
      }
    },
    drain() {
      while (queue.length > 0) {
        const item = queue.shift();
        if (target.destroyed) break;
        if (item.type === "data") target.write(item.chunk);
        else if (item.type === "end") target.end();
      }
      if (onDrained) onDrained();
    },
    clear() {
      if (timer) { clearTimeout(timer); timer = null; }
      queue = [];
    },
    isEmpty: () => queue.length === 0 && !timer,
  };
}

export async function createFaultProxy({ targetPort, targetHost = "127.0.0.1", initialMode = "pass" }) {
  let mode = validateMode(initialMode);
  let closed = false;
  const sessions = new Set();
  const allSockets = new Set();

  function getDelay() {
    return mode.startsWith("delay:") ? parseInt(mode.slice(6), 10) : 0;
  }

  const server = net.createServer({ allowHalfOpen: true }, (clientSocket) => {
    allSockets.add(clientSocket);
    clientSocket.on("close", () => allSockets.delete(clientSocket));

    if (mode === "cut") {
      clientSocket.end();
      return;
    }

    const upstreamSocket = net.createConnection({ host: targetHost, port: targetPort, allowHalfOpen: true });
    allSockets.add(upstreamSocket);
    upstreamSocket.on("close", () => allSockets.delete(upstreamSocket));

    let session;
    const checkDone = () => {
      if (session && session.fwdPipe.isEmpty() && session.bwdPipe.isEmpty() && clientSocket.closed && upstreamSocket.closed) {
        sessions.delete(session);
      }
    };

    const fwdPipe = createPipe(upstreamSocket, () => mode, getDelay, checkDone);
    const bwdPipe = createPipe(clientSocket, () => mode, getDelay, checkDone);

    session = {
      client: clientSocket,
      upstream: upstreamSocket,
      fwdPipe,
      bwdPipe,
      destroy(err) {
        fwdPipe.clear();
        bwdPipe.clear();
        if (!clientSocket.destroyed) clientSocket.destroy(err);
        if (!upstreamSocket.destroyed) upstreamSocket.destroy(err);
        sessions.delete(this);
      },
      end() {
        if (!clientSocket.destroyed) clientSocket.end();
        if (!upstreamSocket.destroyed) upstreamSocket.end();
      },
    };
    sessions.add(session);

    clientSocket.on("data", (c) => {
      if (mode === "reset") session.destroy(new Error("ECONNRESET"));
      else if (mode === "cut") session.end();
      else fwdPipe.pushData(c);
    });
    upstreamSocket.on("data", (c) => {
      if (mode === "reset") session.destroy(new Error("ECONNRESET"));
      else if (mode === "cut") session.end();
      else bwdPipe.pushData(c);
    });

    clientSocket.on("end", () => fwdPipe.pushEnd());
    upstreamSocket.on("end", () => bwdPipe.pushEnd());

    clientSocket.on("close", checkDone);
    upstreamSocket.on("close", checkDone);
    clientSocket.on("error", () => session.destroy());
    upstreamSocket.on("error", () => session.destroy());

    if (mode === "reset") {
      session.destroy(new Error("ECONNRESET"));
    }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;

  function setMode(newMode) {
    const validated = validateMode(newMode);
    const prevMode = mode;
    mode = validated;

    if (mode === "reset") {
      for (const s of Array.from(sessions)) s.destroy(new Error("ECONNRESET"));
    } else if (mode === "cut") {
      for (const s of Array.from(sessions)) s.end();
    } else if (prevMode === "hang" && (mode === "pass" || mode.startsWith("delay:"))) {
      for (const s of Array.from(sessions)) {
        s.fwdPipe.drain();
        s.bwdPipe.drain();
      }
    }
  }

  async function close() {
    if (closed) return;
    closed = true;
    for (const s of Array.from(sessions)) s.destroy();
    for (const sock of Array.from(allSockets)) {
      if (!sock.destroyed) sock.destroy();
    }
    sessions.clear();
    allSockets.clear();
    await new Promise((resolve) => server.close(resolve));
  }

  return { server, port, getMode: () => mode, setMode, close };
}
