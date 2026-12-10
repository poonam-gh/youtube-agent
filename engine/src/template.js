// TEMPLATE SHOT GRAMMAR (Deep Dive 3D).
// One hand-written shot list, driven by a per-video beat sheet. Every generated
// video imports this and passes its own beats, so the look stays consistent while
// the words, labels and accents change.
//
//   import { buildTemplateShots } from './core/template.js';
//   export const buildShots = (E) => buildTemplateShots(E, BEATS);
//
// A beat: { kind, pill, label, col, anchor, tone }
//   kind   'hook' | 'xray' | 'inside' | 'real' | 'warn' | 'ok' | 'advice'
//   pill   short overlay text ('' for none)   col   accent hex
//   label  anatomical label for x-ray shots    anchor 'head'|'chest'|'heart'|'lungs'|'gut'
//   tone   0..1 intensity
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

const ANCHOR = {
  head: V3(0.02, 1.60, -0.04),
  throat: V3(0.03, 1.47, 0.0),
  chest: V3(0.0, 1.38, 0.03),
  heart: V3(0.03, 1.46, 0.05),
  lungs: V3(0.0, 1.47, 0.03),
  gut: V3(0.03, 1.24, 0.03),
};
const ORGANS = ['stomach', 'heart', 'lungs'];

export function buildTemplateShots(E, BEATS) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.08);
  const cam = camera(30);
  const KLOOK = { aperture: 0.003, maxblur: 0.01, bloom: 0.2 };
  const XLOOK = { aperture: 0.0015, bloom: 0.5, bloomThreshold: 0.42, vignette: 0.45 };

  const K = SETS.kitchen(E), hero = new Human({}); hero.group.position.set(0.1, 0, -0.6); K.scene.add(hero.group);
  // the red kettle sits right in the camera's orbit and reads as a floating blob: drop it
  K.scene.traverse((o) => { if (o.isMesh && o.material?.color?.getHexString?.() === 'd9534f') o.visible = false; });
  const X = SETS.xrayStage(E), xh = new Human({}), xmat = SETS.xrayMaterial(); xh.setBodyMaterial(xmat);
  const I = SETS.insides(); xh.spine.add(I.group); X.scene.add(xh.group);
  const CYAN = new THREE.Color('#4FD1E8'), RED = new THREE.Color('#FF3B3B'), GREEN = new THREE.Color('#7CF29A');
  const FACE = V3(0.1, 1.62, -0.6);

  const ringMat = new THREE.MeshBasicMaterial({ color: '#4FD1E8', transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 8, 56), ringMat);
  ring.rotation.x = Math.PI / 2; ring.visible = false; X.scene.add(ring);

  const reset = () => {
    hero.pose({}); xh.pose({}); xh.group.scale.setScalar(1);
    xmat.uniforms.uCol.value.copy(CYAN); ring.visible = false;
    I.stomach.material.emissiveIntensity = 0.18;
    I.heart.material.emissiveIntensity = 0.18;
    I.lungs.forEach((l) => (l.material.emissiveIntensity = 0.1));
  };
  const kitchenRender = (focus, extra = {}) => E.render(K.scene, cam, { ...KLOOK, focus, ...extra });
  const xray = (look, extra = {}) => E.render(X.scene, cam, { ...XLOOK, focus: cam.position.distanceTo(look), ...extra });

  // subtle body motion shared by the real-world shots
  const breathe = (h, t, amp = 0.02) => h.parts[0].scale.set(1 + amp * Math.sin(t * 2.1), 1 + amp * 0.4 * Math.sin(t * 2.1), 1 + amp * 0.5);

  BEATS.forEach((b, i) => {
    const st = cut(i), d = L(i) - st, tone = clamp(b.tone ?? 0.5);
    const kind = b.kind || 'real';
    const pcol = b.col || '#FFD43B';

    if (kind === 'hook') {
      add({ id: `S${i + 1}`, at: st, note: 'hook: face close-up, the question lands', draw(lt, dd, t, blit) {
        reset();
        const k = eio(clamp(lt / Math.max(0.5, d * 0.55)));
        hero.pose({ head: [-8 + 4 * k, 2, 0], spine: [-2 * k, 0, 0], lid: lerp(-0.1, 0.35, k), look: [0, -2], shR: [6 * k, 0, 4], elR: [12 * k, 0, 0], shL: [4, 0, 3] });
        breathe(hero, t, 0.03 * (1 - 0.5 * k));
        cam.position.copy(lerpV(V3(0.62, 1.78, 1.00), V3(0.46, 1.73, 0.72), eio(lt / dd))); cam.lookAt(0.08, 1.58, -0.6);
        kitchenRender(cam.position.distanceTo(FACE)); blit();
        if (b.pill) pill(b.pill, 540, 300, eob(seg(lt, 0.08, 0.4)), pcol);
      } });
      cue(st, 'whoosh', { gain: 0.5 }); cue(st + 0.1, 'tock');
      return;
    }

    if (kind === 'advice' || kind === 'ok') {
      add({ id: `S${i + 1}`, at: st, note: 'resolve: calm in the kitchen', draw(lt, dd, t, blit) {
        reset();
        const n = Math.sin(clamp(lt / dd) * Math.PI) * 5;
        hero.pose({ head: [3 + n, 0, 0], lid: lerp(0.2, -0.08, n / 5), look: [0, 2], shR: [8, 0, -5], shL: [6, 0, 5] });
        breathe(hero, t);
        cam.position.copy(lerpV(V3(0.1, 1.60, 1.75), V3(0.1, 1.55, 1.45), eio(lt / dd))); cam.lookAt(0.1, 1.32, -0.6);
        kitchenRender(cam.position.distanceTo(FACE) + 0.3); blit();
        if (b.pill) pill(b.pill, 540, 1100, eob(seg(lt, Math.min(0.35, dd * 0.3), Math.min(0.65, dd * 0.3 + 0.3))), b.col || '#7CF29A');
      } });
      cue(st, 'whoosh'); cue(st + 0.3, 'pop', { gain: 0.5 });
      return;
    }

    if (kind === 'warn') {
      const a = ANCHOR[b.anchor || 'chest'];
      add({ id: `S${i + 1}`, at: st, note: 'warning: the pressure turns red', draw(lt, dd, t, blit) {
        reset();
        const p = eio(clamp(lt / Math.max(0.5, dd * 0.6)));
        xmat.uniforms.uCol.value.copy(CYAN).lerp(RED, 0.35 * p);
        xh.pose({ head: [-8, 0, 0], spine: [-3 * p, 0, 0] });
        ring.visible = true; ring.position.copy(a);
        const s = 0.8 + 0.4 * p + 0.08 * Math.sin(lt * 6);
        ring.scale.set(s, s, 1); ringMat.color.copy(RED); ringMat.opacity = 0.7 * p;
        cam.position.copy(lerpV(V3(0.78, 1.60, 2.1), V3(0.54, 1.52, 1.55), eio(lt / dd))); cam.lookAt(0, 1.40, 0);
        xray(V3(0, 1.40, 0), { bloom: 0.42, bloomThreshold: 0.62, exposure: 0.86 }); blit();
        if (b.pill) pill(b.pill, 540, 1100, eob(seg(lt, 0.1, 0.4)), '#FF5A5A');
        warning(800, 640, eob(seg(lt, Math.min(0.5, dd * 0.35), Math.min(0.8, dd * 0.35 + 0.3))) * 0.7);
      } });
      cue(st, 'whoosh'); cue(st + 0.2, 'alarm', { dur: 0.9, gain: 0.65 });
      return;
    }

    if (kind === 'inside') {
      const org = b.organ || 'stomach';
      const a = ANCHOR[org] || ANCHOR.gut;
      add({ id: `S${i + 1}`, at: st, note: `inside: macro on the ${org}`, draw(lt, dd, t, blit) {
        reset();
        const p = eio(clamp(lt / dd));
        const o = org === 'lungs' ? I.lungs : I[org];
        const bump = 0.35 + 0.35 * Math.sin(lt * 3.2) * 0.5 + 0.3 * tone;
        if (Array.isArray(o)) o.forEach((m) => (m.material.emissiveIntensity = bump));
        else o.material.emissiveIntensity = bump;
        xmat.uniforms.uCol.value.copy(CYAN).lerp(RED, 0.45);
        xh.pose({ spine: [-2 * Math.sin(lt * 1.6), 0, 0] });
        cam.position.copy(lerpV(V3(a.x + 0.55, a.y + 0.18, a.z + 1.35), V3(a.x + 0.3, a.y + 0.06, a.z + 0.85), p));
        cam.lookAt(a.x, a.y, a.z);
        xray(a, { bloom: 0.3, bloomThreshold: 0.68, exposure: 0.82 }); blit();
        if (b.label) label(b.label, 235, 560, ...screen(a, cam), eob(seg(lt, 0.15, 0.4)));
        if (b.pill) pill(b.pill, 540, 1100, eob(seg(lt, 0.12, 0.42)), pcol);
      } });
      cue(st, 'whoosh'); cue(st + 0.15, 'thud', { gain: 0.55 });
      return;
    }

    if (kind === 'xray') {
      const a = ANCHOR[b.anchor || 'chest'];
      add({ id: `S${i + 1}`, at: st, note: 'x-ray: the body in cyan glass', draw(lt, dd, t, blit) {
        reset();
        const p = eio(clamp(lt / dd));
        ring.visible = true; ring.position.copy(a);
        const s = 0.9 + 0.25 * Math.sin(lt * 2.6) + 0.15 * tone;
        ring.scale.set(s, s, 1); ringMat.color.copy(CYAN); ringMat.opacity = 0.45;
        xh.pose({ head: [-4, 6 * Math.sin(lt * 0.9), 0], spine: [-1.5, 0, 0] });
        cam.position.copy(lerpV(V3(0.92, 1.64, 2.55), V3(0.62, 1.56, 1.95), p)); cam.lookAt(0, 1.40, 0);
        xray(V3(0, 1.40, 0), { bloom: 0.45, bloomThreshold: 0.6 }); blit();
        if (b.label) label(b.label, 235, 520, ...screen(a, cam), eob(seg(lt, 0.15, 0.45)));
        if (b.pill) pill(b.pill, 540, 1100, eob(seg(lt, 0.12, 0.42)), pcol);
      } });
      cue(st, 'whoosh'); cue(st + 0.15, 'tock');
      return;
    }

    // 'real' (default): kitchen, medium, body does the acting
    add({ id: `S${i + 1}`, at: st, note: 'real world: reaction in the kitchen', draw(lt, dd, t, blit) {
      reset();
      const p = eio(clamp(lt / dd)), tw = tone;
      hero.pose({
        head: [3 + 5 * tw * Math.sin(lt * 1.8), -6 * p * tw, 2 * tw], lid: lerp(0.1, 0.4, tw * p), look: [-3 * tw, 0],
        shR: [10 + 14 * tw * p, 0, -6 * tw], elR: [24 + 26 * tw * p, 0, 0], shL: [8, 0, 5],
      });
      breathe(hero, t, 0.025 + 0.02 * tw);
      const ang = lerp(0.44, 0.28, p);
      cam.position.set(0.1 + Math.sin(ang) * 2.45, 1.56 - 0.03 * tw, -0.6 + Math.cos(ang) * 2.45); cam.lookAt(0.1, 1.30, -0.6);
      kitchenRender(2.1); blit();
      if (b.pill) pill(b.pill, 540, 1100, eob(seg(lt, 0.12, 0.42)), pcol);
    } });
    cue(st, 'whoosh'); cue(st + 0.15, 'tock', { gain: 0.6 });
  });

  return { shots: S.sort((a, b) => a.at - b.at), cues: CUES };
}
