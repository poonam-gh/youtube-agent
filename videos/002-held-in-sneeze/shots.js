// WHAT HAPPENS IF YOU HOLD IN A SNEEZE? : the shot list (Deep Dive 3D).
// A shot: { id, at, note, draw(lt, d, t, blit) } : render the 3D frame with E.render(...), call blit() to put it on the
// 2D canvas, then draw 2D overlays. The camera moves in EVERY shot.
import * as THREE from 'three';
import { ctx, W, H, clamp, lerp, seg, eo, eio, eob } from './core/lib.js';
import { L, Wd, T } from './core/timing.js';
import { camera, lightRig } from './core/engine.js';
import { Human } from './core/human.js';
import * as SETS from './core/sets.js';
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
  const CYAN = new THREE.Color('#4FD1E8'), RED = new THREE.Color('#FF3B3B'), YEL = new THREE.Color('#FFD43B');
  const FACE = V3(0.1, 1.68, -0.6);
  const EAR = V3(0.215, 1.60, -0.60), NOSE = V3(0.10, 1.585, -0.47), THROAT = V3(0.03, 1.44, -0.03);

  // escaping air: small cyan motes that travel from the nose to the ear
  const airMat = new THREE.MeshBasicMaterial({ color: '#4FD1E8', transparent: true, opacity: 0.9, depthWrite: false });
  const airGeo = new THREE.SphereGeometry(0.011, 10, 8);
  const air = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(airGeo, airMat.clone()); m.visible = false; K.scene.add(m); return m; });

  // pressure: a ring that grows and turns red, sitting at the throat
  const ringMat = new THREE.MeshBasicMaterial({ color: '#4FD1E8', transparent: true, opacity: 0.0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.007, 8, 56), ringMat);
  ring.rotation.x = Math.PI / 2; ring.visible = false; X.scene.add(ring);

  // the sneeze burst (kitchen): motes thrown forward out of the nose
  const burst = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(airGeo, airMat.clone()); m.visible = false; K.scene.add(m); return m; });

  // ── state ──────────────────────────────────────────────────────────────
  const chest = (h, k) => h.parts[0].scale.set(1 + 0.03 * k, 1 + 0.012 * k, 1 + 0.08 * k);
  const reset = () => {
    hero.pose({}); chest(hero, 0); xh.pose({}); chest(xh, 0); xh.group.scale.setScalar(1);
    xmat.uniforms.uCol.value.copy(CYAN); I.stomach.material.emissiveIntensity = 0.18;
    air.forEach((m) => (m.visible = false)); burst.forEach((m) => (m.visible = false));
    ring.visible = false;
  };
  const kitchenRender = (focus, extra = {}) => E.render(K.scene, cam, { ...KLOOK, focus, ...extra });
  const xray = (focusAt, look, extra = {}) => E.render(X.scene, cam, { ...XLOOK, focus: cam.position.distanceTo(look), ...extra });

  // 1 · HOOK: the sneeze arrives, he pinches it shut
  { const st = cut(0), pn = Wd('pinch', 0) - st;
    add({ id: 'S01', at: st, note: 'face close-up: sneeze builds, hand pinches the nose shut', draw(lt, d, t, blit) {
      reset(); const k = eio(clamp(lt / Math.max(0.4, pn)));
      hero.pose({ head: [-9 * k, 3, 0], spine: [-3 * k, 0, 0], lid: lerp(-0.15, 0.45, k), look: [0, -2],
        shR: [6 * k, 0, 4 * k], elR: [12 * k, 0, 0], shL: [5 * k, 0, 3 * k] });
      chest(hero, 0.9 - 0.6 * k);
      cam.position.copy(lerpV(V3(0.48, 1.76, 0.72), V3(0.34, 1.72, 0.46), eio(lt / d))); cam.lookAt(0.06, 1.66, -0.6); kitchenRender(cam.position.distanceTo(FACE)); blit();
      pill('SNEEZE INCOMING', 540, 300, eob(seg(lt, 0.05, 0.35)) * (1 - eob(seg(lt, pn, pn + 0.3))), '#FFD43B');
    } });
    cue(st, 'whoosh', { gain: 0.5 }); cue(st + pn, 'tock'); }

  // 2 · bad idea
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'medium: head shake, BAD IDEA', draw(lt, d, t, blit) {
      reset(); const n = Math.sin(lt * 9) * (1 - clamp(lt / d)) * 8;
      hero.pose({ head: [3, n, 0], lid: -0.28, look: [0, 0], shR: [6, 0, -4] }); chest(hero, 0.6);
      const a = lerp(0.5, 0.26, eio(lt / d)); cam.position.set(0.1 + Math.sin(a) * 2.0, 1.5, -0.6 + Math.cos(a) * 2.0); cam.lookAt(0.1, 1.3, -0.6); kitchenRender(2.0); blit();
      pill('BAD IDEA', 540, 940, eob(seg(lt, Wd('idea', 1) - st, Wd('idea', 1) - st + 0.25)), '#FF5A5A');
    } });
    cue(st, 'whoosh'); cue(st + 0.2, 'tock'); }

  // 3 · a pressure wave with the exit sealed (x-ray)
  { const st = cut(2), wv = Wd('pressure', 2) - st;
    add({ id: 'S03', at: st, note: 'x-ray torso: chest loads, pressure ring at the throat', draw(lt, d, t, blit) {
      reset(); const b = eio(clamp((lt - wv) / 0.5)); ring.visible = true;
      xh.pose({ head: [-6, 0, 0], spine: [-2 * b, 0, 0], shL: [0, 0, 10 * b], shR: [0, 0, 10 * b] }); chest(xh, 1.2 * b);
      ring.position.copy(THROAT); const s = 0.7 + 0.9 * b + 0.12 * Math.sin(lt * 6);
      ring.scale.set(s, s, 1); ringMat.opacity = 0.55 * b; ringMat.color.copy(CYAN).lerp(RED, 0.25 * b);
      I.lungs.forEach((l) => (l.material.emissiveIntensity = 0.1 + 0.3 * b));
      cam.position.copy(lerpV(V3(0.9, 1.55, 2.2), V3(0.5, 1.46, 1.5), eio(lt / d))); cam.lookAt(0, 1.34, 0); xray(0, V3(0, 1.34, 0)); blit();
      pill('PRESSURE', 800, 560, eob(seg(lt, wv, wv + 0.25)), '#4FD1E8');
    } });
    cue(st, 'whoosh'); cue(st + wv, 'thud', { gain: 0.7 }); }

  // 4 · the air goes looking for another exit (nose to ear, real world)
  { const st = cut(3), vy = Wd('vanish', 3) - st;
    add({ id: 'S04', at: st, note: 'close on the head: cyan motes run from the nose up to the ear', draw(lt, d, t, blit) {
      reset(); const on = eob(seg(lt, vy, vy + 0.3));
      hero.pose({ head: [-4, -6, 0], lid: 0.15, look: [-3, 0], shR: [6, 0, 4], elR: [12, 0, 0] });
      air.forEach((m, i) => {
        const k = ((lt * 0.75 + i / air.length) % 1);
        m.visible = on > 0.05;
        m.position.set(0.10 + 0.125 * k, 1.585 + 0.05 * Math.sin(k * Math.PI) - 0.01 * k, -0.47 - 0.14 * k);
        m.material.opacity = 0.9 * on * Math.sin(k * Math.PI);
        m.scale.setScalar(0.8 + 0.4 * Math.sin(k * Math.PI));
      });
      cam.position.copy(lerpV(V3(0.46, 1.70, 0.30), V3(0.36, 1.66, 0.14), eio(lt / d))); cam.lookAt(0.16, 1.60, -0.58); kitchenRender(0.42); blit();
      label('EUSTACHIAN TUBE', 250, 470, ...screen(EAR, cam), on);
    } });
    cue(st, 'whoosh'); cue(st + vy, 'zip', { gain: 0.55 }); }

  // 5 · ears and sinuses take the hit (x-ray)
  { const st = cut(4), er = Wd('ears', 4) - st, sn = Wd('sinuses', 4) - st;
    add({ id: 'S05', at: st, note: 'x-ray upper body: ear and sinus points glow, two labels', draw(lt, d, t, blit) {
      reset(); ring.visible = true; ring.position.copy(THROAT); const s = 1.3 + 0.1 * Math.sin(lt * 5);
      ring.scale.set(s, s, 1); ringMat.opacity = 0.3; ringMat.color.copy(CYAN).lerp(RED, 0.35);
      xh.pose({ head: [-3, 8, 0] });
      cam.position.copy(lerpV(V3(0.72, 1.62, 2.05), V3(0.46, 1.56, 1.45), eio(lt / d))); cam.lookAt(0, 1.46, 0); xray(0, V3(0, 1.46, 0), { bloom: 0.45, bloomThreshold: 0.6 }); blit();
      label('EARS', 250, 380, ...screen(V3(0.14, 1.60, -0.02), cam), eob(seg(lt, er, er + 0.25)));
      label('SINUSES', 780, 470, ...screen(V3(-0.03, 1.62, -0.06), cam), eob(seg(lt, sn, sn + 0.25)));
    } });
    cue(st, 'whoosh'); cue(st + er, 'tock'); cue(st + sn, 'tock'); }

  // 6 · usually: a popping ear and a headache
  { const st = cut(5), pe = Wd('popping', 5) - st, hd = Wd('headache', 5) - st;
    add({ id: 'S06', at: st, note: 'medium: he presses his ear, mild wince', draw(lt, d, t, blit) {
      reset(); const w = eio(clamp(lt / d));
      hero.pose({ head: [4, -7 * w, 3 * w], lid: 0.3, look: [-4, -1], shR: [34 * w, 0, -12 * w], elR: [62 * w, 0, 0], shL: [4, 0, 2] });
      chest(hero, 0.5);
      const a = lerp(0.42, 0.2, w); cam.position.set(0.1 + Math.sin(a) * 1.7, 1.58, -0.6 + Math.cos(a) * 1.7); cam.lookAt(0.1, 1.42, -0.6); kitchenRender(1.5); blit();
      pill('POPPING EAR', 760, 1060, eob(seg(lt, pe, pe + 0.25)), '#FFD43B');
      pill('HEADACHE', 300, 1180, eob(seg(lt, hd, hd + 0.25)), '#FFD43B');
    } });
    cue(st, 'whoosh'); cue(st + pe, 'pop', { gain: 0.6 }); }

  // 7 · sometimes the pressure has to go somewhere (x-ray, red)
  { const st = cut(6), ps = Wd('pressure', 6) - st;
    add({ id: 'S07', at: st, note: 'x-ray: pressure ring pulses red at the throat', draw(lt, d, t, blit) {
      reset(); const b = eio(clamp((lt - ps) / 0.6)); ring.visible = true; ring.position.copy(THROAT);
      const s = 1.1 + 0.5 * b + 0.14 * Math.abs(Math.sin(lt * 5)); ring.scale.set(s, s, 1);
      ringMat.opacity = 0.45 + 0.2 * b; ringMat.color.copy(CYAN).lerp(RED, 0.35 + 0.5 * b);
      xmat.uniforms.uCol.value.copy(CYAN).lerp(RED, 0.2 * b);
      xh.pose({ head: [-8, 0, 0], spine: [-3 * b, 0, 0] }); chest(xh, 1.4 * b);
      cam.position.copy(lerpV(V3(0.66, 1.6, 1.6), V3(0.44, 1.52, 1.05), eio(lt / d))); cam.lookAt(0, 1.45, 0); xray(0, V3(0, 1.45, 0), { bloom: 0.42, bloomThreshold: 0.62, exposure: 0.86 }); blit();
      pill('NOWHERE TO GO', 540, 300, eob(seg(lt, ps, ps + 0.25)), '#FF5A5A');
    } });
    cue(st, 'whoosh'); cue(st + ps, 'alarm', { dur: 1.1, gain: 0.6 }); }

  // 8 · 2018: a torn pharynx (x-ray, warning - no gore)
  { const st = cut(7), yr = Wd('2018', 7) - st, te = Wd('tore', 7) - st;
    add({ id: 'S08', at: st, note: 'x-ray throat close: red alarm at the pharynx, warning mark', draw(lt, d, t, blit) {
      reset(); xmat.uniforms.uCol.value.copy(CYAN).lerp(RED, 0.45);
      xh.pose({ head: [-12, 4, 0], spine: [-2, 0, 0] });
      const p = eob(seg(lt, te, te + 0.35));
      ring.visible = true; ring.position.set(0.02, 1.46, 0.0); const s = 0.55 + 0.25 * p + 0.05 * Math.sin(lt * 7);
      ring.scale.set(s, s, 1); ringMat.color.copy(RED); ringMat.opacity = 0.75 * p;
      cam.position.copy(lerpV(V3(0.5, 1.6, 1.25), V3(0.34, 1.52, 0.85), eio(lt / d))); cam.lookAt(0, 1.47, 0); xray(0, V3(0, 1.47, 0), { bloom: 0.42, bloomThreshold: 0.62, exposure: 0.84 }); blit();
      pill('2018', 360, 330, eob(seg(lt, yr, yr + 0.25)), '#FFD43B');
      warning(760, 420, eob(seg(lt, te, te + 0.3)) * 0.75);
    } });
    cue(st, 'whoosh'); cue(st + yr, 'tock'); cue(st + te, 'alarm', { dur: 0.9, gain: 0.75 }); }

  // 9 · treated, recovered
  { const st = cut(8), rc = Wd('recovered', 8) - st;
    add({ id: 'S09', at: st, note: 'kitchen: calm nod, recovered', draw(lt, d, t, blit) {
      reset(); const n = Math.sin(clamp(lt / d) * Math.PI) * 5;
      hero.pose({ head: [3 + n, 0, 0], lid: lerp(0.2, -0.1, n / 5), look: [0, 2], shR: [8, 0, -5], shL: [6, 0, 5] });
      chest(hero, 0.7);
      cam.position.copy(lerpV(V3(0.1, 1.56, 1.25), V3(0.1, 1.52, 0.95), eio(lt / d))); cam.lookAt(0.1, 1.36, -0.6); kitchenRender(cam.position.distanceTo(FACE) + 0.3); blit();
      pill('TREATED · OK', 540, 980, eob(seg(lt, rc, rc + 0.3)), '#7CF29A');
    } });
    cue(st, 'whoosh'); cue(st + rc, 'pop', { gain: 0.5 }); }

  // 10 · let it out
  { const st = cut(9), sn = Wd('sneezes', 9) - st;
    add({ id: 'S10', at: st, note: 'kitchen: the sneeze fires, motes throw forward', draw(lt, d, t, blit) {
      reset(); const k = clamp((lt - sn) / 0.35), f = eio(k);
      hero.pose({ head: [-10 + 16 * f, 2, 0], spine: [-2 + 6 * f, 0, 0], lid: lerp(0.4, -0.35, f), look: [0, -3],
        shL: [10 * f, 0, 6], shR: [10 * f, 0, -6] });
      chest(hero, 1.2 - 1.6 * f);
      burst.forEach((m, i) => {
        const ph = clamp((lt - sn) / Math.max(0.5, d - sn));
        const ax = Math.sin(i * 2.4) * 0.55, ay = Math.cos(i * 1.7) * 0.5;
        const sp = 0.7 + 0.5 * ((i * 7) % 5) / 5;
        const r = sp * ph;
        m.visible = k > 0.02 && ph < 0.98;
        m.position.set(0.10 + ax * r * 0.62, 1.585 + ay * r * 0.45 - 0.10 * ph * ph, -0.47 + r * 0.78);
        m.material.opacity = 0.75 * Math.pow(1 - ph, 1.6);
        m.scale.setScalar(0.75 + 0.5 * ph);
      });
      const a = lerp(0.5, 0.34, eio(lt / d)); cam.position.set(0.1 + Math.sin(a) * 1.8, 1.62, -0.6 + Math.cos(a) * 1.8); cam.lookAt(0.1, 1.44, -0.6); kitchenRender(1.7); blit();
      pill('LET IT OUT', 540, 1120, eob(seg(lt, sn, sn + 0.3)), '#FFD43B');
    } });
    cue(st, 'whoosh'); cue(st + sn, 'zip', { gain: 0.8 }); }

  // 11 · into your elbow, not your hands
  { const st = cut(10), el = Wd('elbow', 10) - st, hd = Wd('hands', 10) - st;
    add({ id: 'S11', at: st, note: 'medium: elbow up to the face, two verdicts', draw(lt, d, t, blit) {
      reset(); const w = eio(clamp(lt / 1.1));
      hero.pose({ head: [6, -10 * w, 0], lid: -0.2, look: [-5, 0], shR: [30 * w, 0, -10 * w], elR: [58 * w, 0, 0], shL: [8, 0, 4] });
      chest(hero, 0.6);
      const a = lerp(0.34, 0.16, eio(lt / d)); cam.position.set(0.1 + Math.sin(a) * 1.75, 1.56, -0.6 + Math.cos(a) * 1.75); cam.lookAt(0.1, 1.40, -0.6); kitchenRender(1.55); blit();
      pill('ELBOW  ✓', 360, 1040, eob(seg(lt, el, el + 0.25)), '#7CF29A');
      pill('HANDS  ✗', 740, 1150, eob(seg(lt, hd, hd + 0.25)), '#FF5A5A');
    } });
    cue(st, 'whoosh'); cue(st + el, 'pop', { gain: 0.5 }); }

  return { shots: S.sort((a, b) => a.at - b.at), cues: CUES };
}
