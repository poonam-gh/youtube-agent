// WHAT HAPPENS IF YOU SWALLOW YOUR GUM? : the shot list (Deep Dive 3D).
// A shot: { id, at, note, draw(lt, d, t, blit) } : render the 3D frame with E.render(...), call blit() to put it on the
// 2D canvas, then draw 2D overlays. The camera moves in EVERY shot.
import * as THREE from 'three';
import { ctx, W, H, clamp, lerp, seg, eo, eio, eob } from './core/lib.js';
import { L, Wd, T } from './core/timing.js';
import { camera, lightRig } from './core/engine.js';
import { Human } from './core/human.js';
import * as SETS from './core/sets.js';
import { mesh, ellipsoid, smin, sphere } from './core/sdf.js';
import { label, pill, warning, blackout } from './core/look2d.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerpV = (a, b, k) => a.clone().lerp(b, k);
function screen(p, cam) { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.08);
  const cam = camera(30);
  const KLOOK = { aperture: 0.003, maxblur: 0.01, bloom: 0.2 }, XLOOK = { aperture: 0.0015, bloom: 0.55, bloomThreshold: 0.4, vignette: 0.45 };

  // ── the worlds ─────────────────────────────────────────────────────────
  const K = SETS.kitchen(E), hero = new Human({}); hero.group.position.set(0.1, 0, -0.6); K.scene.add(hero.group);
  const X = SETS.xrayStage(E), xh = new Human({}), xmat = SETS.xrayMaterial(); xh.setBodyMaterial(xmat); const I = SETS.insides(); xh.spine.add(I.group); X.scene.add(xh.group);
  const CYAN = new THREE.Color('#4FD1E8'), RED = new THREE.Color('#FF3B3B');
  const FACE = V3(0.1, 1.68, -0.6);

  // the gum: a soft pink wad that lives in the stomach
  const gumMat = new THREE.MeshPhysicalMaterial({ color: '#F3A8C3', roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.25, emissive: '#C25C80', emissiveIntensity: 0.4 });
  const gumGeo = mesh((p) => smin(ellipsoid(p, [0, 0, 0], [0.042, 0.03, 0.038]), ellipsoid(p, [0.028, 0.01, 0.008], [0.026, 0.022, 0.024]), 0.018), [[-0.09, -0.06, -0.08], [0.09, 0.06, 0.08]], 0.004);
  const gum = new THREE.Mesh(gumGeo, gumMat); gum.position.set(0.03, 0.15, 0.075); I.group.add(gum);
  const lumps = [1, 2, 3].map((k) => { const m = new THREE.Mesh(gumGeo, gumMat); m.scale.setScalar(0.8); m.position.set(0.03 + k * 0.02, 0.15 + k * 0.018, 0.07); m.visible = false; I.group.add(m); return m; });

  // peristalsis rings (x-ray)
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.004, 8, 48), new THREE.MeshBasicMaterial({ color: '#4FD1E8', transparent: true, opacity: 0.38, depthWrite: false })); m.rotation.x = Math.PI / 2; m.visible = false; X.scene.add(m); return m; });

  // the conveyor (metaphor scene)
  const B = new THREE.Scene(); B.background = new THREE.Color('#0C0F14'); B.fog = new THREE.FogExp2('#0C0F14', 0.15);
  lightRig(B, { key: '#FFE7C8', keyI: 4.2, keyPos: [2.2, 3.0, 2.4], rimCol: '#9FD9FF', rimI: 2.4, sky: '#33445C', ground: '#0A0E14', hemiI: 1.1, shadowBox: 2.2, target: [0, 0.2, 0] });
  const slatMat = new THREE.MeshStandardMaterial({ color: '#4E5A68', roughness: 0.75, metalness: 0.15 });
  const slats = []; for (let i = 0; i < 18; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.13), slatMat); s.position.set(0, 0, -i * 0.155); s.receiveShadow = true; B.add(s); slats.push(s); }
  const beltGum = new THREE.Mesh(gumGeo, gumMat); beltGum.position.set(0.02, 0.075, 0.05); beltGum.scale.setScalar(1.7); B.add(beltGum);
  const railMat = new THREE.MeshStandardMaterial({ color: '#586472', roughness: 0.5, metalness: 0.5 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 3.0), railMat); r.position.set(s * 0.47, 0.02, -1.2); B.add(r); }

  // ── state ──────────────────────────────────────────────────────────────
  const chest = (h, k) => h.parts[0].scale.set(1 + 0.03 * k, 1 + 0.012 * k, 1 + 0.08 * k);
  const reset = () => {
    hero.pose({}); chest(hero, 0); xh.pose({}); chest(xh, 0); xh.group.scale.setScalar(1);
    xmat.uniforms.uCol.value.copy(CYAN); I.stomach.material.emissiveIntensity = 0.18;
    gum.visible = false; gum.position.set(0.03, 0.15, 0.075); gum.scale.setScalar(1);
    lumps.forEach((m) => (m.visible = false)); rings.forEach((r) => (r.visible = false));
    beltGum.visible = true;
  };
  const kitchenRender = (focus, extra = {}) => E.render(K.scene, cam, { ...KLOOK, focus, ...extra });
  const xray = (focusAt, look, extra = {}) => E.render(X.scene, cam, { ...XLOOK, focus: cam.position.distanceTo(look), ...extra });

  // 1 · HOOK: chewing, then the swallow (face close-up)
  { const st = cut(0), sw = Wd('swallowed', 0) - st;
    add({ id: 'S01', at: st, note: 'face close-up: chewing, hard swallow, 7 YEARS? lands', draw(lt, d, t, blit) {
      reset(); const chew = lt < 1.9 ? Math.sin(lt * 11) * 2.6 : 0, g = eio(seg(lt, sw, sw + 0.35));
      hero.pose({ head: [2 + chew - 9 * g, 2, 0], spine: [-2 * g, 0, 0], lid: lerp(-0.1, 0.4, g) * (lt < 1.9 ? 1 : 0.8), look: [0, -3] });
      chest(hero, 1 - 0.4 * g);
      cam.position.copy(lerpV(V3(0.36, 1.74, 0.34), V3(0.24, 1.7, 0.08), eio(lt / d))); cam.lookAt(FACE); kitchenRender(cam.position.distanceTo(FACE)); blit();
    } });
    cue(st + sw, 'gulp'); cue(st + 0.1, 'whoosh', { gain: 0.5 }); }

  // 2 · no it doesn't (head shake, myth crossed out)
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'medium: head shake, MYTH ✗', draw(lt, d, t, blit) {
      reset(); const n = Math.sin(lt * 9) * (1 - clamp(lt / d)) * 7;
      hero.pose({ head: [2, n, 0], lid: -0.25, look: [0, 0] }); chest(hero, 0.6);
      const a = lerp(0.5, 0.24, eio(lt / d)); cam.position.set(0.1 + Math.sin(a) * 2.0, 1.5, -0.6 + Math.cos(a) * 2.0); cam.lookAt(0.1, 1.3, -0.6); kitchenRender(2.0); blit();
      pill('MYTH  ✗', 540, 930, eob(seg(lt, Wd('not', 1) - st, Wd('not', 1) - st + 0.25)), '#FF5A5A');
    } });
    cue(st, 'whoosh'); cue(st + 0.2, 'tock'); }

  // 3 · rubber, wax, resin (x-ray torso, stomach lit)
  { const st = cut(2), r1 = Wd('rubber', 2) - st, r2 = Wd('wax', 2) - st, r3 = Wd('resin', 2) - st;
    add({ id: 'S03', at: st, note: 'x-ray torso, stomach glows, three ingredient pills', draw(lt, d, t, blit) {
      reset(); gum.visible = true; I.stomach.material.emissiveIntensity = 0.45 + 0.1 * Math.sin(lt * 3);
      xh.pose({ head: [4, -8, 0] });
      cam.position.copy(lerpV(V3(0.85, 1.5, 2.15), V3(0.45, 1.42, 1.45), eio(lt / d))); cam.lookAt(0, 1.28, 0); xray(0, V3(0, 1.28, 0)); blit();
      const a = eob(seg(lt, r1, r1 + 0.25)), b = eob(seg(lt, r2, r2 + 0.25)), c = eob(seg(lt, r3, r3 + 0.25));
      pill('RUBBER', 872, 520, a, '#F3A8C3', 'rgba(12,14,20,0.8)', 44); pill('WAX', 872, 640, b, '#F3A8C3', 'rgba(12,14,20,0.8)', 44); pill('RESIN', 872, 760, c, '#F3A8C3', 'rgba(12,14,20,0.8)', 44);
    } });
    cue(st, 'whoosh'); cue(st + r1, 'pop', { gain: 0.55 }); cue(st + r2, 'pop', { gain: 0.55 }); cue(st + r3, 'pop', { gain: 0.55 }); }

  // 4 · stomach can't break it down (close on the stomach)
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'close: stomach churns, gum untouched', draw(lt, d, t, blit) {
      reset(); gum.visible = true; I.stomach.material.emissiveIntensity = 0.5 + 0.25 * Math.abs(Math.sin(lt * 4));
      I.stomach.scale.set(1 + 0.04 * Math.sin(lt * 4), 1 - 0.03 * Math.sin(lt * 4), 1);
      xh.pose({ head: [6, -4, 0], spine: [2, 0, 0] });
      cam.position.copy(lerpV(V3(0.55, 1.28, 1.05), V3(0.38, 1.22, 0.72), eio(lt / d))); cam.lookAt(0.02, 1.2, 0); xray(0, V3(0.02, 1.2, 0), { bloom: 0.65 }); blit();
      const [tx, ty] = screen(V3(0.04, 1.16, 0.09), cam);
      label('NO ENZYMES', 330, 720, tx, ty, eob(seg(lt, 0.35, 0.6)));
    } });
    cue(st, 'whoosh'); cue(st + 0.2, 'bubbles', { dur: 1.2, gain: 0.6 }); }

  // 5 · it does not dissolve, it waits (slow push, undissolved)
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'slow drift on the untouched wad', draw(lt, d, t, blit) {
      reset(); gum.visible = true; I.stomach.material.emissiveIntensity = 0.35;
      gum.scale.setScalar(1 + 0.03 * Math.sin(lt * 2));
      cam.position.copy(lerpV(V3(0.3, 1.24, 0.95), V3(0.2, 1.2, 0.6), eio(lt / d))); cam.lookAt(0.03, 1.19, 0); xray(0, V3(0.03, 1.19, 0)); blit();
      pill('UNDISSOLVED', 540, 320, eob(seg(lt, Wd('dissolve', 4) - st, Wd('dissolve', 4) - st + 0.25)), '#FFD43B');
    } });
    cue(st, 'whoosh'); cue(st + 0.3, 'thud', { gain: 0.5 }); }

  // 6 · your gut is not a bath, it is a conveyor belt
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'conveyor: belt carries the wad toward camera', draw(lt, d, t, blit) {
      reset();
      slats.forEach((s, i) => { s.position.z = ((i * 0.155 + lt * 0.55) % 2.79) - 2.7; });
      beltGum.position.z = 0.05 - lt * 0.12; beltGum.position.y = 0.075 + Math.abs(Math.sin(lt * 4)) * 0.004;
      beltGum.rotation.y = Math.sin(lt * 1.6) * 0.3;
      cam.position.copy(lerpV(V3(0.02, 1.02, 1.9), V3(0.02, 0.82, 1.38), eio(lt / d))); cam.lookAt(0, 0.12, -0.55); E.render(B, cam, { aperture: 0.004, maxblur: 0.012, bloom: 0.3, focus: cam.position.distanceTo(V3(0, 0.15, -0.3)) }); blit();
      pill('CONVEYOR', 540, 560, eob(seg(lt, Wd('conveyor', 5) - st, Wd('conveyor', 5) - st + 0.25)), '#4FD1E8');
    } });
    cue(st, 'whoosh'); cue(st, 'slide', { dur: cut(6) - st, gain: 0.5 }); }

  // 7 · waves of muscle push it forward (rings travel down the body)
  { const st = cut(6), end = cut(7);
    add({ id: 'S07', at: st, note: 'x-ray: peristalsis rings descend, wad moves down', draw(lt, d, t, blit) {
      reset(); gum.visible = true; I.stomach.material.emissiveIntensity = 0.3;
      gum.position.set(0.03, 0.15 - 0.2 * eio(clamp(lt / (end - st))), 0.13); gum.scale.setScalar(1.2);
      const k = eio(clamp(lt / (end - st)));
      xh.pose({ head: [2, -6, 0], spine: [1, 0, 0] });
      cam.position.copy(lerpV(V3(0.2, 1.45, 2.3), V3(0.1, 1.3, 1.8), k)); cam.lookAt(0, 1.15, 0); xray(0, V3(0, 1.15, 0)); blit();
      rings.forEach((r, i) => { const p = ((lt * 0.55 + i / 3) % 1); const y = 1.36 - p * 0.42; r.visible = true; r.position.set(0.02, y, 0); const w = 0.24 + 0.03 * Math.sin(p * Math.PI); r.scale.set(w / 0.17, w / 0.17, 1); r.material.opacity = 0.38 * Math.sin(p * Math.PI); });
    } });
    cue(st, 'whoosh'); for (let k = 0; st + 0.4 + k * 1.15 < end; k++) cue(st + 0.4 + k * 1.15, 'thud', { gain: 0.4 }); }

  // 8 · out in a day or two
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'wad slides out of frame bottom, 1-2 DAYS', draw(lt, d, t, blit) {
      reset(); gum.visible = true; I.stomach.material.emissiveIntensity = 0.22;
      gum.position.set(0.03, 0.15 - 0.42 * eio(clamp(lt / d)), 0.16); gum.scale.setScalar(1.28);
      cam.position.copy(lerpV(V3(0.34, 1.2, 1.35), V3(0.24, 1.14, 1.0), eio(lt / d))); cam.lookAt(0.03, 1.12, 0); xray(0, V3(0.03, 1.12, 0)); blit();
      pill('1-2 DAYS', 540, 300, eob(seg(lt, Wd('day', 7) - st, Wd('day', 7) - st + 0.25)), '#7CF29A');
    } });
    cue(st, 'whoosh'); cue(st + 0.5, 'zip', { gain: 0.5 }); }

  // 9 · but there is a real version
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'kitchen: shrug, the real version', draw(lt, d, t, blit) {
      reset(); const s = eob(seg(lt, 0.2, 0.6));
      hero.pose({ head: [1, 5, -3 * s], lid: -0.2, look: [4, 0], shL: [0, 0, 8 * s], shR: [0, 0, 8 * s] }); chest(hero, 0.5);
      const a = lerp(0.55, 0.3, eio(lt / d)); cam.position.set(0.1 + Math.sin(a) * 1.9, 1.42, -0.6 + Math.cos(a) * 1.9); cam.lookAt(0.1, 1.32, -0.6); kitchenRender(1.9); blit();
      pill('RARE, BUT REAL', 540, 320, eob(seg(lt, Wd('real', 8) - st, Wd('real', 8) - st + 0.25)), '#FFD43B');
    } });
    cue(st, 'whoosh'); cue(st + 0.3, 'pop'); }

  // 10 · kids who swallow pack after pack build a lump
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'child x-ray, wads gather into one lump', draw(lt, d, t, blit) {
      reset(); gum.visible = true; I.stomach.material.emissiveIntensity = 0.3; xh.group.scale.setScalar(0.82);
      const k = eio(seg(lt, 0.5, d * 0.85));
      lumps.forEach((m, i) => { m.visible = true; m.position.set(0.03 + (i + 1) * 0.02 * (1 - k), 0.15 + (i + 1) * 0.02 * (1 - k), 0.07); m.scale.setScalar(0.8 + 0.15 * Math.sin(lt * 3 + i)); });
      gum.scale.setScalar(1 + 0.12 * k);
      cam.position.copy(lerpV(V3(0.55, 1.3, 1.9), V3(0.35, 1.18, 1.35), eio(lt / d))); cam.lookAt(0.02, 1.12, 0); xray(0, V3(0.02, 1.12, 0)); blit();
      pill('PACK AFTER PACK', 540, 280, eob(seg(lt, Wd('pack', 9) - st, Wd('pack', 9) - st + 0.25)), '#FF9E7A');
    } });
    cue(st, 'whoosh'); cue(st + 0.4, 'plop'); cue(st + 1.4, 'plop'); }

  // 11 · the lump can block the gut
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'warning triangle over the blockage', draw(lt, d, t, blit) {
      reset(); gum.visible = true; I.stomach.material.emissiveIntensity = 0.6; xh.group.scale.setScalar(0.82);
      lumps.forEach((m) => (m.visible = true)); xmat.uniforms.uCol.value.copy(CYAN).lerp(RED, 0.35);
      cam.position.copy(lerpV(V3(0.32, 1.16, 1.25), V3(0.2, 1.1, 0.92), eio(lt / d))); cam.lookAt(0.02, 1.06, 0); xray(0, V3(0.02, 1.06, 0), { bloom: 0.7 }); blit();
      warning(810, 960, eob(seg(lt, Wd('block', 10) - st, Wd('block', 10) - st + 0.3)) * 0.8);
      pill('BLOCKAGE', 330, 950, eob(seg(lt, Wd('block', 10) - st, Wd('block', 10) - st + 0.3)), '#FF5A5A');
    } });
    cue(st, 'whoosh'); cue(st + 0.4, 'alarm', { dur: 1.0, gain: 0.7 }); }

  // 12 · one piece is just passing through
  { const st = cut(11);
    add({ id: 'S12', at: st, note: 'kitchen: nod, just passing through', draw(lt, d, t, blit) {
      reset(); const n = Math.sin(clamp(lt / d) * Math.PI) * 6;
      hero.pose({ head: [4 - n, 0, 0], lid: lerp(-0.2, 0.15, n / 6), look: [0, 2] }); chest(hero, 0.8);
      cam.position.copy(lerpV(V3(0.1, 1.55, 1.15), V3(0.1, 1.5, 0.85), eio(lt / d))); cam.lookAt(0.1, 1.36, -0.6); kitchenRender(cam.position.distanceTo(FACE) + 0.35); blit();
      pill('JUST PASSING THROUGH', 540, 900, eob(seg(lt, Wd('passing', 11) - st, Wd('passing', 11) - st + 0.25)), '#7CF29A');
    } });
    cue(st, 'whoosh'); cue(st + 0.2, 'pop', { gain: 0.5 }); }

  return { shots: S.sort((a, b) => a.at - b.at), cues: CUES };
}
