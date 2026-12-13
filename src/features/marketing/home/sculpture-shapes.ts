/**
 * The three specialties with a ready-made website template, as point clouds: a tooth, an eye and a drop.
 * Every cloud has the same number of points, so any shape can turn into any other point by point.
 *
 * The idea of a seeded, morphing 3D point cloud (and the mulberry32 generator) comes from
 * "ink-orbit-saas-template", Copyright (c) Kedhareswer Naidu, https://kedhar.pages.dev, MIT License.
 */
export const shapes = ["dental", "eye", "derma"] as const;
export type Shape = (typeof shapes)[number];

/** Points and normals, x y z each. A zero normal means "no surface": the orbit and fine lines. */
export type Cloud = { point: Float32Array; normal: Float32Array };
type V3 = [number, number, number];

/** Share of the points that draw the clock face orbiting every shape. */
const ORBIT = 0.09;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smoothMin = (a: number, b: number, k: number) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};

/** Distance to a molar: a rounded crown with a crossed groove, and two tapering roots. */
function tooth(x: number, y: number, z: number) {
  const groove = 0.15 * (Math.exp((-x * x) / 0.03) + 0.6 * Math.exp((-z * z) / 0.03)) * clamp((y - 0.2) / 0.5, 0, 1);
  const waist = 1 + 0.16 * clamp((0.35 - y) / 0.5, 0, 1);
  const qx = Math.max(Math.abs(x) * waist - 0.4, 0);
  const qy = Math.max(Math.abs(y + groove - 0.42) - 0.2, 0);
  const qz = Math.max(Math.abs(z) * waist - 0.28, 0);
  let d = Math.hypot(qx, qy, qz) - 0.28;
  for (const side of [-1, 1]) {
    // Tapered capsule from the crown down to the tip.
    const ax = 0.33 * side;
    const bx = 0.45 * side;
    const ay = 0.1;
    const by = -0.95;
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1);
    d = smoothMin(d, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t, z * 0.85) - (0.27 - 0.19 * t), 0.16);
  }
  return d;
}

/** Walks a random point onto the tooth's surface and reads the normal there. */
function onTooth(rand: () => number): [V3, V3] {
  const e = 0.004;
  for (;;) {
    let p: V3 = [(rand() * 2 - 1) * 0.85, rand() * 2.2 - 1.15, (rand() * 2 - 1) * 0.7];
    let n: V3 = [0, 0, 1];
    for (let i = 0; i < 6; i++) {
      const [x, y, z] = p;
      const d = tooth(x, y, z);
      const g: V3 = [tooth(x + e, y, z) - d, tooth(x, y + e, z) - d, tooth(x, y, z + e) - d];
      const l = Math.hypot(...g) || 1;
      n = [g[0] / l, g[1] / l, g[2] / l];
      p = [x - n[0] * d, y - n[1] * d, z - n[2] * d];
    }
    if (Math.abs(tooth(...p)) < 0.01) return [p, n];
  }
}

const lid = (x: number) => 0.56 * Math.pow(Math.max(0, 1 - x * x), 0.85);
const bulge = (x: number, y: number) => Math.sqrt(Math.max(0, 1.45 - x * x - y * y)) - 0.85;

function onEye(rand: () => number): [V3, V3] {
  const kind = rand();
  if (kind < 0.4) {
    // Iris: fine spokes around an empty pupil, standing a little proud of the eye.
    const a = (Math.floor(rand() * 72) / 72) * Math.PI * 2 + (rand() - 0.5) * 0.05;
    const edge = rand();
    const r = edge < 0.22 ? 0.4 + rand() * 0.02 : edge < 0.4 ? 0.16 + rand() * 0.02 : 0.17 + rand() * 0.23;
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    return [[x, y, bulge(x, y) + 0.05], [x * 0.9, y * 0.9, 0.8]];
  }
  if (kind < 0.7) {
    // Both lid lines.
    const x = (rand() * 2 - 1) * 0.999;
    const up = rand() < 0.6 ? 1 : -1;
    const y = up * lid(x) + (rand() - 0.5) * 0.06;
    return [[x, y, bulge(x, y) + (rand() - 0.5) * 0.05], [x * 0.3, up * 0.6, 0.75]];
  }
  if (kind < 0.8) {
    // Upper lashes.
    const x = (Math.floor(rand() * 19) / 18) * 1.6 - 0.8;
    const t = rand();
    return [[x * (1 + t * 0.22), lid(x) + t * 0.24, bulge(x, lid(x)) + t * 0.12], [0, 0.4, 0.9]];
  }
  // The white of the eye.
  for (;;) {
    const [x, y] = [rand() * 2 - 1, (rand() * 2 - 1) * 0.56];
    if (Math.abs(y) < lid(x) && Math.hypot(x, y) > 0.43) return [[x, y, bulge(x, y)], [x * 0.75, y * 0.75, 0.75]];
  }
}

const dropRadius = (t: number) => 0.8 * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.6);

function onDrop(rand: () => number): [V3, V3] {
  const a = rand() * Math.PI * 2;
  if (rand() < 0.24) {
    // Ripples where it meets the skin.
    const r = 0.4 + Math.floor(rand() * 3) * 0.25 + (rand() - 0.5) * 0.03;
    return [[Math.cos(a) * r, -0.98, Math.sin(a) * r], [0, 0, 0]];
  }
  for (;;) {
    const t = 0.02 + rand() * (Math.PI - 0.04);
    const r = dropRadius(t);
    if (rand() * 0.75 > r + 0.04) continue;
    const slope = (dropRadius(t + 0.01) - dropRadius(t - 0.01)) / 0.02;
    const nr = 0.92 * Math.sin(t);
    const l = Math.hypot(nr, slope) || 1;
    return [[Math.cos(a) * r, 0.14 + 0.92 * Math.cos(t), Math.sin(a) * r], [(Math.cos(a) * nr) / l, slope / l, (Math.sin(a) * nr) / l]];
  }
}

const surface: Record<Shape, (rand: () => number) => [V3, V3]> = { dental: onTooth, eye: onEye, derma: onDrop };

/** A clock face lying around the shape: twelve hour marks on a thin ring, with the page's 10:30 as the one dense knot. */
function onOrbit(rand: () => number): V3 {
  const kind = rand();
  const knot = kind < 0.22;
  const mark = !knot && kind < 0.55;
  const hour = knot ? 10.5 + (rand() - 0.5) * 0.12 : mark ? Math.floor(rand() * 12) + (rand() - 0.5) * 0.03 : rand() * 12;
  const r = 1.17 + (knot ? (rand() - 0.5) * 0.07 : mark ? (rand() - 0.5) * 0.08 : 0);
  const a = (hour / 12) * Math.PI * 2;
  const z = -Math.cos(a) * r;
  return [Math.sin(a) * r, z * -0.28, z * 0.96];
}

export function buildCloud(shape: Shape, count: number): Cloud {
  const rand = mulberry32(1030 + shapes.indexOf(shape) * 97);
  const orbitRand = mulberry32(1030);
  const point = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const orbit = Math.floor(count * ORBIT);
  for (let i = 0; i < count; i++) {
    // The orbit is identical in every shape, so it stays still while the shape changes.
    const [p, n]: [V3, V3] = i < orbit ? [onOrbit(orbitRand), [0, 0, 0]] : surface[shape](rand);
    point.set(p, i * 3);
    normal.set(n, i * 3);
  }
  return { point, normal };
}
