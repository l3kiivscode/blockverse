
let socket = null;
let currentUsername = "Guest";
let currentUser = null;

const $ = id => document.getElementById(id);

function login() {
    $("modal").style.display = "flex";
    $("message").textContent = "";
}

function closeModal() {
    $("modal").style.display = "none";
}

function updateProfile(user) {
    currentUser = user;
    currentUsername = user.username;

    $("profileName").textContent = user.username;
    $("profileCoins").textContent = "🪙 " + user.coins + " Coins";
    $("coinBalance").textContent = "🪙 " + user.coins;

    if (typeof io === "function") {
        if (!socket) socket = io();
        socket.emit("setName", user.username);
    }
}

async function enter(mode) {
    const username = $("username").value.trim();
    const password = $("password").value;
    const message = $("message");

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        message.textContent = "Username must be 3-20 letters, numbers or underscores.";
        return;
    }

    if (password.length < 8) {
        message.textContent = "Password must contain at least 8 characters.";
        return;
    }

    message.textContent = "Please wait...";

    try {
        const response = await fetch("/api/" + mode, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            message.textContent = data.message || "Something went wrong.";
            return;
        }

        localStorage.setItem("blockverseToken", data.token);

        updateProfile(data.user);
        closeModal();

        $("password").value = "";

    } catch (error) {
        message.textContent = "Cannot connect to BLOCKVERSE server.";
        console.error(error);
    }
}

async function loadProfile() {
    const token = localStorage.getItem("blockverseToken");

    if (!token) return;

    try {
        const response = await fetch("/api/me", {
            headers: {
                "Authorization": "Bearer " + token
            }
        });

        if (!response.ok) {
            localStorage.removeItem("blockverseToken");
            return;
        }

        const data = await response.json();

        if (data.success) {
            updateProfile(data.user);
        }
    } catch (error) {
        console.error("Profile loading failed:", error);
    }
}

async function logout() {
    const token = localStorage.getItem("blockverseToken");

    try {
        await fetch("/api/logout", {
            method: "POST",
            headers: {
                "Authorization": "Bearer " + token
            }
        });
    } catch (error) {
        console.error(error);
    }

    localStorage.removeItem("blockverseToken");
    currentUsername = "Guest";
    currentUser = null;

    $("profileName").textContent = "Guest";
    $("profileCoins").textContent = "🪙 100 Coins";
    $("coinBalance").textContent = "🪙 100";

    if (socket) {
        socket.disconnect();
        socket = null;
    }
}

function play(gameName) {
    const availableGames = ["Block City", "Obby World"];

    if (!availableGames.includes(gameName)) {
        alert(gameName + " is coming soon!");
        return;
    }

    localStorage.setItem("blockverseSelectedGame", gameName);
    window.location.href = "game.html";
}

const search = $("search");

if (search) {
    search.addEventListener("input", function() {
        const query = this.value.toLowerCase();

        document.querySelectorAll(".game").forEach(game => {
            game.style.display =
                game.textContent.toLowerCase().includes(query)
                    ? ""
                    : "none";
        });
    });
}

loadProfile();
