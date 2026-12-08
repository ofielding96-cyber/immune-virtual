import * as THREE from 'three';
import { makeEnv, vp } from '../envkit.js';
import { V, rng } from '../parts.js';
import { labelSprite } from '../kit.js';
import { canvasTex, redraw } from '../lib/room.js';
import { floorTexture } from '../textures.js';

// CHECKPOINT 6 – vaccination in a population: a FICTIONAL simulated town square (1 unit = 1 m). Each figure is a person.
// People wander; an infectious person can pass the pathogen on to a susceptible person who comes within 1.2 m (chance per
// second of contact). Vaccinated people (blue) are protected with 90 % efficacy (vaccination does not give everyone
// complete protection). Infectious people (red) recover after 8 s and are then immune (green). The board counts how many
// people were infected. With high coverage an infectious person meets few people who can catch the pathogen, so the
// outbreak dies out – this also protects people who are not vaccinated. ALL DATA SIMULATED; not a model of a real place
// or disease. The quantitative investigation (inv3) uses the shared model sim/infection.js outbreak().

const COL = { S: 0xf0f0f0, V: 0x3a7bd5, I: 0xe23a3a, R: 0x45b36a };
const R0 = 26; // radius of the square

export function buildPopulation(ctx) {
  const { low, q } = ctx;
  const env = makeEnv('population', { unitUm: null, radius: 60, params: { coverage: 0.3, play: true, labels: true, run: 0 } });
  const G = env.group; env.fog = { color: 0xbcd0e0, density: 0.008 }; env.headlamp = 0;
  G.add(new THREE.HemisphereLight(0xf4f8ff, 0x8a8a70, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.4); sun.position.set(20, 40, 15); G.add(sun);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), new THREE.MeshBasicMaterial({ color: 0xbcd8f0, side: THREE.BackSide, fog: false })); sky.userData.noPick = true; G.add(sky);
  const ft = floorTexture(q >= 1 ? 512 : 256); ft.repeat.set(20, 20);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 64), new THREE.MeshStandardMaterial({ map: ft, color: 0xd8d0c0, roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.userData.noPick = true; G.add(ground);
  const grass = new THREE.Mesh(new THREE.RingGeometry(R0 + 1, 80, 64), new THREE.MeshStandardMaterial({ color: 0x7aa860, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = 0.01; grass.userData.noPick = true; G.add(grass);
  // simple houses around the square
  const houseM = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.8 }), roofM = new THREE.MeshStandardMaterial({ color: 0xa85a40, roughness: 0.8 });
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = R0 + 9; const h = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6), houseM); h.position.set(Math.cos(a) * r, 2.5, Math.sin(a) * r); h.rotation.y = -a; h.userData.noPick = true; G.add(h);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3, 4), roofM); rf.position.set(Math.cos(a) * r, 6.5, Math.sin(a) * r); rf.rotation.y = -a + Math.PI / 4; rf.userData.noPick = true; G.add(rf); }
  // ---------------------------------------------------------------- people
  const N = low ? 160 : 260;
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.9, 4, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), N);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe8c0a0, roughness: 0.7 }), N);
  body.userData.pick = head.userData.pick = 'people in the simulated town (white: can catch it · blue: vaccinated · red: infectious · green: recovered)';
  G.add(body, head);
  let rand = rng(5), people = [], infectedTotal = 0, vacInfected = 0, T = 0, done = false;
  const reset = () => {
    rand = rng(5 + (env.params.run || 0) * 31); infectedTotal = 0; vacInfected = 0; T = 0; done = false;
    const nv = Math.round(env.params.coverage * N);
    people = Array.from({ length: N }, (_, i) => { const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * R0; return { p: V(Math.cos(a) * r, 0, Math.sin(a) * r), d: rand() * Math.PI * 2, s: 0.8 + rand() * 0.8, st: 'S', vac: i < nv, left: 0, prot: i < nv && rand() < 0.9 }; });
    people.forEach(x => { if (x.vac) x.st = 'V'; });
    const unv = people.filter(x => !x.vac); for (let k = 0; k < 3 && unv.length; k++) { const x = unv[Math.floor(rand() * unv.length)]; x.st = 'I'; x.left = 8; infectedTotal++; }
  };
  // ---------------------------------------------------------------- results board
  const board = canvasTex(1024, 512, () => {});
  const drawBoard = () => redraw(board, (x, w, h) => {
    x.fillStyle = '#0d1824'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffd166'; x.font = 'bold 34px "Segoe UI", Arial'; x.fillText('SIMULATED TOWN · fictional data', 30, 52);
    const c = { S: 0, V: 0, I: 0, R: 0 }; people.forEach(p => c[p.st]++);
    x.fillStyle = '#e8f0f6'; x.font = '34px "Segoe UI", Arial';
    x.fillText(`Vaccination coverage: ${Math.round(env.params.coverage * 100)} %`, 30, 110);
    x.fillText(`Ever infected: ${infectedTotal} of ${N} people (${Math.round(infectedTotal / N * 100)} %)`, 30, 165);
    x.fillText(`Infectious now: ${c.I}`, 30, 220); x.fillText(`Vaccinated people infected: ${vacInfected}`, 30, 275);
    x.fillStyle = done ? '#90e0a0' : '#9fb4c6'; x.fillText(done ? 'Outbreak over.' : `Day ${Math.floor(T / 2)} (1 s = half a day)`, 30, 330);
    const bars = [['Can catch it', c.S, '#f0f0f0'], ['Vaccinated', c.V, '#3a7bd5'], ['Infectious', c.I, '#e23a3a'], ['Recovered', c.R, '#45b36a']];
    bars.forEach(([n, v, col], i) => { x.fillStyle = col; x.fillRect(560, 90 + i * 70, v / N * 420, 40); x.fillStyle = '#c8d4e0'; x.font = '24px "Segoe UI", Arial'; x.fillText(`${n}: ${v}`, 560, 85 + i * 70); });
    x.fillStyle = '#9fb4c6'; x.font = '22px "Segoe UI", Arial'; x.fillText('Change coverage with the scene controls; each run is a new random trial.', 30, 470);
  });
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshBasicMaterial({ map: board, toneMapped: false })); bm.position.set(0, 9, -R0 - 2); bm.userData.pick = 'results board (simulated data)'; G.add(bm);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 0.4), new THREE.MeshStandardMaterial({ color: 0x40464c })); post.position.set(0, 4.5, -R0 - 2.3); post.userData.noPick = true; G.add(post);
  // world board: real-world vaccination programmes
  const world = canvasTex(1024, 640, (x, w, h) => {
    x.fillStyle = '#f4f0e6'; x.fillRect(0, 0, w, h); x.fillStyle = '#20303c'; x.font = 'bold 40px Georgia, serif'; x.fillText('Vaccination around the world', 30, 60);
    x.font = '28px Georgia, serif';
    ['Smallpox: declared eradicated worldwide in 1980 after a', 'global vaccination programme.', 'Polio: wild polio cases have fallen by over 99 % since 1988;', 'it remains in very few countries.', '', 'Evaluating a programme: benefits (fewer deaths and', 'disabilities, protecting others) vs cost, cold storage,', 'reaching remote areas, rare side effects, the right to choose.']
      .forEach((t, i) => x.fillText(t, 30, 130 + i * 52));
  });
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.5), new THREE.MeshBasicMaterial({ map: world, toneMapped: false })); wm.position.set(R0 - 2, 6, -R0 + 10); wm.rotation.y = -0.8; wm.userData.pick = 'board: vaccination around the world'; G.add(wm);
  const labs = [labelSprite('White: can catch it · Blue: vaccinated · Red: infectious · Green: recovered', { font: 22, px: 0.03 })]; labs[0].position.set(0, 14.5, -R0); G.add(labs[0]);
  // ---------------------------------------------------------------- simulation
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1), P = V(), col = new THREE.Color();
  let acc = 0;
  const step = (dt) => {
    if (!env.params.play) return;
    if (!done) T += dt;
    for (const x of people) {
      x.d += (rand() - 0.5) * dt * 2; x.p.x += Math.cos(x.d) * x.s * dt; x.p.z += Math.sin(x.d) * x.s * dt;
      if (x.p.length() > R0) { x.d += Math.PI; x.p.setLength(R0 - 0.1); }
    }
    acc += dt;
    if (acc > 0.25 && !done) { // contacts are checked four times a second
      const inf = people.filter(x => x.st === 'I');
      for (const a of inf) { a.left -= acc; for (const b of people) { if ((b.st === 'S' || (b.st === 'V' && !b.prot)) && a.p.distanceToSquared(b.p) < 1.44 && rand() < 0.6 * acc) { if (b.vac) vacInfected++; b.st = 'I'; b.left = 8; infectedTotal++; } } if (a.left <= 0) a.st = 'R'; }
      if (!people.some(x => x.st === 'I')) done = true;
      drawBoard(); acc = 0;
    }
    people.forEach((x, i) => { M.compose(P.set(x.p.x, 0.73, x.p.z), Q.identity(), S.setScalar(1)); body.setMatrixAt(i, M); body.setColorAt(i, col.setHex(COL[x.st])); M.compose(P.set(x.p.x, 1.45, x.p.z), Q, S); head.setMatrixAt(i, M); });
    body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true; if (body.instanceColor) body.instanceColor.needsUpdate = true;
  };
  reset(); step(0); drawBoard();
  env.updaters.push(step);
  env.onSet.coverage = () => { reset(); drawBoard(); };
  env.onSet.run = () => { reset(); drawBoard(); };
  env.onSet.labels = (v) => labs.forEach(s => { s.visible = !!v; });
  env.stats = () => ({ infected: infectedTotal, n: N, done, coverage: env.params.coverage });
  env.warm = (secs) => { for (let k = 0; k < secs * 30; k++) env.update(1 / 30, k / 30); };
  env.vps = { va_herd: vp([0, 26, 38], [0, 2, -4]) };
  env.anchors = { people: V(-6, 3, 4), graph: V(R0 - 2, 10.5, -R0 + 10), board: V(0, 13.5, -R0 - 2) };
  env.hsRange = 80;
  return env;
}
