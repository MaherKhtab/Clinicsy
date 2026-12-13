"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { buildCloud, shapes, type Cloud, type Shape } from "./sculpture-shapes";

const vertex = `
attribute vec3 aFrom, aTo, nFrom, nTo;
attribute float aSeed;
uniform float uMorph, uYaw, uPitch, uSize;
varying float vLight, vAlpha;
void main() {
  float t = smoothstep(aSeed * .35, aSeed * .35 + .65, uMorph);
  vec3 p = mix(aFrom, aTo, t);
  vec3 n = mix(nFrom, nTo, t);
  p += normalize(p + .001) * sin(t * 3.14159) * (.1 + aSeed * .3) * step(.001, distance(aFrom, aTo));
  float cy = cos(uYaw), sy = sin(uYaw), cp = cos(uPitch), sp = sin(uPitch);
  mat3 m = mat3(cy, sp * sy, -cp * sy, 0., cp, sp, sy, -sp * cy, cp * cy);
  p = m * p;
  n = m * n;
  float s = 4.2 / (4.2 - p.z);
  gl_Position = vec4(p.xy * s * .77, 0., 1.);
  gl_PointSize = uSize * s * (.75 + aSeed * .6);
  float solid = min(1., length(n) * 2.);
  float light = max(0., dot(n, normalize(vec3(-.45, .65, .6))));
  float rim = pow(1. - min(1., abs(n.z)), 2.);
  vLight = mix(.75 + p.z * .2, light * .85 + rim * .45 + .08, solid);
  vAlpha = mix(.5 + p.z * .3, n.z > -.05 ? .95 : .1, solid);
}`;

const fragment = `
precision mediump float;
uniform vec3 uDeep, uMid, uLit;
varying float vLight, vAlpha;
void main() {
  if (length(gl_PointCoord - .5) > .5) discard;
  vec3 c = vLight < .5 ? mix(uDeep, uMid, max(0., vLight * 2.)) : mix(uMid, uLit, min(1., vLight * 2. - 1.));
  gl_FragColor = vec4(c, 1.) * vAlpha;
}`;

/** Built once per size and shared by every sculpture on the page. */
const built = new Map<string, Cloud>();
function cloudOf(shape: Shape, count: number) {
  const key = `${shape}-${count}`;
  const cloud = built.get(key) ?? buildCloud(shape, count);
  built.set(key, cloud);
  return cloud;
}

const rest = { yaw: -0.42, pitch: 0.16 };
/** Seconds one shape takes to become the next. */
const MORPH = 1.5;

/** A colour token as WebGL numbers, read where the canvas stands so it follows lagoon.css. */
function rgb(el: HTMLElement, token: string) {
  const probe = document.createElement("span");
  probe.style.color = `var(${token})`;
  el.append(probe);
  const [r = 0, g = 0, b = 0] = (getComputedStyle(probe).color.match(/[\d.]+/g) ?? []).map(Number);
  probe.remove();
  return [r / 255, g / 255, b / 255] as const;
}

/**
 * A specialty in 3D, made of points: it sways slowly, leans towards the pointer, can be dragged, and turns into the
 * next shape when `shape` changes. Decorative: whatever picks the shape says it in words.
 * Starts when it comes near the screen, after the first paint, and draws only while on it. With reduced motion or `paused` it stands still and changes shape at once.
 * Without WebGL nothing is drawn and the page reads the same.
 */
export function Sculpture({ shape, paused = false, className }: { shape: Shape; paused?: boolean; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = Boolean(useReducedMotion()) || paused;
  const [near, setNear] = useState(false);
  const live = useRef({ shape, still, wake: () => {} });

  useEffect(() => {
    live.current.shape = shape;
    live.current.still = still;
    live.current.wake();
  }, [shape, still]);

  useEffect(() => {
    if (!canvas.current) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "500px 0px" });
    io.observe(canvas.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    const el = canvas.current;
    const gl = el?.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
    if (!el || !gl) return;
    const state = live.current;
    const count = window.innerWidth < 768 ? 8000 : 18000;
    const cloud = (s: Shape) => cloudOf(s, count);

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const buffers: (WebGLBuffer | null)[] = [];
    const attribute = (name: string, size: number) => {
      const buffer = gl.createBuffer();
      buffers.push(buffer);
      const at = gl.getAttribLocation(program, name);
      return (data: Float32Array) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
      };
    };
    const setFrom = attribute("aFrom", 3);
    const setTo = attribute("aTo", 3);
    const setNormalFrom = attribute("nFrom", 3);
    const setNormalTo = attribute("nTo", 3);
    const seeds = Float32Array.from({ length: count }, (_, i) => (i * 0.618034) % 1);
    attribute("aSeed", 1)(seeds);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const [uMorph, uYaw, uPitch, uSize] = [uniform("uMorph"), uniform("uYaw"), uniform("uPitch"), uniform("uSize")];

    /** Read again on every theme change; cheap enough to do when the canvas wakes. */
    const colours = () => {
      const at = el.parentElement ?? document.body;
      gl.uniform3f(uniform("uDeep"), ...rgb(at, "--sculpture-deep"));
      gl.uniform3f(uniform("uMid"), ...rgb(at, "--sculpture-mid"));
      gl.uniform3f(uniform("uLit"), ...rgb(at, "--sculpture-lit"));
    };
    colours();

    let current = state.shape;
    let to = cloud(current);
    let from = to;
    let morph = 1;
    const load = () => {
      setFrom(from.point);
      setTo(to.point);
      setNormalFrom(from.normal);
      setNormalTo(to.normal);
    };
    load();
    // The other shapes are prepared in quiet moments, so the first change does not stutter.
    const prepare = window.setTimeout(() => shapes.forEach(cloud), 1200);

    /** Where every point is right now, so a change of mind mid-way starts from there without a jump. */
    const freeze = (): Cloud => {
      if (morph >= 1) return to;
      const out: Cloud = { point: new Float32Array(count * 3), normal: new Float32Array(count * 3) };
      for (let i = 0; i < count; i++) {
        const k = Math.min(1, Math.max(0, (morph - seeds[i]! * 0.35) / 0.65));
        const t = k * k * (3 - 2 * k);
        for (let d = i * 3; d < i * 3 + 3; d++) {
          out.point[d] = from.point[d]! + (to.point[d]! - from.point[d]!) * t;
          out.normal[d] = from.normal[d]! + (to.normal[d]! - from.normal[d]!) * t;
        }
      }
      return out;
    };

    let { yaw, pitch } = rest;
    let leanYaw = 0;
    let leanPitch = 0;
    let turn = 0;
    let clock = 0;
    let grab: number | null = null;
    let visible = true;
    let gone = false;
    let frame = 0;
    let last = 0;

    const wake = () => {
      if (!frame && visible && !gone) frame = requestAnimationFrame(draw);
    };
    const draw = (now: number) => {
      frame = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      if (state.shape !== current) {
        from = freeze();
        current = state.shape;
        to = cloud(current);
        morph = 0;
        load();
      }
      if (state.still) morph = 1;
      else {
        morph = Math.min(1, morph + dt / MORPH);
        clock += dt;
      }
      if (grab === null) turn -= turn * Math.min(1, dt * 2.2);
      const ease = state.still ? 1 : Math.min(1, dt * 5);
      yaw += (rest.yaw + Math.sin(clock * 0.45) * 0.42 + leanYaw + turn - yaw) * ease;
      pitch += (rest.pitch + Math.sin(clock * 0.3) * 0.05 + leanPitch - pitch) * ease;
      gl.viewport(0, 0, el.width, el.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uMorph, morph);
      gl.uniform1f(uYaw, yaw);
      gl.uniform1f(uPitch, pitch);
      gl.uniform1f(uSize, Math.max(1.5, el.width / (count > 10000 ? 300 : 230)));
      gl.drawArrays(gl.POINTS, 0, count);
      if (!state.still || Math.abs(turn) > 0.002) wake();
      else last = 0;
    };
    state.wake = wake;

    const resize = new ResizeObserver(() => {
      const dpr = Math.min(1.75, window.devicePixelRatio || 1);
      el.width = Math.max(1, Math.round(el.clientWidth * dpr));
      el.height = Math.max(1, Math.round(el.clientHeight * dpr));
      wake();
    });
    resize.observe(el);
    const seen = new IntersectionObserver(([e]) => {
      visible = Boolean(e?.isIntersecting);
      last = 0;
      wake();
    });
    seen.observe(el);
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const recolour = () => { colours(); wake(); };
    dark.addEventListener("change", recolour);
    const theme = new MutationObserver(recolour);
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });

    const down = (e: PointerEvent) => {
      if (grab !== null) return;
      grab = e.clientX - turn * 180;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (grab !== null) turn = (e.clientX - grab) / 180;
      else if (e.pointerType === "mouse" && !state.still) {
        const box = el.getBoundingClientRect();
        leanYaw = ((e.clientX - box.left) / box.width - 0.5) * 0.7;
        leanPitch = ((e.clientY - box.top) / box.height - 0.5) * 0.5;
      }
      wake();
    };
    const up = () => { grab = null; wake(); };
    const leave = () => { leanYaw = leanPitch = 0; wake(); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);

    return () => {
      gone = true;
      window.clearTimeout(prepare);
      cancelAnimationFrame(frame);
      state.wake = () => {};
      resize.disconnect();
      seen.disconnect();
      theme.disconnect();
      dark.removeEventListener("change", recolour);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
      // The context itself is kept: React may mount this same canvas again.
      buffers.forEach((b) => gl.deleteBuffer(b));
      gl.deleteProgram(program);
    };
  }, [near]);

  return (
    // The canvas is out of flow: its drawing size must never push the column it stands in.
    <div className={cn("relative aspect-square w-full", className)}>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full cursor-grab touch-pan-y active:cursor-grabbing" />
    </div>
  );
}
