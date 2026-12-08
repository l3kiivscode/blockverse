
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const players = {};

io.on("connection", (socket) => {
    console.log("Player connected:", socket.id);

    players[socket.id] = {
        id: socket.id,
        username: "Player",
        x: 0,
        y: 0,
        z: 0
    };

    socket.emit("currentPlayers", players);
    socket.broadcast.emit("newPlayer", players[socket.id]);

    socket.on("setName", (name) => {
        if (typeof name !== "string") return;
        players[socket.id].username =
            name.trim().slice(0, 20) || "Player";

        io.emit("playerUpdated", players[socket.id]);
    });

    socket.on("move", (position) => {
        if (!position) return;

        const { x, y, z } = position;

        if (![x, y, z].every(
            n => typeof n === "number" && Number.isFinite(n)
        )) return;

        if (Math.abs(x) > 500 ||
            Math.abs(y) > 100 ||
            Math.abs(z) > 500) return;

        Object.assign(players[socket.id], { x, y, z });

        socket.broadcast.emit("playerMoved", {
            id: socket.id,
            x, y, z
        });
    });

    socket.on("disconnect", () => {
        delete players[socket.id];
        io.emit("playerLeft", socket.id);
        console.log("Player disconnected:", socket.id);
    });
});

server.listen(3000, "0.0.0.0", () => {
    console.log("BLOCKVERSE server running!");
    console.log("Open http://localhost:3000");
});
