
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

// BLOCKVERSE 3D WORLD
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 65, 190);

const camera = new THREE.PerspectiveCamera(
    70, innerWidth / innerHeight, 0.1, 500
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// LIGHTING
scene.add(new THREE.HemisphereLight(0xffffff, 0x668855, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-30, 60, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// MATERIALS
const mat = color => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85
});

const grass = mat(0x48a84c);
const darkGrass = mat(0x32833b);
const wood = mat(0x86502d);
const gold = mat(0xffd52a);

const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x29eaff,
    metalness: 0.4,
    roughness: 0.2,
    emissive: 0x087b99
});

const platforms = [];

// BLOCK CREATOR
function block(x, y, z, w, h, d, material, solid = true) {
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        material
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (solid) {
        platforms.push({
            x, y: y + h / 2, z, w, h, d
        });
    }

    return mesh;
}

// MAIN ISLAND
block(0, -1, 0, 100, 2, 100, grass);
block(0, -2.2, 0, 103, 1, 103, darkGrass);

// HILLS
for (let i = 0; i < 22; i++) {
    const x = (Math.random() - 0.5) * 85;
    const z = (Math.random() - 0.5) * 85;

    if (Math.abs(x) < 12 && Math.abs(z) < 12) continue;

    const hill = new THREE.Mesh(
        new THREE.ConeGeometry(4 + Math.random() * 6, 5 + Math.random() * 9, 5),
        darkGrass
    );

    hill.position.set(x, 1, z);
    hill.castShadow = true;
    scene.add(hill);
}

// TREES
function tree(x, z) {
    block(x, 2, z, 1.1, 5, 1.1, mat(0x86502d), false);

    const leaves = new THREE.Mesh(
        new THREE.BoxGeometry(4, 4, 4),
        mat(0x168c48)
    );

    leaves.position.set(x, 5.5, z);
    leaves.castShadow = true;
    scene.add(leaves);
}

for (let i = 0; i < 45; i++) {
    const x = (Math.random() - 0.5) * 90;
    const z = (Math.random() - 0.5) * 90;

    if (Math.abs(x) < 13 && Math.abs(z) < 13) continue;

    tree(x, z);
}

// HOUSES
function house(x, z, color) {
    block(x, 2, z, 8, 5, 7, mat(color), false);
    block(x, 5.5, z, 9, 2, 8, mat(0x993e32), false);
    block(x, 1, z + 3.6, 1.5, 3, 0.2, mat(0x86502d), false);
}

house(-20, -15, 0xf1c27d);
house(23, 18, 0x9bb7e8);
house(25, -22, 0xe8a2a2);

// OBBY PLATFORMS
const obby = [
    [0, 1.5, -13, 7, 1, 7],
    [0, 3.5, -23, 6, 1, 6],
    [8, 5.5, -30, 6, 1, 6],
    [17, 7.5, -35, 6, 1, 6],
    [25, 9.5, -28, 7, 1, 7],
    [25, 12, -16, 6, 1, 6],
    [15, 14, -10, 6, 1, 6],
    [5, 16, -5, 7, 1, 7]
];

obby.forEach(p => block(...p, mat(0x8a68df)));

// CHECKPOINTS
const checkpoints = [
    { x: 0, z: 8, spawnY: 0, label: "Start" },
    { x: 17, z: -35, spawnY: 8, label: "Sky" },
    { x: 5, z: -5, spawnY: 16.5, label: "Summit" }
];

const checkpointPads = [];

checkpoints.forEach(c => {
    const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 1.8, 0.25, 24),
        gold
    );

    pad.position.set(c.x, c.spawnY + 0.15, c.z);
    scene.add(pad);
    checkpointPads.push(pad);
});

// CRYSTALS
const crystals = [];

for (let i = 0; i < 25; i++) {
    const x = (Math.random() - 0.5) * 75;
    const z = (Math.random() - 0.5) * 75;

    if (Math.abs(x) < 10 && Math.abs(z) < 10) continue;

    const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.8),
        crystalMat
    );

    crystal.position.set(x, 1.5, z);
    crystal.castShadow = true;
    scene.add(crystal);
    crystals.push(crystal);
}

// CHARACTER CREATOR
function makePlayer(color = 0x3478ff) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const skin = mat(0xffc58c);
    const shirt = mat(color);
    const pants = mat(0x263a70);

    function part(w, h, d, material, x, y, z, parent = body) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );

        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);

        return mesh;
    }

    part(1.2, 1.4, 0.65, shirt, 0, 1.6, 0);
    part(0.85, 0.85, 0.85, skin, 0, 2.75, 0);
    part(0.9, 0.18, 0.9, mat(0x382516), 0, 3.18, 0);

    const arms = [];
    const legs = [];

    for (const side of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(side * 0.82, 2.1, 0);
        body.add(arm);

        part(0.38, 1.15, 0.4, shirt, 0, -0.48, 0, arm);
        arms.push(arm);

        const leg = new THREE.Group();
        leg.position.set(side * 0.34, 0.9, 0);
        body.add(leg);

        part(0.48, 1, 0.5, pants, 0, -0.45, 0, leg);
        legs.push(leg);
    }

    return { root, body, arms, legs };
}

// LOCAL PLAYER
const me = makePlayer();
scene.add(me.root);
me.root.position.set(0, 0, 8);

// MULTIPLAYER
const socket = io();
const remote = {};

function makeName(text) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#172033";
    ctx.globalAlpha = 0.85;
    ctx.fillRect(5, 5, 246, 54);

    ctx.globalAlpha = 1;
    ctx.fillStyle = "white";
    ctx.font = "bold 25px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text.slice(0, 18), 128, 41);

    const texture = new THREE.CanvasTexture(canvas);

    const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: texture,
            transparent: true
        })
    );

    sprite.scale.set(3, 0.75, 1);
    return sprite;
}

function addRemote(p) {
    if (!p || p.id === socket.id || remote[p.id]) return;

    const model = makePlayer(0xff8a32);
    scene.add(model.root);

    const label = makeName(p.username || "Player");
    label.position.y = 4;
    model.root.add(label);

    model.root.position.set(p.x, p.y, p.z);
    remote[p.id] = model;

    updateCount();
}

socket.on("connect", () => {
    const name = prompt("Choose your username:", "Player");
    socket.emit("setName", (name || "Player").slice(0, 20));
});

socket.on("currentPlayers", players => {
    Object.values(players).forEach(addRemote);
    updateCount();
});

socket.on("newPlayer", p => {
    addRemote(p);
});

socket.on("playerMoved", p => {
    if (remote[p.id]) {
        remote[p.id].root.position.set(p.x, p.y, p.z);
    }
});

socket.on("playerUpdated", p => {
    if (!remote[p.id]) return;

    const old = remote[p.id].root.children.find(o => o.isSprite);
    if (old) remote[p.id].root.remove(old);

    const label = makeName(p.username || "Player");
    label.position.y = 4;
    remote[p.id].root.add(label);
});

socket.on("playerLeft", id => {
    if (remote[id]) {
        scene.remove(remote[id].root);
        delete remote[id];
    }

    updateCount();
});

function updateCount() {
    document.getElementById("playerCount").textContent =
        Object.keys(remote).length + 1;
}

// GAME STATE
let score = 0;
let checkpoint = 0;
let vertical = 0;
let onGround = true;

let yaw = 0;
let pitch = 0.2;
let locked = false;
let frame = 0;
let tick = 0;
let messageTimer = 0;

const keys = {};

function say(text) {
    document.getElementById("message").textContent = text;
    messageTimer = 150;
}

function activateCheckpoint(index) {
    if (index <= checkpoint) return;

    checkpoint = index;

    document.getElementById("checkpoint").textContent =
        checkpoints[index].label;

    checkpointPads.forEach((pad, i) => {
        pad.material = mat(i <= checkpoint ? 0x00ff88 : 0xffd52a);
    });

    say("Checkpoint reached!");
}

function respawn() {
    const c = checkpoints[checkpoint];

    me.root.position.set(c.x, c.spawnY, c.z);
    vertical = 0;
    onGround = true;

    say("Respawned at " + c.label);
}

// START BUTTON
document.getElementById("startButton").onclick = () => {
    document.getElementById("start").style.display = "none";
    renderer.domElement.requestPointerLock();
};

// MOUSE CAMERA
renderer.domElement.addEventListener("click", () => {
    if (document.getElementById("start").style.display === "none") {
        renderer.domElement.requestPointerLock();
    }
});

document.addEventListener("pointerlockchange", () => {
    locked = document.pointerLockElement === renderer.domElement;
});

document.addEventListener("mousemove", e => {
    if (!locked) return;

    yaw -= e.movementX * 0.002;
    pitch = Math.max(-0.15, Math.min(0.8, pitch + e.movementY * 0.002));
});

// KEYBOARD
document.addEventListener("keydown", e => {
    keys[e.code] = true;

    if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) {
        e.preventDefault();
    }
});

document.addEventListener("keyup", e => {
    keys[e.code] = false;
});

// PLATFORM COLLISION
function topAt(x, z) {
    let top = -100;

    for (const p of platforms) {
        if (
            Math.abs(x - p.x) < p.w / 2 + 0.35 &&
            Math.abs(z - p.z) < p.d / 2 + 0.35
        ) {
            top = Math.max(top, p.y);
        }
    }

    return top;
}

// MAIN GAME LOOP
function animate() {
    requestAnimationFrame(animate);

    tick += 0.016;

    const forward = new THREE.Vector3(
        -Math.sin(yaw), 0, -Math.cos(yaw)
    );

    const right = new THREE.Vector3(
        Math.cos(yaw), 0, -Math.sin(yaw)
    );

    const move = new THREE.Vector3();

    if (keys.KeyW || keys.ArrowUp) move.add(forward);
    if (keys.KeyS || keys.ArrowDown) move.sub(forward);
    if (keys.KeyD || keys.ArrowRight) move.add(right);
    if (keys.KeyA || keys.ArrowLeft) move.sub(right);

    const moving = move.lengthSq() > 0;

    if (moving) move.normalize();

    const speed =
        keys.ShiftLeft || keys.ShiftRight ? 0.22 : 0.13;

    me.root.position.x += move.x * speed;
    me.root.position.z += move.z * speed;

    me.root.position.x = THREE.MathUtils.clamp(
        me.root.position.x, -48, 48
    );

    me.root.position.z = THREE.MathUtils.clamp(
        me.root.position.z, -48, 48
    );

    if (moving) {
        me.root.rotation.y = Math.atan2(-move.x, -move.z);
    }

    if (keys.Space && onGround) {
        vertical = 0.27;
        onGround = false;
    }

    vertical -= 0.012;
    me.root.position.y += vertical;

    const floor = topAt(me.root.position.x, me.root.position.z);

    if (me.root.position.y <= floor && vertical <= 0) {
        me.root.position.y = floor;
        vertical = 0;
        onGround = true;
    }

    // CHECKPOINT DETECTION
    checkpoints.forEach((c, i) => {
        const dx = me.root.position.x - c.x;
        const dz = me.root.position.z - c.z;
        const dy = me.root.position.y - c.spawnY;

        if (
            Math.abs(dx) < 3 &&
            Math.abs(dz) < 3 &&
            Math.abs(dy) < 3 &&
            i > checkpoint
        ) {
            activateCheckpoint(i);
        }
    });

    // FALLING
    if (me.root.position.y < -15) {
        respawn();
    }

    // CHARACTER ANIMATION
    const swing = moving ? Math.sin(tick * 12) * 0.65 : 0;

    me.legs[0].rotation.x = swing;
    me.legs[1].rotation.x = -swing;
    me.arms[0].rotation.x = -swing * 0.8;
    me.arms[1].rotation.x = swing * 0.8;

    me.body.position.y =
        onGround && moving ? Math.abs(Math.sin(tick * 12)) * 0.08 : 0;

    // CRYSTAL COLLECTION
    for (let i = crystals.length - 1; i >= 0; i--) {
        const c = crystals[i];

        c.rotation.y += 0.035;
        c.rotation.x += 0.012;
        c.position.y = 1.5 + Math.sin(tick * 2 + i) * 0.18;

        const playerCenter = me.root.position.clone().add(
            new THREE.Vector3(0, 1, 0)
        );

        if (c.position.distanceTo(playerCenter) < 1.7) {
            scene.remove(c);
            crystals.splice(i, 1);

            score++;

            document.getElementById("score").textContent = score;
            say("+1 CRYSTAL!");
        }
    }

    // CAMERA
    const target = me.root.position.clone().add(
        new THREE.Vector3(0, 2.1, 0)
    );

    const offset = new THREE.Vector3(0, 2.5, 7);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

    camera.position.lerp(target.clone().add(offset), 0.12);
    camera.lookAt(target);

    // MULTIPLAYER POSITION SYNC
    if (++frame % 3 === 0 && socket.connected) {
        socket.emit("move", {
            x: me.root.position.x,
            y: me.root.position.y,
            z: me.root.position.z
        });
    }

    if (messageTimer > 0 && --messageTimer === 0) {
        document.getElementById("message").textContent = "";
    }

    renderer.render(scene, camera);
}

animate();

// RESIZE
addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
});
