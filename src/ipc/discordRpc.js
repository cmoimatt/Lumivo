// ── Discord Rich Presence (zero-dependency IPC client) ────────────────────────
// Talks directly to the local Discord client through native node net/fs
//
// Protocol summary (see discord/discord-rpc docs):
//   Frame = uint32LE opcode + uint32LE payloadLength + JSON payload (utf8)
//   Opcodes: 0 HANDSHAKE, 1 FRAME, 2 CLOSE
//
// Debugging: start the app with DISCORD_RPC_DEBUG=1 to log every step.

const net = require("net");
const path = require("path");

const CLIENT_ID = "1586350301982630029"; // application Discord « Lumivo »

// Discord accepts about 5 presence updates per 20 s, so one every 4 s is safe.
// The first update after a quiet period goes out immediately (leading edge);
// later ones are coalesced and only the latest state is sent (trailing edge).
const MIN_SEND_INTERVAL_MS = 4000;
// Reconnect backoff: quick at first (Discord may simply still be starting),
// then settles at the max delay.
const RECONNECT_DELAYS_MS = [1500, 3000, 5000, 10000];
// A seek/drift smaller than this is not worth an update.
const TIMESTAMP_TOLERANCE_S = 3;

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2 };

const DEBUG = !!process.env.DISCORD_RPC_DEBUG;
function debug(...args) {
  if (DEBUG) console.log("[discord-rpc]", ...args);
}

function candidatePipePaths() {
  if (process.platform === "win32") {
    return Array.from({ length: 10 }, (_, i) => `\\\\.\\pipe\\discord-ipc-${i}`);
  }
  const base =
    process.env.XDG_RUNTIME_DIR ||
    process.env.TMPDIR ||
    process.env.TMP ||
    process.env.TEMP ||
    "/tmp";
  const dirs = [
    base,
    // Vesktop (flatpak): Flatpak maps the sandbox's xdg-run/discord-ipc-0 here on the host
    path.join(base, ".flatpak/dev.vencord.Vesktop/xdg-run"),
    path.join(base, "app/com.discordapp.Discord"), // Discord (flatpak)
    path.join(base, "snap.discord"), // Discord (snap)
  ];
  const paths = [];
  for (const dir of dirs) {
    for (let i = 0; i < 10; i++) paths.push(path.join(dir, `discord-ipc-${i}`));
  }
  return paths;
}

function makeNonce() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

function encodeFrame(op, obj) {
  const payload = Buffer.from(JSON.stringify(obj), "utf8");
  const header = Buffer.alloc(8);
  header.writeUInt32LE(op, 0);
  header.writeUInt32LE(payload.length, 4);
  return Buffer.concat([header, payload]);
}

// ── Module state ───────────────────────────────────────────────────────────
let enabled = false;
let socket = null;
let ready = false;
let recvBuffer = Buffer.alloc(0);
let reconnectTimer = null;
let reconnectAttempt = 0;

let pendingActivity = undefined; // undefined = nothing queued yet
let hasPending = false;
let lastSentAt = 0;
let flushTimer = null;
let lastActivity = undefined; // last activity requested by the renderer
let lastSentActivity = undefined; // last activity actually written to Discord

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function clearFlushTimer() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}

function scheduleReconnect() {
  if (!enabled || reconnectTimer) return;
  const delay =
    RECONNECT_DELAYS_MS[Math.min(reconnectAttempt, RECONNECT_DELAYS_MS.length - 1)];
  reconnectAttempt++;
  debug(`no connection, retrying in ${delay} ms`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (enabled) connect();
  }, delay);
}

function teardownSocket() {
  ready = false;
  recvBuffer = Buffer.alloc(0);
  if (socket) {
    socket.removeAllListeners();
    socket.destroy();
    socket = null;
  }
}

function onSocketDown() {
  debug("socket closed or errored");
  teardownSocket();
  scheduleReconnect();
}

function handleFrame(op, obj) {
  debug("received frame", op, obj && obj.cmd, obj && obj.evt);
  if (op === OP.FRAME && obj && obj.cmd === "DISPATCH" && obj.evt === "READY") {
    ready = true;
    reconnectAttempt = 0;
    // After a reconnect, re-announce the last known activity right away.
    if (!hasPending && lastActivity !== undefined) {
      pendingActivity = lastActivity;
      hasPending = true;
      lastSentAt = 0;
    }
    flush();
  }
}

function onData(chunk) {
  recvBuffer = Buffer.concat([recvBuffer, chunk]);
  while (recvBuffer.length >= 8) {
    const op = recvBuffer.readUInt32LE(0);
    const len = recvBuffer.readUInt32LE(4);
    if (recvBuffer.length < 8 + len) break;
    const payload = recvBuffer.subarray(8, 8 + len);
    recvBuffer = recvBuffer.subarray(8 + len);
    try {
      handleFrame(op, JSON.parse(payload.toString("utf8")));
    } catch (err) {
      debug("failed to parse frame", err && err.message);
    }
  }
}

function tryPaths(paths, index) {
  if (!enabled || index >= paths.length) {
    scheduleReconnect();
    return;
  }
  const target = paths[index];
  debug("trying", target);
  const sock = net.createConnection(target);
  let settled = false;

  // err is the socket error (e.g. ENOENT, ECONNREFUSED, EACCES) or undefined on timeout
  const failNext = (err) => {
    if (settled) return;
    settled = true;
    // Only log paths that exist but fail, plain ENOENT would flood the log
    if (!err || err.code !== "ENOENT") {
      debug("failed", target, err && err.code ? err.code : "timeout");
    }
    clearTimeout(timeout);
    sock.removeAllListeners();
    sock.destroy();
    tryPaths(paths, index + 1);
  };

  const timeout = setTimeout(failNext, 1000);

  sock.once("connect", () => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    debug("connected to", target);
    socket = sock;
    socket.on("data", onData);
    socket.on("close", onSocketDown);
    socket.on("error", onSocketDown);
    socket.write(encodeFrame(OP.HANDSHAKE, { v: 1, client_id: CLIENT_ID }));
  });
  sock.once("error", failNext);
}

function connect() {
  if (!enabled || socket) return;
  clearReconnectTimer();
  tryPaths(candidatePipePaths(), 0);
}

function doSend() {
  if (!hasPending || !socket || !ready) return;
  const activity = pendingActivity;
  hasPending = false;
  lastSentAt = Date.now();
  lastSentActivity = activity === undefined ? null : activity;
  debug("sending SET_ACTIVITY", activity ? "(activity)" : "(clear)");
  try {
    socket.write(
      encodeFrame(OP.FRAME, {
        cmd: "SET_ACTIVITY",
        args: { pid: process.pid, activity: activity || null },
        nonce: makeNonce(),
      }),
    );
  } catch {
    onSocketDown();
  }
}

function flush() {
  if (!hasPending || !socket || !ready) return;
  clearFlushTimer();
  const elapsed = Date.now() - lastSentAt;
  if (elapsed >= MIN_SEND_INTERVAL_MS) {
    doSend();
  } else {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flush();
    }, MIN_SEND_INTERVAL_MS - elapsed);
  }
}

// ── Public API ────────────────────────────────────────────────────────────

function setEnabled(next) {
  next = !!next;
  if (next === enabled) return;
  enabled = next;
  if (enabled) {
    connect();
  } else {
    clearReconnectTimer();
    clearFlushTimer();
    hasPending = false;
    pendingActivity = undefined;
    lastActivity = undefined;
    lastSentActivity = undefined;
    reconnectAttempt = 0;
    teardownSocket();
  }
}

/** activity: null clears presence, otherwise a Discord activity payload. */
function sameActivity(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const strip = (x) => {
    const { timestamps, ...rest } = x;
    return JSON.stringify(rest);
  };
  if (strip(a) !== strip(b)) return false;
  const ta = a.timestamps || null;
  const tb = b.timestamps || null;
  if (!ta && !tb) return true;
  if (!ta || !tb) return false;
  // Same media, same play/pause state: only resend if the position really moved
  // (seek) and not for the small jitter between two progress samples.
  const dStart = Math.abs((ta.start || 0) - (tb.start || 0));
  const dEnd = Math.abs((ta.end || 0) - (tb.end || 0));
  return dStart <= TIMESTAMP_TOLERANCE_S && dEnd <= TIMESTAMP_TOLERANCE_S;
}

function updateActivity(activity) {
  if (!enabled) return;
  const next = activity || null;
  lastActivity = next;
  // Nothing new compared to what Discord already shows (or is about to show).
  const reference = hasPending ? pendingActivity : lastSentActivity;
  if (reference !== undefined && sameActivity(reference, next)) return;
  pendingActivity = next;
  hasPending = true;
  flush();
}

function shutdown() {
  clearReconnectTimer();
  clearFlushTimer();
  teardownSocket();
}

function register(ipcMain) {
  ipcMain.handle("discord-rpc-set-enabled", (_e, next) => {
    setEnabled(next);
  });
  ipcMain.handle("discord-rpc-update-activity", (_e, activity) => {
    updateActivity(activity);
  });
}

module.exports = { register, setEnabled, updateActivity, shutdown };
