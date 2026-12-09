
import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

// BLOCKVERSE 3D ENGINE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 150);

const camera = new THREE.PerspectiveCamera(
    70, window.innerWidth / window.innerHeight, 0.1, 500
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// LIGHTING
scene.add(new THREE.HemisphereLight(0xffffff, 0x557755, 2));

const sunlight = new THREE.DirectionalLight(0xffffff, 2);
sunlight.position.set(20, 40, 20);
sunlight.castShadow = true;
scene.add(sunlight);

// MATERIALS
const grass = new THREE.MeshStandardMaterial({ color: 0x42a64b });
const skin = new THREE.MeshStandardMaterial({ color: 0xffc99c });
const black = new THREE.MeshStandardMaterial({ color: 0x252525 });

// WORLD
const ground = new THREE.Mesh(
    new THREE.BoxGeometry(120, 1, 120),
    grass
);
ground.position.y = -0.5;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(120, 60, 0xffffff, 0x398c40);
grid.position.y = 0.01;
scene.add(grid);

// AVATAR
function createAvatar(color = 0x2878ff) {
    const avatar = new THREE.Group();

    function part(x, y, z, sx, sy, sz, material) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(sx, sy, sz),
            material
        );
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        avatar.add(mesh);
        return mesh;
    }

    const shirt = new THREE.MeshStandardMaterial({ color });

    part(0, 1.5, 0, 0.9, 1, 0.5, shirt);
    part(0, 2.35, 0, 0.65, 0.65, 0.65, skin);
    part(-0.65, 1.5, 0, 0.3, 1, 0.35, skin);
    part(0.65, 1.5, 0, 0.3, 1, 0.35, skin);
    part(-0.25, 0.5, 0, 0.35, 1, 0.4, black);
    part(0.25, 0.5, 0, 0.35, 1, 0.4, black);

    return { avatar };
}

// LOCAL PLAYER
const local = createAvatar(0x8058ff);
scene.add(local.avatar);

let velocityY = 0;
let grounded = true;

// CHECKPOINTS
const checkpointPositions = [
    { x: 0, z: -12 },
    { x: 15, z: -28 },
    { x: -15, z: -44 }
];

let currentCheckpoint = 0;
const checkpointMeshes = [];

checkpointPositions.forEach((position, index) => {
    const material = new THREE.MeshStandardMaterial({
        color: index === 0 ? 0x00ff88 : 0xffcc00,
        emissive: index === 0 ? 0x004422 : 0x332200
    });

    const pad = new THREE.Mesh(
        new THREE.BoxGeometry(4, 0.25, 4),
        material
    );

    pad.position.set(position.x, 0.13, position.z);
    pad.castShadow = true;
    scene.add(pad);
    checkpointMeshes.push(pad);
});

function activateCheckpoint(index) {
    if (index <= currentCheckpoint) return;

    currentCheckpoint = index;

    checkpointMeshes.forEach((pad, i) => {
        pad.material.color.set(
            i <= currentCheckpoint ? 0x00ff88 : 0xffcc00
        );
        pad.material.emissive.set(
            i <= currentCheckpoint ? 0x004422 : 0x332200
        );
    });

    const status = document.getElementById("status");
    status.textContent = "Checkpoint " + (index + 1) + " saved!";
}

function respawn() {
    const position = checkpointPositions[currentCheckpoint];

    local.avatar.position.set(position.x, 0, position.z);
    velocityY = 0;
    grounded = true;
}

// REMOTE PLAYERS
const remotePlayers = {};

function addRemote(data) {
    if (!data || data.id === socket.id || remotePlayers[data.id]) return;

    const model = createAvatar(0xffa52b);
    scene.add(model.avatar);

    remotePlayers[data.id] = {
        ...model,
        username: data.username || "Player"
    };

    moveRemote(data);
}

function moveRemote(data) {
    const player = remotePlayers[data.id];
    if (!player) return;

    player.avatar.position.set(data.x, data.y, data.z);
    player.username = data.username || player.username;
}

function removeRemote(id) {
    const player = remotePlayers[id];
    if (!player) return;

    scene.remove(player.avatar);
    delete remotePlayers[id];
}

// MULTIPLAYER
const socket = io();

const status = document.getElementById("status");
const playerCount = document.getElementById("players");

socket.on("connect", () => {
    status.textContent = "Online!";
    const name = prompt("Choose your username:", "Player");
    socket.emit("setName", (name || "Player").slice(0, 20));
});

socket.on("disconnect", () => {
    status.textContent = "Disconnected";
});

socket.on("connect_error", () => {
    status.textContent = "Connection error";
});

socket.on("currentPlayers", players => {
    Object.values(players).forEach(addRemote);
    updateCount();
});

socket.on("newPlayer", addRemote);
socket.on("playerMoved", moveRemote);

socket.on("playerUpdated", data => {
    if (remotePlayers[data.id]) {
        remotePlayers[data.id].username = data.username;
    }
});

socket.on("playerLeft", id => {
    removeRemote(id);
    updateCount();
});

function updateCount() {
    playerCount.textContent =
        "Players: " + (1 + Object.keys(remotePlayers).length);
}

// CONTROLS
const keys = {};

window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;

    if (e.code === "Space") e.preventDefault();
});

window.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
});

// GAME LOOP
let frame = 0;

function animate() {
    requestAnimationFrame(animate);

    const speed = 0.13;

    if (keys.w) local.avatar.position.z -= speed;
    if (keys.s) local.avatar.position.z += speed;
    if (keys.a) local.avatar.position.x -= speed;
    if (keys.d) local.avatar.position.x += speed;

    if (keys[" "] && grounded) {
        velocityY = 0.23;
        grounded = false;
    }

    local.avatar.position.y += velocityY;
    velocityY -= 0.009;

    if (local.avatar.position.y <= 0) {
        local.avatar.position.y = 0;
        velocityY = 0;
        grounded = true;
    }

    // CHECKPOINT DETECTION
    checkpointPositions.forEach((position, index) => {
        const dx = local.avatar.position.x - position.x;
        const dz = local.avatar.position.z - position.z;

        if (Math.abs(dx) < 2 && Math.abs(dz) < 2) {
            activateCheckpoint(index);
        }
    });

    // FALL AND RESPAWN
    if (local.avatar.position.y < -10) {
        respawn();
    }

    local.avatar.position.x = Math.max(-55,
        Math.min(55, local.avatar.position.x));
    local.avatar.position.z = Math.max(-55,
        Math.min(55, local.avatar.position.z));

    camera.position.set(
        local.avatar.position.x,
        local.avatar.position.y + 5,
        local.avatar.position.z + 9
    );

    camera.lookAt(
        local.avatar.position.x,
        local.avatar.position.y + 1,
        local.avatar.position.z
    );

    // SEND POSITION TO SERVER
    frame++;

    if (frame % 3 === 0 && socket.connected) {
        socket.emit("move", {
            x: local.avatar.position.x,
            y: local.avatar.position.y,
            z: local.avatar.position.z
        });
    }

    updateCount();
    renderer.render(scene, camera);
}

animate();

// RESIZE
window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
