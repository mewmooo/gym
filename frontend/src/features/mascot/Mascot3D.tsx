import { useEffect, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  WebGLRenderer,
} from 'three';
import { cn } from '@/lib/utils';
import { DEFAULT_FOCUS_COLOR, auraIntensityForTier, getMascotTier, normalizeLevel } from './useMascotTier';

/**
 * Mascot3D — a lightweight, PRIMITIVE-BASED (three.js) stand-in for the
 * targeted GLB + morph-target avatar described in the Design Context Document.
 *
 * This procedural rig is intentionally used instead of a downloaded `.glb` so
 * the mascot ships offline (PWA), has zero asset-loading latency and stays tiny.
 * The *ideal* pipeline is a rigged GLB with morph targets / blend shapes driven
 * by the same `level` + `mood` contract; when that asset lands it can replace
 * the internals of this component behind the SAME public API (no caller change).
 *
 * Public contract:
 *  - `level`      → tier + smooth muscle growth (see `useMascotTier`).
 *  - `mood`       → animation state (pose / motion).
 *  - `focusColor` → tier-5 outfit trim colour (active fitness focus colour).
 */

/** Animation states. `'tired'` is a deprecated alias of `'recovery'`. */
export type MascotMood =
  | 'idle' // breathing, occasional stretch, glance at viewer
  | 'speaking' // talking gestures, head nods
  | 'thinking' // hand-to-chin while AI processes
  | 'hype' // celebration: fist pump, XP particles
  | 'recovery' // low energy: relaxed / sitting posture, light stretching
  | 'alert' // serious face + stop/caution gesture (Safety Guard)
  | 'happy' // cheerful bounce
  | 'flex' // double-biceps hold
  | 'tired'; // deprecated alias → 'recovery'

/** Canonical moods that actually have motion targets. */
export type MascotMoodCanonical = Exclude<MascotMood, 'tired'>;

/** All canonical moods, in display order. */
export const MASCOT_MOODS: readonly MascotMoodCanonical[] = [
  'idle',
  'speaking',
  'thinking',
  'hype',
  'recovery',
  'alert',
  'happy',
  'flex',
];

/** Normalise a mood, mapping the legacy `'tired'` alias onto `'recovery'`. */
export function resolveMascotMood(mood: MascotMood): MascotMoodCanonical {
  return mood === 'tired' ? 'recovery' : mood;
}

export interface Mascot3DProps {
  /** 1..inf user global level. */
  level: number;
  /** Rendered square size in px. Default 220. */
  size?: number;
  /** Animation mood. Default 'idle'. */
  mood?: MascotMood;
  /** Slow turntable spin when the user is not dragging. Default true. */
  autoRotate?: boolean;
  /** Enable drag-to-orbit + tap-to-greet. Default true. */
  interactive?: boolean;
  /** Tier-5 trim / aura accent colour (active fitness focus). Default brand cyan. */
  focusColor?: string;
  className?: string;
  onReady?: () => void;
}

const TAU = Math.PI * 2;

/** Base camera polar angle (from +Y) that recreates the classic 3/4 framing. */
const BASE_POLAR = 1.385; // ≈ 79.3°
const MIN_POLAR = MathUtils.degToRad(70);
const MAX_POLAR = MathUtils.degToRad(110);
const ORBIT_AZIMUTH_SENS = 0.008;
const ORBIT_POLAR_SENS = 0.006;
const GREETING_DURATION = 1.2; // seconds

// ── Environment probes ────────────────────────────────────────────────────────

function supportsWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// ── Mood motion targets ───────────────────────────────────────────────────────

interface MotionParams {
  /** Vertical torso scale amplitude (0.022 = ±2.2%). */
  breathAmp: number;
  /** Breaths per second. */
  breathSpeed: number;
  headBobAmp: number;
  headBobSpeed: number;
  /** Arm pendulum amplitude in radians (swings the resting pose). */
  armSwayAmp: number;
  armSwaySpeed: number;
  /** Whole-body hop amplitude in world units. */
  bounceAmp: number;
  bounceSpeed: number;
  /** 0..1 double-biceps blend (overrides arm angles). */
  flex: number;
  /** 0..1 drooped-shoulder / deflated blend. */
  droop: number;
  /** Head pitch in radians (positive = looking down). */
  headTilt: number;
  /** Head yaw offset in radians (positive = looking to the character's left). */
  headYaw: number;
  /** Torso twist amplitude in radians. */
  twistAmp: number;
  /** Base shoulder pitch: lifts the arm forward/up (radians). */
  armLiftL: number;
  armLiftR: number;
  /** Base outward arm spread added to the resting pose (radians). */
  armSpread: number;
  /** Base elbow bend (radians). */
  elbowL: number;
  elbowR: number;
  /** Forward torso lean (radians, + = forward). */
  lean: number;
  /** Lowered / sitting torso offset in world units. */
  crouch: number;
  /** Extra celebratory energy: raises arms and lights up aura + XP particles. */
  pulseFx: number;
  /** Global time multiplier. */
  speed: number;
}

const MOOD_TARGETS: Record<MascotMoodCanonical, MotionParams> = {
  // Neutral standing; soft idle breathing + occasional glance.
  idle: {
    breathAmp: 0.022,
    breathSpeed: 1 / 3,
    headBobAmp: 0.022,
    headBobSpeed: 1 / 2.6,
    armSwayAmp: 0.075,
    armSwaySpeed: 1 / 2.6,
    bounceAmp: 0.005,
    bounceSpeed: 1 / 2.6,
    flex: 0,
    droop: 0,
    headTilt: 0.02,
    headYaw: 0,
    twistAmp: 0.035,
    armLiftL: 0,
    armLiftR: 0,
    armSpread: 0,
    elbowL: 0.24,
    elbowR: 0.24,
    lean: 0,
    crouch: 0,
    pulseFx: 0,
    speed: 1,
  },
  // Friendly talk: hands up front, animated nods, lively gesture.
  speaking: {
    breathAmp: 0.026,
    breathSpeed: 1 / 2,
    headBobAmp: 0.055,
    headBobSpeed: 1 / 1.05,
    armSwayAmp: 0.22,
    armSwaySpeed: 1 / 1.1,
    bounceAmp: 0.008,
    bounceSpeed: 1 / 2,
    flex: 0,
    droop: 0,
    headTilt: -0.02,
    headYaw: 0.05,
    twistAmp: 0.05,
    armLiftL: 0.95,
    armLiftR: 0.95,
    armSpread: -0.04,
    elbowL: 1.15,
    elbowR: 1.15,
    lean: 0.01,
    crouch: 0,
    pulseFx: 0,
    speed: 1.05,
  },
  // Hand to chin, head cocked, slow contemplative motion.
  thinking: {
    breathAmp: 0.02,
    breathSpeed: 1 / 3.4,
    headBobAmp: 0.014,
    headBobSpeed: 1 / 2.6,
    armSwayAmp: 0.03,
    armSwaySpeed: 1 / 3,
    bounceAmp: 0.002,
    bounceSpeed: 1 / 2,
    flex: 0,
    droop: 0.15,
    headTilt: 0.06,
    headYaw: 0.26,
    twistAmp: 0.03,
    armLiftL: 0.3,
    armLiftR: 1.28,
    armSpread: -0.02,
    elbowL: 0.35,
    elbowR: 1.9,
    lean: 0.02,
    crouch: 0,
    pulseFx: 0,
    speed: 0.85,
  },
  // Celebration: fist pump overhead, big hops, XP particles.
  hype: {
    breathAmp: 0.03,
    breathSpeed: 1 / 1.6,
    headBobAmp: 0.05,
    headBobSpeed: 1 / 1,
    armSwayAmp: 0.2,
    armSwaySpeed: 1 / 0.9,
    bounceAmp: 0.05,
    bounceSpeed: 1 / 0.6,
    flex: 0.15,
    droop: 0,
    headTilt: -0.12,
    headYaw: 0,
    twistAmp: 0.09,
    armLiftL: 2.3,
    armLiftR: 2.3,
    armSpread: 0.3,
    elbowL: 0.75,
    elbowR: 0.75,
    lean: -0.03,
    crouch: 0,
    pulseFx: 1,
    speed: 1.3,
  },
  // Low energy: sitting / slouched, head down, slow shallow breathing.
  recovery: {
    breathAmp: 0.014,
    breathSpeed: 1 / 4.6,
    headBobAmp: 0.01,
    headBobSpeed: 1 / 3.6,
    armSwayAmp: 0.025,
    armSwaySpeed: 1 / 3.6,
    bounceAmp: 0,
    bounceSpeed: 1 / 3,
    flex: 0,
    droop: 1,
    headTilt: 0.28,
    headYaw: 0.05,
    twistAmp: 0.015,
    armLiftL: 0.12,
    armLiftR: 0.12,
    armSpread: -0.12,
    elbowL: 0.4,
    elbowR: 0.4,
    lean: 0.12,
    crouch: 0.16,
    pulseFx: 0,
    speed: 0.7,
  },
  // Safety Guard: upright, serious, right arm out in a stop / caution gesture.
  alert: {
    breathAmp: 0.024,
    breathSpeed: 1 / 3,
    headBobAmp: 0.012,
    headBobSpeed: 1 / 3,
    armSwayAmp: 0.02,
    armSwaySpeed: 1 / 2.8,
    bounceAmp: 0,
    bounceSpeed: 1 / 3,
    flex: 0,
    droop: 0,
    headTilt: -0.02,
    headYaw: 0,
    twistAmp: 0.01,
    armLiftL: 0.1,
    armLiftR: 1.55,
    armSpread: 0.02,
    elbowL: 0.2,
    elbowR: 0.25,
    lean: 0.03,
    crouch: 0,
    pulseFx: 0.5,
    speed: 1,
  },
  // Cheerful bounce (kept).
  happy: {
    breathAmp: 0.03,
    breathSpeed: 1 / 1.8,
    headBobAmp: 0.06,
    headBobSpeed: 1 / 1.15,
    armSwayAmp: 0.17,
    armSwaySpeed: 1 / 1.35,
    bounceAmp: 0.036,
    bounceSpeed: 1 / 0.75,
    flex: 0.16,
    droop: 0,
    headTilt: -0.08,
    headYaw: 0,
    twistAmp: 0.07,
    armLiftL: 0.25,
    armLiftR: 0.25,
    armSpread: 0.12,
    elbowL: 0.5,
    elbowR: 0.5,
    lean: -0.02,
    crouch: 0,
    pulseFx: 0.3,
    speed: 1,
  },
  // Double-biceps hold (kept).
  flex: {
    breathAmp: 0.028,
    breathSpeed: 1 / 2.4,
    headBobAmp: 0.018,
    headBobSpeed: 1 / 2.2,
    armSwayAmp: 0.02,
    armSwaySpeed: 1 / 2.2,
    bounceAmp: 0.005,
    bounceSpeed: 1 / 2,
    flex: 1,
    droop: 0,
    headTilt: -0.06,
    headYaw: 0,
    twistAmp: 0.11,
    armLiftL: 0,
    armLiftR: 0,
    armSpread: 0,
    elbowL: 0.24,
    elbowR: 0.24,
    lean: 0,
    crouch: 0,
    pulseFx: 0.15,
    speed: 1,
  },
};

function cloneParams(p: MotionParams): MotionParams {
  return { ...p };
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

// ── Rig description ───────────────────────────────────────────────────────────

interface MascotRig {
  /** Spinning parent (character only). */
  turntable: Group;
  /** Static parent for the ground shadow + aura ring + particles. */
  stage: Group;
  root: Group;
  body: Group;
  chest: Group;
  headPivot: Group;
  eyeL: Mesh;
  eyeR: Mesh;
  armL: Group;
  armR: Group;
  elbowL: Group;
  elbowR: Group;
  aura: Group;
  auraMats: MeshBasicMaterial[];
  trimMats: MeshStandardMaterial[];
  particles: Group;
  particleMeshes: Mesh[];
  baseHeadY: number;
  baseShoulderY: number;
}

interface BuildResult {
  rig: MascotRig;
  disposables: Array<{ dispose: () => void }>;
}

/** Radial growth helper: `base` scaled by a weighted fraction of muscle growth. */
function grow(base: number, weight: number, muscleScale: number): number {
  return base * (1 + (muscleScale - 1) * weight);
}

// ── Skeleton landmarks (world units; level-1 baseline) ────────────────────────

const L = {
  footY: 0.055,
  ankleY: 0.16,
  kneeY: 0.54,
  hipY: 0.86,
  waistY: 1.06,
  chestY: 1.3,
  chestH: 0.245,
  chestW: 0.275,
  chestD: 0.185,
  shoulderY: 1.38,
  neckY: 1.54,
  headY: 1.85,
  headR: 0.27,
} as const;

const FACE_Z = L.headR * 0.9;

function buildMascot(level: number, focusColor: string): BuildResult {
  const tierInfo = getMascotTier(level);
  const muscle = tierInfo.muscleScale;
  const tier = tierInfo.tier;
  const auraIntensity = auraIntensityForTier(tier);
  const auraColor = new Color(tierInfo.auraColor);
  const focus = new Color(focusColor || DEFAULT_FOCUS_COLOR);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const makeMesh = (geo: BufferGeometry, mat: Material): Mesh => new Mesh(track(geo), track(mat));

  // ── Palette ──
  const skinMat = track(new MeshStandardMaterial({ color: 0xd0966d, roughness: 0.6, metalness: 0.03 }));
  const hairMat = track(new MeshStandardMaterial({ color: 0x2a1e19, roughness: 0.72, metalness: 0.04 }));
  const eyeMat = track(new MeshStandardMaterial({ color: 0x1a2030, roughness: 0.14, metalness: 0.25 }));
  const eyeHiMat = track(
    new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.2 }),
  );
  const mouthMat = track(new MeshStandardMaterial({ color: 0x7a3a36, roughness: 0.5 }));
  const shoeMat = track(new MeshStandardMaterial({ color: 0x232a36, roughness: 0.7, metalness: 0.08 }));
  const soleMat = track(new MeshStandardMaterial({ color: 0xeef2f7, roughness: 0.55, metalness: 0.05 }));
  const pantsMat = track(new MeshStandardMaterial({ color: 0x2f3642, roughness: 0.92, metalness: 0.02 }));
  const shortsMat = track(
    new MeshStandardMaterial({ color: tier === 2 ? 0x0e6b74 : 0x262d3a, roughness: 0.84, metalness: 0.04 }),
  );

  // ── Outfit base colour per tier (Design Context §B) ──
  const outfitColors: Record<number, number> = {
    1: 0x9aa3b2, // Everyday Casual Sport — soft cotton grey
    2: 0x0e7c86, // Modern Gym Rookie — teal compression
    3: 0x12333d, // Techwear Athlete — dark dri-fit
    4: 0x1c2531, // Pro Performance Gear — graphite
    5: 0x10171f, // Cyber-Sport RPG Elite — near-black
  };
  const shirtMat = track(
    new MeshStandardMaterial({
      color: outfitColors[tier],
      roughness: tier >= 4 ? 0.5 : 0.78,
      metalness: tier >= 4 ? 0.35 : 0.04,
    }),
  );

  // Trim / emissive accent. Tier 5 follows the active fitness focus colour.
  const trimColor = tier >= 5 ? focus.clone() : tier === 4 ? new Color(0xfbbf24) : tier === 3 ? new Color(0x00e5ff) : new Color(0xa78bfa);
  const trimMat = track(
    new MeshStandardMaterial({
      color: tier >= 5 ? 0x0c1720 : 0x1b202c,
      emissive: trimColor,
      emissiveIntensity: tier >= 5 ? 0.85 : tier === 4 ? 0.8 : tier === 3 ? 1.0 : 0.4,
      roughness: 0.4,
      metalness: 0.45,
    }),
  );

  // ── Scene graph ──
  const stage = new Group();
  const turntable = new Group();
  const root = new Group();
  turntable.add(root);
  stage.add(turntable);
  const body = new Group();
  root.add(body);
  const chest = new Group();
  body.add(chest);

  // ── Level-driven proportions ──
  const chestW = grow(0.252, 0.8, muscle);
  const chestH = grow(L.chestH, 0.18, muscle);
  const chestD = grow(L.chestD, 0.8, muscle);
  const waistW = grow(0.19, 0.3, muscle);
  const hipW = grow(0.205, 0.22, muscle);
  const upperArmR = grow(0.07, 1.3, muscle);
  const foreArmR = grow(0.06, 1.1, muscle);
  const thighR = grow(0.1, 0.85, muscle);
  const shinR = grow(0.079, 0.7, muscle);
  const deltR = grow(0.088, 1.3, muscle);
  const shoulderX = chestW * 0.94;

  // ── Torso ──
  const chestMesh = makeMesh(new SphereGeometry(1, 28, 22), skinMat);
  chestMesh.scale.set(chestW, chestH, chestD);
  chestMesh.position.y = L.chestY;
  chest.add(chestMesh);

  const waistMesh = makeMesh(new SphereGeometry(1, 24, 16), skinMat);
  waistMesh.scale.set(waistW, 0.145, chestD * 0.88);
  waistMesh.position.y = L.waistY;
  chest.add(waistMesh);

  const hipMesh = makeMesh(new SphereGeometry(1, 24, 16), skinMat);
  hipMesh.scale.set(hipW, 0.13, chestD * 0.86);
  hipMesh.position.y = L.hipY + 0.02;
  chest.add(hipMesh);

  // Trapezius slope — flattens into the shoulder line rather than poking out.
  for (const side of [-1, 1]) {
    const trap = makeMesh(new SphereGeometry(1, 16, 12), skinMat);
    trap.scale.set(grow(0.07, 1.15, muscle), grow(0.022, 1.7, muscle), chestD * 0.5);
    trap.position.set(side * grow(0.08, 0.6, muscle), L.chestY + chestH * 0.82, -0.025);
    chest.add(trap);
  }

  // Lats — widen the upper torso into a V as levels climb.
  for (const side of [-1, 1]) {
    const lat = makeMesh(new SphereGeometry(1, 18, 14), skinMat);
    lat.scale.set(grow(0.062, 1.2, muscle), grow(0.115, 1.0, muscle), chestD * 0.68);
    lat.position.set(side * chestW * 0.82, L.chestY - chestH * 0.12, -0.01);
    chest.add(lat);
  }

  // ── Neck + head ──
  const neck = makeMesh(new CylinderGeometry(0.072, 0.086, 0.19, 18), skinMat);
  neck.position.y = L.neckY;
  chest.add(neck);

  const headPivot = new Group();
  headPivot.position.set(0, L.headY, 0);
  body.add(headPivot);

  const skull = makeMesh(new SphereGeometry(L.headR, 34, 26), skinMat);
  skull.scale.set(1, 1.03, 0.96);
  headPivot.add(skull);

  // Softer jaw / chin mass.
  const jaw = makeMesh(new SphereGeometry(L.headR * 0.86, 24, 18), skinMat);
  jaw.scale.set(0.9, 0.72, 0.88);
  jaw.position.set(0, -L.headR * 0.46, L.headR * 0.08);
  headPivot.add(jaw);

  // Hair: a cap that sits just above the brow line, plus a rear mass.
  const hairCap = makeMesh(
    new SphereGeometry(L.headR * 1.03, 32, 22, 0, TAU, 0, Math.PI * 0.4),
    hairMat,
  );
  hairCap.scale.set(1.02, 1.04, 1.03);
  hairCap.position.y = -0.006;
  headPivot.add(hairCap);

  const hairBack = makeMesh(
    new SphereGeometry(L.headR * 1.025, 28, 20, Math.PI, Math.PI, 0, Math.PI * 0.84),
    hairMat,
  );
  hairBack.scale.set(1.0, 1.01, 1.0);
  headPivot.add(hairBack);

  // Sideburns tie the front hairline into the rear mass.
  for (const side of [-1, 1]) {
    const sideburn = makeMesh(new SphereGeometry(0.05, 14, 12), hairMat);
    sideburn.scale.set(0.45, 1.5, 0.9);
    sideburn.position.set(side * L.headR * 0.94, L.headR * 0.1, -0.02);
    headPivot.add(sideburn);
  }

  for (const side of [-1, 1]) {
    const ear = makeMesh(new SphereGeometry(0.052, 14, 12), skinMat);
    ear.scale.set(0.4, 1, 0.68);
    ear.position.set(side * L.headR * 0.97, -0.012, -0.008);
    headPivot.add(ear);
  }

  // Face features sit slightly proud of the skull so they never z-fight.
  const eyeGeo = new SphereGeometry(0.046, 20, 16);
  const eyeL = makeMesh(eyeGeo, eyeMat);
  eyeL.scale.set(0.82, 1.0, 0.6);
  eyeL.position.set(-0.092, 0.008, FACE_Z);
  headPivot.add(eyeL);

  const eyeR = makeMesh(eyeGeo, eyeMat);
  eyeR.scale.set(0.82, 1.0, 0.6);
  eyeR.position.set(0.092, 0.008, FACE_Z);
  headPivot.add(eyeR);

  for (const side of [-1, 1]) {
    const sparkle = makeMesh(new SphereGeometry(0.0135, 10, 8), eyeHiMat);
    sparkle.position.set(side * 0.092 + 0.015, 0.028, FACE_Z + 0.028);
    headPivot.add(sparkle);

    const brow = makeMesh(new BoxGeometry(0.068, 0.014, 0.016), hairMat);
    brow.position.set(side * 0.094, 0.076, FACE_Z + 0.002);
    brow.rotation.z = side * 0.13;
    headPivot.add(brow);
  }

  const nose = makeMesh(new SphereGeometry(0.032, 14, 12), skinMat);
  nose.scale.set(0.85, 0.72, 0.8);
  nose.position.set(0, -0.04, FACE_Z + 0.012);
  headPivot.add(nose);

  const smile = makeMesh(new TorusGeometry(0.048, 0.0085, 8, 20, Math.PI), mouthMat);
  smile.position.set(0, -L.headR * 0.34, FACE_Z - 0.002);
  smile.rotation.z = Math.PI;
  smile.scale.set(1, 0.8, 1);
  headPivot.add(smile);

  // ── Arms ──
  const upperArmLen = 0.185;
  const foreArmLen = 0.175;

  // Sleeved tiers: thin casual tee sleeve (1), dri-fit (3), cyber suit (5).
  const sleeveStyle: 'none' | 'short' | 'long' = tier === 1 ? 'short' : tier === 3 || tier >= 5 ? 'long' : 'none';
  const deltClothed = sleeveStyle !== 'none';

  const buildArm = (side: -1 | 1): { shoulder: Group; elbow: Group } => {
    const shoulder = new Group();
    shoulder.position.set(side * shoulderX, L.shoulderY, 0);
    body.add(shoulder);

    const delt = makeMesh(new SphereGeometry(deltR, 22, 18), deltClothed ? shirtMat : skinMat);
    delt.scale.set(1.0, 1.08, 1.0);
    delt.position.y = -deltR * 0.1;
    shoulder.add(delt);

    // Single continuous upper arm — one capsule keeps the silhouette clean.
    const upper = makeMesh(new CapsuleGeometry(upperArmR, upperArmLen + upperArmR * 1.1, 10, 20), skinMat);
    upper.position.y = -(upperArmLen * 0.5 + upperArmR * 1.15);
    shoulder.add(upper);

    // Bicep peak — a second, faster-growing muscle mass.
    const bicep = makeMesh(new SphereGeometry(grow(0.048, 1.7, muscle), 16, 12), skinMat);
    bicep.scale.set(0.82, 1.5, 0.86);
    bicep.position.set(side * upperArmR * 0.12, -(upperArmLen * 0.45 + upperArmR * 1.0), 0.006);
    shoulder.add(bicep);

    const elbow = new Group();
    elbow.position.y = -(upperArmLen + upperArmR * 1.95);
    shoulder.add(elbow);

    const fore = makeMesh(new CapsuleGeometry(foreArmR, foreArmLen + foreArmR * 1.2, 10, 20), skinMat);
    fore.position.y = -(foreArmLen * 0.5 + foreArmR * 0.85);
    elbow.add(fore);

    const hand = makeMesh(new SphereGeometry(grow(0.06, 0.85, muscle), 18, 14), skinMat);
    hand.scale.set(0.85, 1.15, 0.78);
    hand.position.y = -(foreArmLen + foreArmR * 1.5);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const armL = buildArm(1);
  const armR = buildArm(-1);

  // ── Legs (built directly in world space; they never animate) ──
  const legs = new Group();
  root.add(legs);
  const legX = grow(0.108, 0.3, muscle);
  const wearsJoggers = tier === 1; // Everyday Casual Sport = jogger pants
  const wearsSportShoes = tier === 1 || tier === 3 || tier >= 5;

  for (const side of [-1, 1]) {
    const x = side * legX;
    const legMat = wearsJoggers ? pantsMat : skinMat;

    const thigh = makeMesh(new CapsuleGeometry(thighR, 0.26, 8, 18), legMat);
    thigh.position.set(x, L.hipY - 0.16, 0);
    legs.add(thigh);

    const knee = makeMesh(new SphereGeometry(shinR * 1.12, 16, 12), legMat);
    knee.position.set(x, L.kneeY, 0.008);
    legs.add(knee);

    const shin = makeMesh(new CapsuleGeometry(shinR, 0.3, 8, 18), legMat);
    shin.position.set(x, L.kneeY - 0.2, 0);
    legs.add(shin);

    if (wearsJoggers) {
      const cuff = makeMesh(new CylinderGeometry(shinR * 1.2, shinR * 1.3, 0.08, 18), pantsMat);
      cuff.position.set(x, L.ankleY + 0.02, 0);
      legs.add(cuff);
    }

    const shoeMeshMat = shoeMat;
    const foot = makeMesh(new BoxGeometry(0.135, 0.105, 0.235), shoeMeshMat);
    foot.position.set(x, L.footY, 0.042);
    legs.add(foot);

    const toe = makeMesh(new SphereGeometry(0.062, 16, 12), shoeMeshMat);
    toe.scale.set(1.05, 0.72, 1.0);
    toe.position.set(x, L.footY + 0.005, 0.15);
    legs.add(toe);

    if (wearsSportShoes) {
      // White running-shoe sole (plain sneakers / modern running shoes).
      const sole = makeMesh(new BoxGeometry(0.15, 0.026, 0.27), soleMat);
      sole.position.set(x, L.footY - 0.045, 0.05);
      legs.add(sole);
    }

    if (tier >= 5) {
      const boot = makeMesh(new CylinderGeometry(shinR * 1.35, shinR * 1.5, 0.2, 18), shirtMat);
      boot.position.set(x, L.kneeY - 0.33, 0);
      legs.add(boot);
    }
  }

  // ── Lower body: shorts (tiers 2-5) or jogger waistband (tier 1) ──
  if (tier >= 2) {
    const shortsBand = makeMesh(new CylinderGeometry(hipW * 1.13, hipW * 1.17, 0.15, 26), shortsMat);
    shortsBand.scale.z = 0.88;
    shortsBand.position.y = L.hipY + 0.005;
    chest.add(shortsBand);

    for (const side of [-1, 1]) {
      const cuff = makeMesh(new CylinderGeometry(thighR * 1.28, thighR * 1.4, 0.18, 22), shortsMat);
      cuff.position.set(side * legX, L.hipY - 0.15, 0);
      chest.add(cuff);
    }
  } else {
    const waistband = makeMesh(new CylinderGeometry(hipW * 1.12, hipW * 1.2, 0.24, 26), pantsMat);
    waistband.scale.z = 0.9;
    waistband.position.y = L.hipY + 0.05;
    chest.add(waistband);
  }

  // ── Outfit base layer ──
  const shirtUpper = makeMesh(new SphereGeometry(1, 30, 22), shirtMat);
  shirtUpper.scale.set(chestW * 1.04, chestH * 1.05, chestD * 1.07);
  shirtUpper.position.y = L.chestY;
  chest.add(shirtUpper);

  // Tapered torso section so the shirt never leaves a bare midriff.
  const shirtMid = makeMesh(new CylinderGeometry(waistW * 1.14, hipW * 1.1, 0.3, 28), shirtMat);
  shirtMid.scale.z = 0.9;
  shirtMid.position.y = L.waistY - 0.06;
  chest.add(shirtMid);

  // Sleeves.
  if (sleeveStyle !== 'none') {
    const long = sleeveStyle === 'long';
    for (const arm of [armL, armR]) {
      const sleeve = makeMesh(
        new CylinderGeometry(deltR * (long ? 0.98 : 1.02), upperArmR * (long ? 1.42 : 1.5), long ? 0.17 : 0.12, 20, 1, true),
        shirtMat,
      );
      sleeve.position.y = long ? -0.125 : -0.09;
      arm.shoulder.add(sleeve);
      const hem = makeMesh(new TorusGeometry(upperArmR * (long ? 1.4 : 1.5), 0.009, 8, 22), shirtMat);
      hem.position.y = long ? -0.21 : -0.15;
      hem.rotation.x = Math.PI / 2;
      arm.shoulder.add(hem);
    }
  }

  if (tier === 2) {
    // Sporty tank: wide straps running over the shoulders.
    for (const side of [-1, 1]) {
      const strap = makeMesh(new BoxGeometry(0.068, 0.14, 0.2), shirtMat);
      strap.position.set(side * chestW * 0.56, L.chestY + chestH * 0.86, 0.0);
      strap.rotation.z = side * 0.26;
      chest.add(strap);
    }
    // Wristbands on both forearms.
    for (const arm of [armL, armR]) {
      const band = makeMesh(new CylinderGeometry(foreArmR * 1.45, foreArmR * 1.45, 0.065, 18), shirtMat);
      band.position.y = -(foreArmLen * 0.82);
      arm.elbow.add(band);
    }
  }

  if (tier === 3) {
    // Dri-fit forearm sleeves.
    for (const arm of [armL, armR]) {
      const sleeve = makeMesh(new CylinderGeometry(foreArmR * 1.34, foreArmR * 1.44, 0.14, 18), shirtMat);
      sleeve.position.y = -(foreArmLen * 0.55);
      arm.elbow.add(sleeve);
    }

    // Neon geometric accent lines across the chest (Techwear Athlete).
    for (const side of [-1, 1]) {
      const line = makeMesh(new BoxGeometry(0.012, chestH * 0.62, 0.012), trimMat);
      line.position.set(side * chestW * 0.5, L.chestY, chestD * 0.98);
      line.rotation.z = side * 0.2;
      chest.add(line);
    }
    const chestBar = makeMesh(new BoxGeometry(chestW * 0.9, 0.014, 0.012), trimMat);
    chestBar.position.set(0, L.chestY + chestH * 0.34, chestD * 1.0);
    chest.add(chestBar);

    // Chest emblem.
    const emblem = makeMesh(new TorusGeometry(0.05, 0.013, 10, 24), trimMat);
    emblem.position.set(0, L.chestY + chestH * 0.42, chestD * 1.14);
    chest.add(emblem);
    const emblemCore = makeMesh(new SphereGeometry(0.022, 12, 10), trimMat);
    emblemCore.position.set(0, L.chestY + chestH * 0.42, chestD * 1.12);
    chest.add(emblemCore);

    // Smartwatch on the left wrist.
    const watchBody = makeMesh(new BoxGeometry(0.045, 0.05, 0.028), trimMat);
    watchBody.position.set(0, -(foreArmLen * 1.05), foreArmR * 0.9);
    armL.elbow.add(watchBody);
  }

  if (tier >= 4) {
    // Pro Performance: a fitted, sleeveless performance shell (armour-inspired
    // but clearly a sports top), with reflective detail and a training belt.
    const vest = makeMesh(new SphereGeometry(1, 30, 22), shirtMat);
    vest.scale.set(chestW * 1.09, chestH * 1.13, chestD * 1.12);
    vest.position.y = L.chestY;
    chest.add(vest);

    const vestWaist = makeMesh(new CylinderGeometry(waistW * 1.18, hipW * 1.16, 0.3, 28), shirtMat);
    vestWaist.scale.z = 0.92;
    vestWaist.position.y = L.waistY - 0.05;
    chest.add(vestWaist);

    // Central performance panel.
    const panel = makeMesh(new SphereGeometry(1, 26, 18), shirtMat);
    panel.scale.set(chestW * 0.5, chestH * 0.66, chestD * 0.28);
    panel.position.set(0, L.chestY + chestH * 0.08, chestD * 0.92);
    chest.add(panel);

    // Reflective chevrons (gold) + collar trim.
    for (const side of [-1, 1]) {
      const chevron = makeMesh(new BoxGeometry(0.016, chestH * 0.7, 0.014), trimMat);
      chevron.position.set(side * chestW * 0.4, L.chestY + chestH * 0.06, chestD * 1.04);
      chevron.rotation.z = side * 0.42;
      chest.add(chevron);
    }
    const collar = makeMesh(new TorusGeometry(chestW * 0.62, 0.011, 8, 26, Math.PI), trimMat);
    collar.position.set(0, L.chestY + chestH * 0.62, chestD * 0.62);
    collar.rotation.set(Math.PI / 2 - 0.15, 0, 0);
    collar.scale.z = 0.7;
    chest.add(collar);

    // Training belt.
    const belt = makeMesh(new TorusGeometry(hipW * 1.2, 0.014, 8, 32), trimMat);
    belt.position.y = L.hipY + 0.08;
    belt.rotation.x = Math.PI / 2;
    belt.scale.z = 0.84;
    chest.add(belt);

    // Optional gloves — sit over the hands.
    for (const arm of [armL, armR]) {
      const glove = makeMesh(new SphereGeometry(0.066, 16, 12), shirtMat);
      glove.scale.set(0.9, 1.12, 0.82);
      glove.position.y = -(foreArmLen + foreArmR * 1.45);
      arm.elbow.add(glove);
    }
  }

  if (tier >= 5) {
    // Cyber-Sport RPG Elite: futuristic sporty suit with SUBTLE emissive trim
    // whose colour follows the active fitness focus colour (`focusColor`).
    const coreY = L.chestY + chestH * 0.3;

    const core = makeMesh(new SphereGeometry(0.04, 16, 14), trimMat);
    core.position.set(0, coreY, chestD * 1.12);
    chest.add(core);

    const coreRing = makeMesh(new TorusGeometry(0.068, 0.01, 10, 28), trimMat);
    coreRing.position.set(0, coreY, chestD * 1.08);
    chest.add(coreRing);

    // Energy stripes down the sides.
    for (const side of [-1, 1]) {
      const stripe = makeMesh(new BoxGeometry(0.012, chestH * 0.9, 0.012), trimMat);
      stripe.position.set(side * chestW * 0.72, L.chestY - 0.02, chestD * 0.5);
      stripe.rotation.z = side * 0.1;
      chest.add(stripe);
    }

    // Utility belt.
    const belt = makeMesh(new TorusGeometry(hipW * 1.22, 0.015, 8, 34), trimMat);
    belt.position.y = L.hipY + 0.06;
    belt.rotation.x = Math.PI / 2;
    belt.scale.z = 0.84;
    chest.add(belt);

    const buckle = makeMesh(new BoxGeometry(0.06, 0.042, 0.02), trimMat);
    buckle.position.set(0, L.hipY + 0.06, chestD * 0.92);
    chest.add(buckle);
  }

  // ── Aura rings under the feet (static parent — does not spin) ──
  const aura = new Group();
  aura.position.y = 0.012;
  stage.add(aura);
  const auraMats: MeshBasicMaterial[] = [];

  const ringRadius = grow(0.36, 0.25, muscle);
  const ringMat = new MeshBasicMaterial({
    color: auraColor.clone(),
    transparent: true,
    opacity: 0.14 + auraIntensity * 0.2,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
  track(ringMat);
  auraMats.push(ringMat);

  const ring = new Mesh(track(new TorusGeometry(ringRadius, 0.019 + auraIntensity * 0.01, 10, 64)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.scale.z = 0.6;
  aura.add(ring);

  const ring2Mat = new MeshBasicMaterial({
    color: auraColor.clone(),
    transparent: true,
    opacity: 0.08 + auraIntensity * 0.12,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
  track(ring2Mat);
  auraMats.push(ring2Mat);

  const ring2 = new Mesh(track(new TorusGeometry(ringRadius * 1.45, 0.01 + auraIntensity * 0.007, 8, 56)), ring2Mat);
  ring2.rotation.x = -Math.PI / 2;
  ring2.scale.z = 0.6;
  aura.add(ring2);

  // ── XP particles (shown during celebration / hype moods) ──
  const particles = new Group();
  particles.visible = false;
  stage.add(particles);
  const particleMeshes: Mesh[] = [];
  const particleGeo = track(new SphereGeometry(0.018, 8, 6));
  for (let i = 0; i < 14; i += 1) {
    const mat = track(
      new MeshBasicMaterial({
        color: auraColor.clone().lerp(focus, 0.35),
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const mote = new Mesh(particleGeo, mat);
    particles.add(mote);
    particleMeshes.push(mote);
  }

  // ── Soft contact shadow (canvas radial gradient) ──
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.5)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.2)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const shadowTex = track(new CanvasTexture(shadowCanvas));
  const shadowMat = track(
    new MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
  );
  const shadow = new Mesh(track(new CylinderGeometry(1, 1, 0.004, 32)), shadowMat);
  shadow.scale.set(grow(0.56, 0.25, muscle), 1, grow(0.4, 0.25, muscle));
  shadow.position.y = 0.003;
  stage.add(shadow);

  const rig: MascotRig = {
    turntable,
    stage,
    root,
    body,
    chest,
    headPivot,
    eyeL,
    eyeR,
    armL: armL.shoulder,
    armR: armR.shoulder,
    elbowL: armL.elbow,
    elbowR: armR.elbow,
    aura,
    auraMats,
    trimMats: [trimMat],
    particles,
    particleMeshes,
    baseHeadY: L.headY,
    baseShoulderY: L.shoulderY,
  };

  return { rig, disposables };
}

// ── Component ─────────────────────────────────────────────────────────────────

export function Mascot3D({
  level,
  size = 220,
  mood = 'idle',
  autoRotate = true,
  interactive = true,
  focusColor = DEFAULT_FOCUS_COLOR,
  className,
  onReady,
}: Mascot3DProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const moodRef = useRef<MascotMoodCanonical>(resolveMascotMood(mood));
  const rotateRef = useRef<boolean>(autoRotate);
  const interactiveRef = useRef<boolean>(interactive);
  const onReadyRef = useRef<(() => void) | undefined>(onReady);

  const [noWebGL, setNoWebGL] = useState<boolean>(() => !supportsWebGL());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => prefersReducedMotion());

  const normalizedLevel = normalizeLevel(level);
  const tierInfo = getMascotTier(normalizedLevel);

  useEffect(() => {
    moodRef.current = resolveMascotMood(mood);
  }, [mood]);

  useEffect(() => {
    rotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || noWebGL) return;

    const { rig, disposables } = buildMascot(normalizedLevel, focusColor);

    const scene = new Scene();
    scene.add(rig.stage);

    const camera = new PerspectiveCamera(33, 1, 0.1, 100);

    const ambient = new AmbientLight(0x9db0c6, 1.15);
    scene.add(ambient);

    // Key light — warm, high and to the right.
    const key = new DirectionalLight(0xfff2e0, 2.8);
    key.position.set(2.6, 4.8, 3.6);
    scene.add(key);

    // Rim light — brand cyan or violet, low and behind.
    const rimColor = tierInfo.tier >= 3 ? 0x00e5ff : 0xa78bfa;
    const rim = new DirectionalLight(rimColor, 3.6);
    rim.position.set(-3.0, 2.2, -3.4);
    scene.add(rim);

    // Soft fill so the shadow side never goes fully black.
    const fill = new DirectionalLight(0x93a7c0, 1.0);
    fill.position.set(-2.2, 1.2, 3.8);
    scene.add(fill);

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      setNoWebGL(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    // ── Animation + camera-orbit state ──
    const params = cloneParams(MOOD_TARGETS[moodRef.current]);
    const auraBaseOpacity = rig.auraMats.map((m) => m.opacity);
    const BLINK_DURATION = 0.16;
    const LOOK_AT_Y = 1.02;

    let elapsed = 0;
    let reactionUntil = 0;
    let blinkCountdown = 1.4;
    let blinkProgress = -1;
    let turntableAngle = -0.22;
    let polar = BASE_POLAR;
    let targetPolar = BASE_POLAR;
    let cameraDistance = 4.45;
    let dragging = false;

    // ── Custom constrained orbit + tap-to-greet (no OrbitControls) ──
    let pointerActive = false;
    let activePointerId = -1;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let moved = false;
    let downAt = 0;

    const onPointerDown = (event: PointerEvent): void => {
      if (!interactiveRef.current) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointerActive = true;
      activePointerId = event.pointerId;
      startX = lastX = event.clientX;
      startY = lastY = event.clientY;
      moved = false;
      dragging = false;
      downAt = performance.now();
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture is best-effort */
      }
      canvas.style.cursor = 'grabbing';
    };

    const onPointerMove = (event: PointerEvent): void => {
      if (!pointerActive || event.pointerId !== activePointerId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;

      if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) > 6) {
        moved = true;
        dragging = true;
      }
      if (!dragging) return;

      // Horizontal drag spins the character a full 360°; vertical drag tilts
      // the camera but polar is clamped so you can never flip under the floor.
      turntableAngle += dx * ORBIT_AZIMUTH_SENS;
      targetPolar = MathUtils.clamp(targetPolar + dy * ORBIT_POLAR_SENS, MIN_POLAR, MAX_POLAR);
    };

    const endPointer = (event: PointerEvent): void => {
      if (!pointerActive || event.pointerId !== activePointerId) return;
      pointerActive = false;
      dragging = false;
      canvas.style.cursor = interactiveRef.current ? 'grab' : 'default';
      const isQuick = performance.now() - downAt < 400;
      if (!moved && isQuick) {
        // Tap → friendly greeting for ~1.2s, then back to the current mood.
        reactionUntil = elapsed + GREETING_DURATION;
      }
    };

    const onPointerUp = (event: PointerEvent): void => endPointer(event);
    const onPointerCancel = (event: PointerEvent): void => endPointer(event);

    if (interactive) {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerCancel);
      canvas.style.cursor = 'grab';
      canvas.style.touchAction = 'none';
    }

    const applyPose = (dt: number, snap = false): void => {
      polar = snap ? targetPolar : damp(polar, targetPolar, 8, dt);
      const reacting = elapsed < reactionUntil;
      const currentMood: MascotMoodCanonical = reacting ? 'happy' : moodRef.current;
      const target = MOOD_TARGETS[currentMood];
      (Object.keys(target) as Array<keyof MotionParams>).forEach((k) => {
        params[k] = snap ? target[k] : damp(params[k], target[k], 4.2, dt);
      });

      const t = elapsed;
      const p = params;

      const breath = Math.sin(t * TAU * p.breathSpeed);
      const headBob = Math.sin(t * TAU * p.headBobSpeed + 0.7);
      const swing = Math.sin(t * TAU * p.armSwaySpeed);
      const swingR = Math.sin(t * TAU * p.armSwaySpeed + 1.25);
      const weight = Math.sin(t * TAU / 6);
      const bounce = p.bounceAmp * Math.abs(Math.sin(t * Math.PI * 2 * p.bounceSpeed));
      const pump = p.pulseFx * Math.abs(Math.sin(t * 2.4));

      // Whole body: weight shift + hop + forward lean (+ sitting crouch).
      rig.root.position.x = weight * 0.028;
      rig.root.position.y = bounce;
      rig.body.position.y = -p.crouch;
      rig.body.rotation.z = weight * 0.018;
      rig.body.rotation.x = p.lean;
      rig.body.rotation.y = Math.sin(t * 0.5) * p.twistAmp + p.flex * Math.sin(t * 1.15) * 0.12;

      // Breathing: subtle Y scale of the torso (counter-squash on X/Z).
      rig.chest.scale.y = 1 + breath * p.breathAmp;
      rig.chest.scale.x = 1 - breath * p.breathAmp * 0.4;
      rig.chest.scale.z = 1 - breath * p.breathAmp * 0.28;

      // Head: bob + yaw (base look direction + slow sway) + tilt.
      rig.headPivot.position.y =
        rig.baseHeadY + headBob * p.headBobAmp * 0.5 + breath * p.breathAmp * 0.7 - p.droop * 0.045 - p.crouch * 0.35;
      rig.headPivot.rotation.x = p.headTilt + headBob * 0.045 + p.droop * 0.05;
      rig.headPivot.rotation.y = p.headYaw + Math.sin(t * 0.55) * 0.17 + swing * 0.035;
      rig.headPivot.rotation.z = Math.sin(t * 0.37) * 0.035 + p.headYaw * 0.12;

      // Shoulders ride the breath and droop when tired/recovering.
      const shoulderLift = breath * p.breathAmp * 0.5 - p.droop * 0.04;
      rig.armL.position.y = rig.baseShoulderY + shoulderLift;
      rig.armR.position.y = rig.baseShoulderY + shoulderLift;

      // Arms: pendulum at rest, base lift/spread per mood, blended to double-biceps.
      const restZ = 0.17 + p.armSpread - p.droop * 0.05;
      rig.armL.rotation.z = MathUtils.lerp(restZ + swing * p.armSwayAmp, 1.2, p.flex);
      rig.armR.rotation.z = MathUtils.lerp(-restZ - swingR * p.armSwayAmp, -1.2, p.flex);
      rig.armL.rotation.x =
        p.armLiftL + pump * 0.5 + Math.sin(t * TAU * p.armSwaySpeed * 0.7 + 0.4) * p.armSwayAmp * 0.35 - p.flex * 0.2;
      rig.armR.rotation.x =
        p.armLiftR + pump * 0.5 + Math.sin(t * TAU * p.armSwaySpeed * 0.7 + 1.6) * p.armSwayAmp * 0.35 - p.flex * 0.2;

      rig.elbowL.rotation.z = MathUtils.lerp(p.elbowL + swing * 0.12, 2.0, p.flex);
      rig.elbowR.rotation.z = MathUtils.lerp(-p.elbowR - swingR * 0.12, -2.0, p.flex);

      // Blink: random interval, smooth squash on Y.
      if (blinkProgress < 0) {
        blinkCountdown -= dt;
        if (blinkCountdown <= 0) {
          blinkProgress = 0;
          blinkCountdown = 2.6 + Math.random() * 2.4;
        }
      } else {
        blinkProgress += dt / BLINK_DURATION;
        if (blinkProgress >= 1) blinkProgress = -1;
      }
      const blink = blinkProgress < 0 ? 0 : Math.sin(Math.PI * Math.min(1, blinkProgress));
      const eyeScale = Math.max(0.06, 1 - blink * 0.94);
      rig.eyeL.scale.y = eyeScale;
      rig.eyeR.scale.y = eyeScale;

      // Turntable: auto-spin only while idle and not being dragged.
      if (rotateRef.current && !dragging) turntableAngle += dt * 0.3;
      rig.turntable.rotation.y = turntableAngle;

      // Aura pulse + trim emissive.
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
      rig.aura.scale.setScalar(1 + pulse * 0.035);
      rig.aura.rotation.y = t * 0.22;
      const auraLift = 1 + p.pulseFx * 0.4;
      for (let i = 0; i < rig.auraMats.length; i += 1) {
        rig.auraMats[i].opacity = auraBaseOpacity[i] * (0.72 + 0.4 * pulse) * auraLift;
      }
      const trimBase = tierInfo.tier >= 5 ? 0.85 : tierInfo.tier === 4 ? 0.8 : tierInfo.tier === 3 ? 1.0 : 0.4;
      for (const mat of rig.trimMats) {
        mat.emissiveIntensity = trimBase * (0.8 + 0.35 * pulse) * (1 + p.pulseFx * 0.5);
      }

      // XP particles (celebration).
      const fx = p.pulseFx;
      rig.particles.visible = fx > 0.02;
      if (rig.particles.visible) {
        for (let i = 0; i < rig.particleMeshes.length; i += 1) {
          const mote = rig.particleMeshes[i];
          const rise = (t * 0.5 + i * 0.13) % 1;
          const ang = t * 0.8 + i * 2.4;
          const radius = 0.34 + 0.1 * Math.sin(t * 0.9 + i);
          mote.position.set(Math.cos(ang) * radius, 0.5 + rise * 1.5, Math.sin(ang) * radius * 0.7);
          mote.scale.setScalar(0.6 + 0.8 * (1 - rise));
          const mat = mote.material as MeshBasicMaterial;
          mat.opacity = fx * (1 - rise) * 0.9;
        }
      }

      // Camera orbit: constrained polar tilt + subtle drift for parallax.
      camera.position.x = Math.sin(t * 0.23) * 0.08;
      camera.position.y = LOOK_AT_Y + Math.cos(polar) * cameraDistance + Math.sin(t * 0.31) * 0.02;
      camera.position.z = Math.sin(polar) * cameraDistance;
      camera.lookAt(0, LOOK_AT_Y, 0);
    };

    const fitCamera = (): void => {
      const aspect = camera.aspect;
      const base = 4.45;
      cameraDistance = aspect < 1 ? base / Math.max(0.72, aspect) : base;
      camera.position.set(0, LOOK_AT_Y + Math.cos(polar) * cameraDistance, Math.sin(polar) * cameraDistance);
      camera.lookAt(0, LOOK_AT_Y, 0);
    };

    const resize = (): void => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fitCamera();
      if (reducedMotion) {
        applyPose(0.016, true);
        renderer.render(scene, camera);
      }
    };

    resize();

    const renderStatic = (): void => {
      elapsed = 1.1;
      applyPose(0.016, true);
      renderer.render(scene, camera);
    };

    // ── Loop control ──
    let rafId: number | null = null;
    let lastTs = 0;
    let isVisible = true;

    const tick = (ts: number): void => {
      rafId = requestAnimationFrame(tick);
      const dt = lastTs === 0 ? 1 / 60 : Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      elapsed += dt * params.speed;
      applyPose(dt);
      renderer.render(scene, camera);
    };

    const start = (): void => {
      if (rafId !== null || reducedMotion) return;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    };

    const stop = (): void => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const syncRunState = (): void => {
      if (reducedMotion) {
        stop();
        renderStatic();
        return;
      }
      if (isVisible && !document.hidden) start();
      else stop();
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        syncRunState();
      },
      { threshold: 0.05 },
    );
    observer.observe(container);

    const onVisibility = (): void => syncRunState();
    document.addEventListener('visibilitychange', onVisibility);

    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(container);

    onReadyRef.current?.();
    syncRunState();

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      if (interactive) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
      }
      scene.clear();
      for (const item of disposables) item.dispose();
      renderer.dispose();
    };
  }, [normalizedLevel, noWebGL, reducedMotion, tierInfo.tier, interactive, focusColor]);

  const ariaLabel = `Maskot FitQuest level ${normalizedLevel}, tier ${tierInfo.tier} ${tierInfo.label.en}`;

  if (noWebGL) {
    return (
      <div
        ref={containerRef}
        role="img"
        aria-label={ariaLabel}
        className={cn('relative grid place-items-center overflow-hidden', className)}
        style={{ width: size, height: size, maxWidth: '100%' }}
      >
        <FallbackSilhouette level={normalizedLevel} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      className={cn('relative overflow-hidden', className)}
      style={{ width: size, height: size, maxWidth: '100%' }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
    </div>
  );
}

// ── Graceful WebGL fallback ───────────────────────────────────────────────────

function FallbackSilhouette({ level }: { level: number }) {
  const tier = getMascotTier(level);
  const ring = tier.auraColor;
  const bodyFill = tier.tier >= 4 ? '#2b3341' : tier.tier >= 2 ? '#103038' : '#2f3542';
  const width = 0.72 + (tier.muscleScale - 1) * 1.1;

  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <ellipse cx="100" cy="176" rx={52 + tier.tier * 4} ry={9 + tier.tier} fill={ring} opacity={0.06 + tier.tier * 0.05} />
      <ellipse
        cx="100"
        cy="176"
        rx={44 + tier.tier * 3}
        ry={7 + tier.tier * 0.8}
        fill="none"
        stroke={ring}
        strokeWidth={1 + tier.tier * 0.4}
        opacity={0.18 + tier.tier * 0.12}
      />
      <circle cx="100" cy="52" r="24" fill="#d0966d" />
      <path d="M76 46a24 24 0 0 1 48 0z" fill="#2a1e19" />
      <circle cx="92" cy="54" r="2.6" fill="#1a2030" />
      <circle cx="108" cy="54" r="2.6" fill="#1a2030" />
      <path d="M94 63q6 4 12 0" stroke="#7a3a36" strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="95" y="72" width="10" height="10" fill="#d0966d" />
      <path
        d={`M${100 - 30 * width} 86 q${30 * width} -10 ${60 * width} 0 l-4 34 q${-26 * width} 8 ${-52 * width} 0 z`}
        fill={bodyFill}
      />
      <path d={`M${100 - 34 * width} 88 l-10 40`} stroke="#d0966d" strokeWidth={9 * width} strokeLinecap="round" />
      <path d={`M${100 + 34 * width} 88 l10 40`} stroke="#d0966d" strokeWidth={9 * width} strokeLinecap="round" />
      <path d="M92 120 l-4 50" stroke="#232a36" strokeWidth={13 * width} strokeLinecap="round" />
      <path d="M108 120 l4 50" stroke="#232a36" strokeWidth={13 * width} strokeLinecap="round" />
      {tier.tier >= 4 && (
        <path
          d={`M${100 - 30 * width} 86 q${30 * width} -10 ${60 * width} 0`}
          stroke={ring}
          strokeWidth="2"
          fill="none"
          opacity="0.8"
        />
      )}
      {tier.tier >= 5 && <circle cx="100" cy="100" r="4" fill={ring} opacity="0.95" />}
    </svg>
  );
}
