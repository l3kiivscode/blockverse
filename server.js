
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const { register, login } = require("./auth");
const db = require("./database/db");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json({ limit: "10kb" }));
app.use(express.static("public"));

const players = {};
const sessions = new Map();

// REGISTER
app.post("/api/register", async (req, res) => {
    try {
        const { username, password } = req.body || {};

        if (typeof username !== "string" ||
            typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Enter a username and password."
            });
        }

        const result = await register(username, password);

        if (!result.success) {
            return res.status(400).json(result);
        }

        const token = crypto.randomBytes(32).toString("hex");
        sessions.set(token, result.user.id);

        res.json({
            success: true,
            token,
            user: result.user
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Registration failed."
        });
    }
});

// LOGIN
app.post("/api/login", async (req, res) => {
    try {
        const { username, password } = req.body || {};

        if (typeof username !== "string" ||
            typeof password !== "string") {
            return res.status(400).json({
                success: false,
                message: "Enter a username and password."
            });
        }

        const result = await login(username, password);

        if (!result.success) {
            return res.status(401).json(result);
        }

        const token = crypto.randomBytes(32).toString("hex");
        sessions.set(token, result.user.id);

        res.json({
            success: true,
            token,
            user: result.user
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Login failed."
        });
    }
});

// GET PROFILE
app.get("/api/me", (req, res) => {
    const token = req.headers.authorization?.replace("Bearer ", "");
    const userId = sessions.get(token);

    if (!userId) {
        return res.status(401).json({
            success: false,
            message: "Please log in."
        });
    }

    const user = db.prepare(
        "SELECT id, username, coins, avatar FROM users WHERE id = ?"
    ).get(userId);

    if (!user) {
        sessions.delete(token);
        return res.status(401).json({
            success: false,
            message: "Account not found."
        });
    }

    res.json({
        success: true,
        user: {
            ...user,
            avatar: JSON.parse(user.avatar || "{}")
        }
    });
});

// LOGOUT
app.post("/api/logout", (req, res) => {
    const token = req.headers.authorization?.replace("Bearer ", "");

    if (token) sessions.delete(token);

    res.json({ success: true });
});

// VERIFY LOGIN BEFORE MULTIPLAYER CONNECTION
io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const userId = sessions.get(token);

    if (!userId) {
        return next(new Error("Please log in first."));
    }

    const user = db.prepare(
        "SELECT id, username FROM users WHERE id = ?"
    ).get(userId);

    if (!user) {
        sessions.delete(token);
        return next(new Error("Account not found."));
    }

    socket.data.user = user;
    next();
});

// MULTIPLAYER
io.on("connection", (socket) => {
    const user = socket.data.user;

    console.log("Player connected:", user.username);

    players[socket.id] = {
        id: socket.id,
        username: user.username,
        x: 0,
        y: 0,
        z: 0
    };

    socket.emit("currentPlayers", players);
    socket.broadcast.emit("newPlayer", players[socket.id]);

    socket.on("move", (position) => {
        if (!position) return;

        const { x, y, z } = position;

        if (![x, y, z].every(Number.isFinite)) return;

        if (Math.abs(x) > 500 ||
            Math.abs(y) > 100 ||
            Math.abs(z) > 500) return;

        Object.assign(players[socket.id], { x, y, z });

        socket.broadcast.emit("playerMoved", {
            id: socket.id, x, y, z
        });
    });

    socket.on("disconnect", () => {
        delete players[socket.id];
        io.emit("playerLeft", socket.id);
        console.log("Player disconnected:", user.username);
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log("BLOCKVERSE server running on port " + PORT);
});
