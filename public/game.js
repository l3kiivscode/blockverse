
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

// ==================== BLOCKVERSE ====================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bcff0);
scene.fog = new THREE.Fog(0x9bcff0, 75, 210);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 400);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

// Keep the game canvas behind the interface.
renderer.domElement.style.position = "fixed";
renderer.domElement.style.inset = "0";
renderer.domElement.style.zIndex = "0";

// ==================== LIGHTING ====================
scene.add(new THREE.HemisphereLight(0xd9edff, 0x526344, 2));

const sun = new THREE.DirectionalLight(0xfff1d5, 2.5);
sun.position.set(-35, 65, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -65;
sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65;
sun.shadow.camera.bottom = -65;
scene.add(sun);

// ==================== MATERIALS ====================
const material = (color, roughness = 0.85, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

const grass = material(0x65a957);
const darkGrass = material(0x477d43);
const dirt = material(0x866044);
const stone = material(0x777e82);
const wood = material(0x805333);
const leaf = material(0x286c3d);
const leafLight = material(0x3c914d);
const gold = material(0xffd34e, 0.35, 0.2);

const crystalMaterial = new THREE.MeshStandardMaterial({
    color: 0x32eaff,
    emissive: 0x087b99,
    emissiveIntensity: 1.1,
    metalness: 0.35,
    roughness: 0.2
});

// ==================== WORLD HELPERS ====================
const platforms = [];

function block(x, y, z, w, h, d, mat, solid = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (solid) {
        platforms.push({ x, y: y + h / 2, z, w, h, d });
    }
    return mesh;
}

function sphere(x, y, z, radius, mat) {
    const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 12, 10),
        mat
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
}

// ==================== ISLAND ====================
block(0, -1, 0, 100, 2, 100, grass);
block(0, -2.2, 0, 104, 1, 104, dirt);

// Rocky island edges
for (let i = 0; i < 18; i++) {
    const angle = i / 18 * Math.PI * 2;
    const x = Math.cos(angle) * 49;
    const z = Math.sin(angle) * 49;

    const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(4 + Math.random() * 2, 0),
        stone
    );
    rock.position.set(x, -2.5, z);
    rock.scale.y = 0.8;
    rock.castShadow = true;
    scene.add(rock);
}

// Small hills
for (let i = 0; i < 18; i++) {
    const x = (Math.random() - 0.5) * 82;
    const z = (Math.random() - 0.5) * 82;
    if (Math.abs(x) < 14 && Math.abs(z) < 14) continue;

    const hill = new THREE.Mesh(
        new THREE.SphereGeometry(1, 12, 8),
        darkGrass
    );
    const size = 3 + Math.random() * 5;
    hill.scale.set(size, size * 0.45, size);
    hill.position.set(x, -0.7, z);
    scene.add(hill);
}

// Roads
const roadMaterial = material(0x777b80);
const roadLine = material(0xe9dfb4);

block(0, 0.025, 0, 7, 0.05, 75, roadMaterial, false);
block(0, 0.06, 0, 0.18, 0.04, 75, roadLine, false);

// ==================== TREES ====================
function tree(x, z, scale = 1) {
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35 * scale, 0.5 * scale, 3 * scale, 8),
        wood
    );
    trunk.position.set(x, 1.5 * scale, z);
    trunk.castShadow = true;
    scene.add(trunk);

    for (let i = 0; i < 3; i++) {
        const crown = new THREE.Mesh(
            new THREE.SphereGeometry((2.1 - i * 0.25) * scale, 10, 8),
            i === 1 ? leafLight : leaf
        );
        crown.position.set(x, (3 + i * 0.9) * scale, z);
        crown.castShadow = true;
        scene.add(crown);
    }
}

for (let i = 0; i < 48; i++) {
    const x = (Math.random() - 0.5) * 88;
    const z = (Math.random() - 0.5) * 88;

    if (Math.abs(x) < 14 && Math.abs(z) < 14) continue;
    if (Math.abs(z) < 5) continue;

    tree(x, z, 0.8 + Math.random() * 0.5);
}

// ==================== HOUSES ====================
function house(x, z, wallColor) {
    const wall = material(wallColor);
    const roof = material(0x873e32);

    block(x, 2, z, 9, 4, 8, wall, false);
    block(x, 4.5, z, 10, 1, 9, roof, false);

    // Door
    block(x, 1.2, z + 4.05, 1.5, 2.4, 0.15, wood, false);

    // Windows
    const glass = new THREE.MeshStandardMaterial({
        color: 0x8edcf5,
        metalness: 0.3,
        roughness: 0.15
    });

    block(x - 2.5, 2.5, z + 4.1, 1.4, 1.2, 0.12, glass, false);
    block(x + 2.5, 2.5, z + 4.1, 1.4, 1.2, 0.12, glass, false);
}

house(-22, -17, 0xf0c58a);
house(23, 20, 0xa9bde0);
house(27, -24, 0xe5a6a0);

// ==================== PARKOUR COURSE ====================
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

obby.forEach((p, i) => {
    const mat = material(i % 2 ? 0x7e79d9 : 0x9a7be8);
    block(...p, mat);
});

// ==================== CHECKPOINTS ====================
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

// ==================== CRYSTALS ====================
const crystals = [];

function createCrystal(x, z) {
    const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75),
        crystalMaterial
    );
    crystal.position.set(x, 1.4, z);
    crystal.castShadow = true;
    scene.add(crystal);
    crystals.push(crystal);
}

function createCrystalSet(amount) {
    for (let i = 0; i < amount; i++) {
        const x = (Math.random() - 0.5) * 75;
        const z = (Math.random() - 0.5) * 75;

        if (Math.abs(x) < 10 && Math.abs(z) < 10) continue;
        createCrystal(x, z);
    }
}
createCrystalSet(30);

// ==================== AVATAR ====================
function makePlayer(shirtColor = 0x3478ff) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const skin = material(0xe8b58e);
    const shirt = material(shirtColor);
    const pants = material(0x263b5d);
    const shoes = material(0x20242b);
    const hair = material(0x38291e);
    const eyeMat = material(0x202020);

    function capsule(radius, length, mat, parent, x, y, z) {
        const mesh = new THREE.Mesh(
            new THREE.CapsuleGeometry(radius, length, 4, 8),
            mat
        );
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
    }

    // Torso and neck
    capsule(0.48, 0.65, shirt, body, 0, 1.65, 0);
    capsule(0.16, 0.18, skin, body, 0, 2.25, 0);

    // Head
    const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 16, 12),
        skin
    );
    head.position.set(0, 2.75, 0);
    head.castShadow = true;
    body.add(head);

    // Hair
    const hairMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.43, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
        hair
    );
    hairMesh.position.set(0, 2.91, 0);
    body.add(hairMesh);

    // Face details
    sphere( -0.14, 2.78, -0.365, 0.045, eyeMat).parent = body;
    sphere(  0.14, 2.78, -0.365, 0.045, eyeMat).parent = body;

    // Arms
    const arms = [];
    for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.58, 2.02, 0);
        body.add(pivot);

        capsule(0.17, 0.65, shirt, pivot, 0, -0.43, 0);
        capsule(0.15, 0.18, skin, pivot, 0, -0.88, 0);
        arms.push(pivot);
    }

    // Legs
    const legs = [];
    for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.24, 1.05, 0);
        body.add(pivot);

        capsule(0.2, 0.58, pants, pivot, 0, -0.38, 0);
        const shoe = new THREE.Mesh(
            new THREE.BoxGeometry(0.4, 0.22, 0.58),
            shoes
        );
        shoe.position.set(0, -0.78, -0.08);
        shoe.castShadow = true;
        pivot.add(shoe);

        legs.push(pivot);
    }

    return { root, body, arms, legs };
}

const me = makePlayer();
scene.add(me.root);
me.root.position.set(0, 0, 8);

// ==================== MULTIPLAYER ====================
let socket = null;
const token = localStorage.getItem("blockverseToken");

socket = io({
    auth: {
        token: token
    }
});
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

    const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas),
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
    label.position.y = 3.7;
    model.root.add(label);

    model.root.position.set(p.x || 0, p.y || 0, p.z || 0);
    remote[p.id] = {
        model,
        target: new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0),
        lastPosition: new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0)
    };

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

socket.on("newPlayer", addRemote);

socket.on("playerMoved", p => {
    if (!remote[p.id]) return;
    remote[p.id].target.set(p.x, p.y, p.z);
});

socket.on("playerUpdated", p => {
    if (!remote[p.id]) return;

    const old = remote[p.id].model.root.children.find(o => o.isSprite);
    if (old) remote[p.id].model.root.remove(old);

    const label = makeName(p.username || "Player");
    label.position.y = 3.7;
    remote[p.id].model.root.add(label);
});

socket.on("playerLeft", id => {
    if (!remote[id]) return;
    scene.remove(remote[id].model.root);
    delete remote[id];
    updateCount();
});

function updateCount() {
    const el = document.getElementById("playerCount");
    if (el) el.textContent = Object.keys(remote).length + 1;
}

// ==================== GAME STATE ====================
let score = 0;
let checkpoint = 0;
let vertical = 0;
let onGround = true;
let yaw = 0;
let locked = false;
let tick = 0;
let frame = 0;
let messageTimer = 0;
let gameMode = "Free Roam";
let modeTime = 0;
let modeActive = false;
let modeTarget = 0;
let modeProgress = 0;
let ringObjects = [];

const keys = {};

function say(text) {
    const el = document.getElementById("message");
    if (el) el.textContent = text;
    messageTimer = 180;
}

function updateScore() {
    const el = document.getElementById("score");
    if (el) el.textContent = score;
}

function activateCheckpoint(index) {
    if (index <= checkpoint) return;

    checkpoint = index;

    const el = document.getElementById("checkpoint");
    if (el) el.textContent = checkpoints[index].label;

    checkpointPads.forEach((pad, i) => {
        pad.material = material(i <= checkpoint ? 0x00ff88 : 0xffd34e);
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

// ==================== MINIGAME INTERFACE ====================
const style = document.createElement("style");
style.textContent = `
#miniPanel {
 position:fixed;z-index:5;top:15px;right:15px;
 background:rgba(15,25,42,.88);color:white;padding:14px;
 border:1px solid #637b99;border-radius:14px;
 font:14px Arial;min-width:155px;
}
#miniPanel button {
 display:block;width:100%;margin-top:7px;padding:9px;
 border:0;border-radius:8px;background:#477de0;
 color:white;font-weight:bold;cursor:pointer;
}
#miniPanel button:hover {background:#6398ff}
#miniStatus {margin-top:10px;color:#8fffd4}
#miniPanel small {color:#c6d4e7}
`;
document.head.appendChild(style);

const panel = document.createElement("div");
panel.id = "miniPanel";
panel.innerHTML = `
 <strong>🎮 MINIGAMES</strong>
 <small><br>Choose a challenge</small>
 <button id="crystalGame">💎 Crystal Hunt</button>
 <button id="timeGame">⏱ Time Trial</button>
 <button id="parkourGame">🏃 Parkour</button>
 <div id="miniStatus">Free Roam</div>
`;
document.body.appendChild(panel);

function clearRings() {
    ringObjects.forEach(r => scene.remove(r));
    ringObjects = [];
}

function startMinigame(name) {
    gameMode = name;
    modeActive = true;
    modeTime = 60;
    modeProgress = 0;
    clearRings();

    if (name === "Crystal Hunt") {
        modeTarget = 10;
        createCrystalSet(12);
        say("Collect 10 crystals in 60 seconds!");
    }

    if (name === "Time Trial") {
        modeTarget = 4;
        const positions = [
            [0, 2, -13],
            [8, 6, -30],
            [17, 8, -35],
            [5, 17, -5]
        ];

        positions.forEach(([x, y, z]) => {
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(1.6, 0.16, 8, 24),
                new THREE.MeshStandardMaterial({
                    color: 0xffd34e,
                    emissive: 0x885500
                })
            );
            ring.position.set(x, y + 1.5, z);
            scene.add(ring);
            ringObjects.push(ring);
        });

        say("Pass through all 4 rings!");
    }

    if (name === "Parkour") {
        modeTarget = 2;
        say("Reach the Summit checkpoint!");
    }

    updateMiniStatus();
}

function updateMiniStatus() {
    const el = document.getElementById("miniStatus");
    if (!el) return;

    if (!modeActive) {
        el.textContent = "Free Roam";
    } else {
        el.textContent =
            gameMode + ": " + modeProgress + "/" + modeTarget +
            " | " + Math.ceil(modeTime) + "s";
    }
}

function finishMinigame(won) {
    modeActive = false;
    clearRings();

    if (won) {
        score += 5;
        updateScore();
        say("Challenge complete! +5 bonus crystals!");
    } else {
        say("Time's up! Try again!");
    }

    updateMiniStatus();
}

document.getElementById("crystalGame").onclick =
    () => startMinigame("Crystal Hunt");

document.getElementById("timeGame").onclick =
    () => startMinigame("Time Trial");

document.getElementById("parkourGame").onclick =
    () => startMinigame("Parkour");

// ==================== START BUTTON ====================
document.getElementById("startButton").onclick = () => {
    document.getElementById("start").style.display = "none";
    renderer.domElement.requestPointerLock();
};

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
});

// ==================== CONTROLS ====================
document.addEventListener("keydown", e => {
    keys[e.code] = true;
    if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) {
        e.preventDefault();
    }
});

document.addEventListener("keyup", e => {
    keys[e.code] = false;
});

// ==================== COLLISION ====================
function topAt(x, z) {
    let top = -100;

    for (const p of platforms) {
        if (
            Math.abs(x - p.x) < p.w / 2 + 0.3 &&
            Math.abs(z - p.z) < p.d / 2 + 0.3
        ) {
            top = Math.max(top, p.y);
        }
    }
    return top;
}

// ==================== ANIMATION LOOP ====================
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.04);
    tick += dt;

    // Movement direction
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

    const running = keys.ShiftLeft || keys.ShiftRight;
    const speed = running ? 10 : 6;

    me.root.position.x += move.x * speed * dt;
    me.root.position.z += move.z * speed * dt;

    me.root.position.x = THREE.MathUtils.clamp(me.root.position.x, -48, 48);
    me.root.position.z = THREE.MathUtils.clamp(me.root.position.z, -48, 48);

    if (moving) {
        me.root.rotation.y = Math.atan2(-move.x, -move.z);
    }

    // Jump and gravity
    if (keys.Space && onGround) {
        vertical = 7.5;
        onGround = false;
    }

    vertical -= 19 * dt;
    me.root.position.y += vertical * dt;

    const floor = topAt(me.root.position.x, me.root.position.z);

    if (me.root.position.y <= floor && vertical <= 0) {
        me.root.position.y = floor;
        vertical = 0;
        onGround = true;
    } else {
        onGround = false;
    }

    // Checkpoints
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

    if (me.root.position.y < -15) respawn();

    // More natural avatar animation
    const walkCycle = tick * (running ? 13 : 9);
    const swing = moving && onGround ? Math.sin(walkCycle) * 0.65 : 0;

    me.legs[0].rotation.x = swing;
    me.legs[1].rotation.x = -swing;
    me.arms[0].rotation.x = -swing * 0.75;
    me.arms[1].rotation.x = swing * 0.75;

    me.body.position.y =
        onGround && moving ? Math.abs(Math.sin(walkCycle)) * 0.045 : 0;

    if (!onGround) {
        me.arms[0].rotation.x = -0.8;
        me.arms[1].rotation.x = -0.8;
    }

    // Smooth remote player movement and walking animation
    for (const id in remote) {
        const r = remote[id];
        r.model.root.position.lerp(r.target, 0.18);

        const dx = r.target.x - r.lastPosition.x;
        const dz = r.target.z - r.lastPosition.z;
        const distance = Math.sqrt(dx * dx + dz * dz);

        if (distance > 0.01) {
            r.model.root.rotation.y = Math.atan2(-dx, -dz);
            const swingRemote = Math.sin(tick * 9) * 0.5;
            r.model.legs[0].rotation.x = swingRemote;
            r.model.legs[1].rotation.x = -swingRemote;
            r.model.arms[0].rotation.x = -swingRemote * 0.7;
            r.model.arms[1].rotation.x = swingRemote * 0.7;
        } else {
            r.model.legs.forEach(l => l.rotation.x *= 0.8);
            r.model.arms.forEach(a => a.rotation.x *= 0.8);
        }

        r.lastPosition.copy(r.target);
    }

    // Crystal animation and collection
    for (let i = crystals.length - 1; i >= 0; i--) {
        const c = crystals[i];
        c.rotation.y += dt * 1.5;
        c.position.y = 1.4 + Math.sin(tick * 2 + i) * 0.18;

        const playerCenter = me.root.position.clone().add(
            new THREE.Vector3(0, 1.2, 0)
        );

        if (c.position.distanceTo(playerCenter) < 1.7) {
            scene.remove(c);
            crystals.splice(i, 1);

            score++;
            updateScore();

            if (modeActive && gameMode === "Crystal Hunt") {
                modeProgress++;
                if (modeProgress >= modeTarget) finishMinigame(true);
            }

            say("+1 CRYSTAL!");
        }
    }

    // Time Trial rings
    if (modeActive && gameMode === "Time Trial") {
        ringObjects.forEach((ring, i) => {
            ring.rotation.y += dt;
            ring.rotation.x = Math.sin(tick + i) * 0.15;
        });

        const ring = ringObjects[modeProgress];
        if (ring) {
            const distance = me.root.position.distanceTo(ring.position);
            if (distance < 2.5) {
                scene.remove(ring);
                modeProgress++;
                say("Ring " + modeProgress + " reached!");

                if (modeProgress >= modeTarget) {
                    finishMinigame(true);
                }
            }
        }
    }

    // Parkour challenge
    if (
        modeActive &&
        gameMode === "Parkour" &&
        checkpoint >= 2
    ) {
        finishMinigame(true);
    }

    // Minigame timer
    if (modeActive) {
        modeTime -= dt;
        if (modeTime <= 0) finishMinigame(false);
        updateMiniStatus();
    }

    // Camera follows player
    const target = me.root.position.clone().add(
        new THREE.Vector3(0, 2.2, 0)
    );

    const offset = new THREE.Vector3(0, 3.3, 8);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

    camera.position.lerp(target.clone().add(offset), 0.12);
    camera.lookAt(target);

    // Multiplayer sync
    if (++frame % 3 === 0 && socket && socket.connected) {
        socket.emit("move", {
            x: me.root.position.x,
            y: me.root.position.y,
            z: me.root.position.z
        });
    }

    if (messageTimer > 0 && --messageTimer === 0) {
        const el = document.getElementById("message");
        if (el) el.textContent = "";
    }

    renderer.render(scene, camera);
}

animate();

// ==================== RESIZE ====================
addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
});
