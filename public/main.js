import * as THREE from "three";

const W = 48, H = 28;
const COL = {1:0x5da84a, 2:0x8b5a2b, 3:0x8a8a8a, 4:0x9c6b30, 5:0x2e7d32, 6:0xe0d08a};
const $ = id => document.getElementById(id);

// ---------- Login / register ----------
async function post(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
async function submit(kind) {
  $("err").textContent = "";
  const res = await post("/api/" + kind, { username: $("u").value, password: $("p").value });
  if (!res.success) { $("err").textContent = res.message || "Something went wrong."; return; }
  sessionStorage.setItem("token", res.token);
  start(res.token, res.user);
}
$("login").onclick = () => submit("login");
$("reg").onclick = () => submit("register");
$("p").addEventListener("keydown", e => { if (e.key === "Enter") submit("login"); });

(async () => {
  const token = sessionStorage.getItem("token");
  if (!token) return;
  try {
    const r = await fetch("/api/me", { headers: { Authorization: "Bearer " + token } });
    const data = await r.json();
    if (data.success) start(token, data.user); else sessionStorage.removeItem("token");
  } catch {}
})();

// ---------- Game ----------
let started = false;
function start(token, user) {
  if (started) return; started = true;
  for (const id of ["c", "cross", "hud", "bar", "msg"]) $(id).hidden = false;
  $("auth").hidden = true;

  // world
  const blocks = new Uint8Array(W * H * W);
  const idx = (x, y, z) => (x * H + y) * W + z;
  const get = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= W) ? 0 : blocks[idx(x, y, z)];
  const set = (x, y, z, v) => { if (x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < W) blocks[idx(x, y, z)] = v; };

  for (let x = 0; x < W; x++) for (let z = 0; z < W; z++) {
    const h = Math.floor(9 + 4*Math.sin(x*.18) + 4*Math.cos(z*.15) + 2*Math.sin((x+z)*.09));
    for (let y = 0; y <= h; y++) set(x, y, z, y === h ? (h < 8 ? 6 : 1) : (y > h-3 ? 2 : 3));
  }
  // deterministic trees so every player sees the same world
  for (let x = 3; x < W-3; x++) for (let z = 3; z < W-3; z++) {
    if (((x*73856093) ^ (z*19349663)) % 61 !== 0) continue;
    let y = H-1; while (y > 0 && !get(x, y, z)) y--;
    if (get(x, y, z) !== 1) continue;
    for (let t = 1; t <= 4; t++) set(x, y+t, z, 4);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 3; dy <= 5; dy++)
      if (!get(x+dx, y+dy, z+dz) && Math.abs(dx)+Math.abs(dz)+(dy-3) < 5) set(x+dx, y+dy, z+dz, 5);
  }

  // renderer
  const canvas = $("c");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 25, 70);
  const camera = new THREE.PerspectiveCamera(75, 1, .05, 200);
  camera.rotation.order = "YXZ";
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", resize); resize();

  const FACES = [
    {n:[1,0,0], c:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]], s:.8},
    {n:[-1,0,0],c:[[0,0,1],[0,1,1],[0,1,0],[0,0,0]], s:.8},
    {n:[0,1,0], c:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]], s:1},
    {n:[0,-1,0],c:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]], s:.5},
    {n:[0,0,1], c:[[1,0,1],[1,1,1],[0,1,1],[0,0,1]], s:.7},
    {n:[0,0,-1],c:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]], s:.7}];
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  let mesh = null, dirty = true;
  function rebuild() {
    const pos = [], col = [], ind = []; const c = new THREE.Color();
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) for (let z = 0; z < W; z++) {
      const b = get(x, y, z); if (!b) continue;
      for (const f of FACES) {
        if (get(x+f.n[0], y+f.n[1], z+f.n[2])) continue;
        const base = pos.length / 3; c.setHex(COL[b]);
        const j = 1 + (((x*7 + y*13 + z*5) % 5) - 2) * .015;
        for (const v of f.c) { pos.push(x+v[0], y+v[1], z+v[2]); col.push(c.r*f.s*j, c.g*f.s*j, c.b*f.s*j); }
        ind.push(base, base+1, base+2, base, base+2, base+3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(ind);
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    mesh = new THREE.Mesh(g, mat); scene.add(mesh);
  }

  const hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.002,1.002,1.002)), new THREE.LineBasicMaterial({ color: 0 }));
  hl.visible = false; scene.add(hl);

  // other players
  const others = new Map();
  function makeAvatar(name) {
    const g = new THREE.Group();
    let h = 0; for (const ch of name) h = (h*31 + ch.charCodeAt(0)) % 360;
    const body = new THREE.Mesh(new THREE.BoxGeometry(.6,1.2,.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(`hsl(${h},60%,50%)`) }));
    body.position.y = .9;
    const head = new THREE.Mesh(new THREE.BoxGeometry(.5,.5,.5), new THREE.MeshBasicMaterial({ color: 0xf1c27d }));
    head.position.y = 1.75;
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64;
    const cx = cv.getContext("2d"); cx.font = "bold 36px sans-serif"; cx.textAlign = "center";
    cx.lineWidth = 6; cx.strokeStyle = "#000"; cx.strokeText(name, 128, 44); cx.fillStyle = "#fff"; cx.fillText(name, 128, 44);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true }));
    label.scale.set(2, .5, 1); label.position.y = 2.4;
    g.add(body, head, label); return g;
  }
  function addOther(p) {
    if (others.has(p.id)) return;
    const group = makeAvatar(p.username);
    group.position.set(p.x, p.y, p.z); scene.add(group);
    others.set(p.id, { group, target: new THREE.Vector3(p.x, p.y, p.z), yaw: p.yaw || 0 });
  }
  const updateHud = () => { $("hud").textContent = `${user.username} · 🪙 ${user.coins ?? 0} · ${others.size + 1} online`; };

  // network
  const socket = io({ auth: { token } });
  socket.on("connect_error", () => { sessionStorage.removeItem("token"); location.reload(); });
  socket.on("init", ({ id, players, edits }) => {
    for (const e of edits) set(e.x, e.y, e.z, e.type);
    dirty = true;
    for (const p of Object.values(players)) if (p.id !== id) addOther(p);
    updateHud();
  });
  socket.on("newPlayer", p => { addOther(p); updateHud(); });
  socket.on("playerMoved", p => { const o = others.get(p.id); if (o) { o.target.set(p.x, p.y, p.z); o.yaw = p.yaw; } });
  socket.on("playerLeft", id => { const o = others.get(id); if (o) { scene.remove(o.group); others.delete(id); updateHud(); } });
  socket.on("blockUpdate", b => { set(b.x, b.y, b.z, b.type); dirty = true; });

  // player + collision
  const P = { x: W/2, y: H, z: W/2, vy: 0, ground: false, yaw: 0, pitch: 0 };
  { let y = H-1; while (y > 0 && !get(Math.floor(P.x), y, Math.floor(P.z))) y--; P.y = y + 1.01; }
  const RW = .3, PH = 1.8;
  const solidAt = (x, y, z) => { const X = Math.floor(x), Z = Math.floor(z); return (X < 0 || Z < 0 || X >= W || Z >= W) || !!get(X, Math.floor(y), Z); };
  const hits = (px, py, pz) => { for (const dx of [-RW, RW]) for (const dz of [-RW, RW]) for (const dy of [0, .9, PH-.01]) if (solidAt(px+dx, py+dy, pz+dz)) return true; return false; };

  // input
  const keys = {}; let locked = false, sel = 1;
  const bar = $("bar");
  const hud = () => { bar.innerHTML = ""; for (let i = 1; i <= 6; i++) { const d = document.createElement("div"); d.className = "slot" + (i === sel ? " on" : ""); d.style.background = "#" + COL[i].toString(16).padStart(6, "0"); d.innerHTML = `<span>${i}</span>`; bar.appendChild(d); } };
  hud();
  addEventListener("keydown", e => { keys[e.code] = true; const n = +e.key; if (n >= 1 && n <= 6) { sel = n; hud(); } if (e.code === "Space") e.preventDefault(); });
  addEventListener("keyup", e => keys[e.code] = false);
  addEventListener("wheel", e => { sel = ((sel - 1 + (e.deltaY > 0 ? 1 : 5)) % 6) + 1; hud(); });
  $("msg").addEventListener("click", () => canvas.requestPointerLock());
  document.addEventListener("pointerlockchange", () => { locked = document.pointerLockElement === canvas; $("msg").hidden = locked; });
  document.addEventListener("mousemove", e => { if (!locked) return; P.yaw -= e.movementX * .0023; P.pitch = Math.max(-1.55, Math.min(1.55, P.pitch - e.movementY * .0023)); });
  addEventListener("contextmenu", e => e.preventDefault());

  function raycast() {
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    const o = camera.position; let prev = null;
    for (let t = 0; t < 6; t += .02) {
      const x = Math.floor(o.x + dir.x*t), y = Math.floor(o.y + dir.y*t), z = Math.floor(o.z + dir.z*t);
      if (get(x, y, z)) return { hit: [x, y, z], prev };
      if (!prev || prev[0] !== x || prev[1] !== y || prev[2] !== z) prev = [x, y, z];
    }
    return null;
  }
  document.addEventListener("mousedown", e => {
    if (!locked) return;
    const r = raycast(); if (!r) return;
    if (e.button === 0) socket.emit("setBlock", { x: r.hit[0], y: r.hit[1], z: r.hit[2], type: 0 });
    else if (e.button === 2 && r.prev) {
      const [x, y, z] = r.prev;
      if (y < 0 || y >= H || get(x, y, z)) return;
      set(x, y, z, sel); const blocked = hits(P.x, P.y, P.z); set(x, y, z, 0);
      if (!blocked) socket.emit("setBlock", { x, y, z, type: sel });
    }
  });

  // loop
  let last = performance.now(), sendT = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (dirty) { rebuild(); dirty = false; }
    if (locked) {
      const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      const sp = keys.ShiftLeft ? 7 : 4.5, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw);
      const vx = (-sn*f + cs*s) * sp, vz = (-cs*f - sn*s) * sp;
      P.vy -= 26 * dt;
      if (keys.Space && P.ground) { P.vy = 8.5; P.ground = false; }
      const nx = P.x + vx*dt; if (!hits(nx, P.y, P.z)) P.x = nx;
      const nz = P.z + vz*dt; if (!hits(P.x, P.y, nz)) P.z = nz;
      const ny = P.y + P.vy*dt;
      if (!hits(P.x, ny, P.z)) { P.y = ny; P.ground = false; } else { if (P.vy < 0) P.ground = true; P.vy = 0; }
      if (P.y < -20) { P.y = H; P.vy = 0; }
    }
    sendT += dt;
    if (sendT > .05) { sendT = 0; socket.emit("move", { x: P.x, y: P.y, z: P.z, yaw: P.yaw }); }
    camera.position.set(P.x, P.y + 1.62, P.z);
    camera.rotation.set(P.pitch, P.yaw, 0);
    for (const o of others.values()) { o.group.position.lerp(o.target, .25); o.group.rotation.y = o.yaw + Math.PI; }
    const r = locked ? raycast() : null;
    if (r) { hl.visible = true; hl.position.set(r.hit[0]+.5, r.hit[1]+.5, r.hit[2]+.5); } else hl.visible = false;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}
