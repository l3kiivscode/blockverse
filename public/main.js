
let socket = null;
let currentUsername = "Guest";

function login() {
    document.getElementById("modal").style.display = "flex";
}

function closeModal() {
    document.getElementById("modal").style.display = "none";
}

function enter() {
    const input = document.getElementById("username");
    const message = document.getElementById("message");
    const name = input.value.trim();

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(name)) {
        message.textContent = "Use 3-20 letters, numbers or underscores.";
        return;
    }

    currentUsername = name;

    localStorage.setItem("blockverseUsername", name);

    if (typeof io === "function") {
        if (!socket) socket = io();

        socket.emit("setName", name);
    }

    closeModal();
    alert("Welcome to BLOCKVERSE, " + name + "!");
}

function play(gameName) {
    window.location.href = "game.html";
}

document.getElementById("search").addEventListener("input", function() {
    const query = this.value.toLowerCase();

    document.querySelectorAll(".game").forEach(game => {
        game.style.display =
            game.textContent.toLowerCase().includes(query) ? "" : "none";
    });
});
