const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");

const { register, login } = require("./auth");
const db = require("./database/db");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// ---------- World config (must match public/main.js) ----------
const W = 48, H = 28, MAX_TYPE = 6, REACH = 8;

db.exec(`
CREATE TABLE IF NOT EXISTS blocks (
  x INTEGER NOT NULL, y INTEGER NOT NULL, z INTEGER NOT NULL, type INTEGER NOT NULL,
  PRIMARY KEY (x, y, z)
);`);
const saveBlock = db.prepare(
  "INSERT INTO blocks (x, y, z, type) VALUES (?, ?, ?, ?) " +
  "ON CONFLICT(x, y, z) DO UPDATE SET type = excluded.type"
);
const loadBlocks = db.prepare("SELECT x, y, z, type FROM blocks");

app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));
// serve three.js (ES module build) from node_modules
app.use("/vendor/three", express.static(path.join(__dirname, "node_modules/three/build")));

const players = {};
const sessions = new Map(); // token -> userId

// ---------- Simple rate limit for login/register ----------
const attempts = new Map();
function limiter(req, res, next) {
    const now = Date.now();
    const recent = (attempts.get(req.ip) || []).filter(t => now - t < 60000);
    if (recent.length >= 10) {
        return res.status(429).json({ success: false, message: "Too many attempts. Wait a minute." });
    }
    recent.push(now);
    attempts.set(req.ip, recent);
    next();
}
setInterval(() => {
    const now = Date.now();
    for (const [ip, list] of attempts) {
        const recent = list.filter(t => now - t < 60000);
        recent.length ? attempts.set(ip, recent) : attempts.delete(ip);
    }
}, 60000).unref();

function newSession(userId) {
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, userId);
    return token;
}
const bearer = req => req.headers.authorization?.replace("Bearer ", "");

// ---------- REST API ----------
app.post("/api/register", limiter, async (req, res) => {
    try {
        const { username, password } = req.body || {};
        if (typeof username !== "string" || typeof password !== "string") {
            return res.status(400).json({ success: false, message: "Enter a username and password." });
        }
        const result = await register(username, password);
        if (!result.success) return res.status(400).json(result);
        res.json({ success: true, token: newSession(result.user.id), user: result.user });
    } catch (error) {
        console.error(error);
        const taken = String(error.code || "").startsWith("SQLITE_CONSTRAINT");
        res.status(taken ? 400 : 500).json({
            success: false,
            message: taken ? "Username already taken." : "Registration failed."
        });
    }
});

app.post("/api/login", limiter, async (req, res) => {
    try {
        const { username, password } = req.body || {};
        if (typeof username !== "string" || typeof password !== "string") {
            return res.status(400).json({ success: false, message: "Enter a username and password." });
        }
        const result = await login(username, password);
        if (!result.success) return res.status(401).json(result);
        res.json({ success: true, token: newSession(result.user.id), user: result.user });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Login failed." });
    }
});

app.get("/api/me", (req, res) => {
    const token = bearer(req);
    const userId = sessions.get(token);
    if (!userId) return res.status(401).json({ success: false, message: "Please log in." });

    const user = db.prepare("SELECT id, username, coins, avatar FROM users WHERE id = ?").get(userId);
    if (!user) {
        sessions.delete(token);
        return res.status(401).json({ success: false, message: "Account not found." });
    }
    res.json({ success: true, user: { ...user, avatar: JSON.parse(user.avatar || "{}") } });
});

app.post("/api/logout", (req, res) => {
    const token = bearer(req);
    if (token) sessions.delete(token);
    res.json({ success: true });
});

// ---------- Multiplayer: only logged-in users may connect ----------
io.use((socket, next) => {
    const userId = sessions.get(socket.handshake.auth?.token);
    if (!userId) return next(new Error("unauthorized"));
    const user = db.prepare("SELECT id, username FROM users WHERE id = ?").get(userId);
    if (!user) return next(new Error("unauthorized"));
    socket.data.user = user;
    next();
});

io.on("connection", (socket) => {
    const { username } = socket.data.user;
    console.log("Player connected:", username);

    players[socket.id] = { id: socket.id, username, x: W / 2, y: H, z: W / 2, yaw: 0 };

    socket.emit("init", {
        id: socket.id,
        players,
        edits: loadBlocks.all()
    });
    socket.broadcast.emit("newPlayer", players[socket.id]);

    socket.on("move", (p) => {
        if (!p) return;
        const { x, y, z } = p;
        const yaw = Number.isFinite(p.yaw) ? p.yaw : 0;
        if (![x, y, z].every(Number.isFinite)) return;
        if (x < -1 || z < -1 || x > W + 1 || z > W + 1 || y < -30 || y > H + 30) return;

        Object.assign(players[socket.id], { x, y, z, yaw });
        socket.broadcast.emit("playerMoved", { id: socket.id, x, y, z, yaw });
    });

    // block edits: validated, saved, then broadcast to everyone
    let editCount = 0, editWindow = Date.now();
    socket.on("setBlock", (b) => {
        const now = Date.now();
        if (now - editWindow > 1000) { editWindow = now; editCount = 0; }
        if (++editCount > 15) return;

        if (!b) return;
        const { x, y, z, type } = b;
        if (![x, y, z, type].every(Number.isInteger)) return;
        if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= W) return;
        if (type < 0 || type > MAX_TYPE) return;

        const me = players[socket.id];
        const dist = Math.hypot(x + .5 - me.x, y + .5 - (me.y + 1.6), z + .5 - me.z);
        if (dist > REACH) return;

        saveBlock.run(x, y, z, type);
        io.emit("blockUpdate", { x, y, z, type });
    });

    socket.on("disconnect", () => {
        delete players[socket.id];
        io.emit("playerLeft", socket.id);
        console.log("Player disconnected:", username);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => {
    console.log("BLOCKVERSE server running on port " + PORT);
});
