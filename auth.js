const bcrypt = require("bcryptjs");
const db = require("./database/db");

async function register(username, password) {
    username = username.trim();

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        return { success: false, message: "Invalid username." };
    }

    if (password.length < 8 || password.length > 72) {
        return { success: false, message: "Password must be 8-72 characters." };
    }

    const existing = db.prepare(
        "SELECT id FROM users WHERE username = ?"
    ).get(username);

    if (existing) {
        return { success: false, message: "Username already taken." };
    }

    const hash = await bcrypt.hash(password, 12);

    const result = db.prepare(
        "INSERT INTO users (username, password) VALUES (?, ?)"
    ).run(username, hash);

    return {
        success: true,
        user: {
            id: result.lastInsertRowid,
            username,
            coins: 100
        }
    };
}

async function login(username, password) {
    const user = db.prepare(
        "SELECT * FROM users WHERE username = ?"
    ).get(username.trim());

    if (!user || !(await bcrypt.compare(password, user.password))) {
        return { success: false, message: "Incorrect username or password." };
    }

    return {
        success: true,
        user: {
            id: user.id,
            username: user.username,
            coins: user.coins,
            avatar: JSON.parse(user.avatar || "{}")
        }
    };
}

module.exports = { register, login };
