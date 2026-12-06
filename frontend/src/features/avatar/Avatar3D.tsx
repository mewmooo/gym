import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer, ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

import { getMascotTier, muscleScaleForLevel, DEFAULT_FOCUS_COLOR } from '@/features/mascot/useMascotTier';
import type { MascotMood } from '@/features/mascot/Mascot3D';
import type { AvatarBodyType, AvatarHairStyle, AvatarHairColor, AvatarSkinTone } from '@/types';

/**
 * Avatar3D — FitQuest "Mirror-Coach" character (Design Context §2–§3).
 *
 * R3F + drei character with hero proportions:
 *  - ~6.8-head figure, tapered V torso (lathe), smooth capsule limbs whose
 *    joint spheres share the limb radius so no ball joints show.
 *  - Real geometry morph target ("bulk") on the torso, driven 0→1 with level.
 *  - Modular outfit meshes per tier sharing the same rig (§2.3).
 *  - Animation state machine: idle / speaking / thinking / hype / recovery /
 *    alert / happy / flex (§2.4).
 *  - Framing modes: full / half / head (§5.2, §6.1, §6.2).
 *  - Procedural environment map + key/rim lights + contact shadow (§3.2).
 *  - 2D portrait fallback when WebGL is unavailable (§3.2, §7.2).
 */

export type AvatarFraming = 'full' | 'half' | 'head';

export interface Avatar3DProps {
  level: number;
  mood?: MascotMood;
  framing?: AvatarFraming;
  size?: number;
  autoRotate?: boolean;
  interactive?: boolean;
  focusColor?: string;
  bodyType?: AvatarBodyType;
  skinTone?: AvatarSkinTone;
  hairStyle?: AvatarHairStyle;
  hairColor?: AvatarHairColor;
  fill?: boolean;
  className?: string;
  onReady?: () => void;
}

const TAU = Math.PI * 2;

function muscleFactor(level: number): number {
  const scale = muscleScaleForLevel(level);
  return Math.min(1, Math.max(0, (scale - 1) / 0.45));
}

function supportsWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Add a "bulk" morph target that swells the front of a mesh outward. */
function addBulkMorph(geo: THREE.BufferGeometry, amount: number): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox ?? new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  const midY = (bb.min.y + bb.max.y) / 2;
  const halfY = Math.max(0.0001, (bb.max.y - bb.min.y) / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  const morph = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const front = Math.max(0, z);
    const vert = Math.max(0, 1 - Math.abs((y - midY) / halfY));
    const m = amount * front * vert;
    morph[i * 3] = x * m;
    morph[i * 3 + 1] = 0;
    morph[i * 3 + 2] = z * m;
  }
  geo.morphAttributes.position = [new THREE.Float32BufferAttribute(morph, 3)];
  geo.morphAttributes.position[0].name = 'bulk';
  // Morph attributes are absolute target positions by default; ours are offsets.
  geo.morphTargetsRelative = true;
  return geo;
}

const SKIN_TONES: Record<AvatarSkinTone, string> = {
  light: '#f3cbac',
  medium: '#e7b48c',
  tan: '#c98a5e',
  deep: '#8a5a3c',
};

const HAIR_COLORS: Record<AvatarHairColor, string> = {
  black: '#241b16',
  brown: '#4a3427',
  blonde: '#c8a04a',
  auburn: '#7a3b2a',
  silver: '#c7ccd4',
};

const skin = '#e7b48c';
const hair = '#221913';

interface OutfitPalette {
  top: string;
  topTrim: string;
  bottom: string;
  shoe: string;
  sole: string;
  accent: string;
  emissive: string;
  emissiveIntensity: number;
  sleeve: 'short' | 'long' | 'none';
}

function outfitPalette(tier: number, focusColor: string): OutfitPalette {
  switch (tier) {
    case 1:
      return {
        top: '#4a566b',
        topTrim: '#22d3ee',
        bottom: '#2c3644',
        shoe: '#eef2f8',
        sole: '#c3ccd8',
        accent: '#94a3b8',
        emissive: '#000000',
        emissiveIntensity: 0,
        sleeve: 'short',
      };
    case 2:
      return {
        top: '#00c4d9',
        topTrim: '#062c33',
        bottom: '#1a2433',
        shoe: '#e2e9f2',
        sole: '#0d141d',
        accent: '#00e5ff',
        emissive: '#00e5ff',
        emissiveIntensity: 0.16,
        sleeve: 'none',
      };
    case 3:
      return {
        top: '#2b2452',
        topTrim: '#00e5ff',
        bottom: '#151927',
        shoe: '#d4dfec',
        sole: '#0b1017',
        accent: '#8b5cf6',
        emissive: '#00e5ff',
        emissiveIntensity: 0.42,
        sleeve: 'long',
      };
    case 4:
      return {
        top: '#1c222d',
        topTrim: '#f59e0b',
        bottom: '#10151d',
        shoe: '#12161d',
        sole: '#05070a',
        accent: '#f59e0b',
        emissive: '#f59e0b',
        emissiveIntensity: 0.3,
        sleeve: 'none',
      };
    default:
      return {
        top: '#0c121d',
        topTrim: focusColor,
        bottom: '#090d13',
        shoe: '#0b0f16',
        sole: '#04060a',
        accent: focusColor,
        emissive: focusColor,
        emissiveIntensity: 1.15,
        sleeve: 'none',
      };
  }
}

// ── Proportions (world units, feet on y = 0) ─────────────────────────────────

const BODY = {
  hipY: 0.98,
  kneeY: 0.545,
  ankleY: 0.1,
  shoulderY: 1.415,
  headY: 1.655,
  headR: 0.118,
  upperArm: 0.285,
  foreArm: 0.26,
  torsoLen: 0.47,
} as const;

// ── Character rig ────────────────────────────────────────────────────────────

interface AnimRefs {
  root: THREE.Group | null;
  torso: THREE.Group | null;
  head: THREE.Group | null;
  armL: THREE.Group | null;
  armR: THREE.Group | null;
  elbowL: THREE.Group | null;
  elbowR: THREE.Group | null;
  chestMorph: THREE.Mesh | null;
}

function Character({
  level,
  mood,
  focusColor,
  bodyType = 'neutral',
  skinTone = 'medium',
  hairStyle = 'short',
  hairColor = 'black',
}: {
  level: number;
  mood: MascotMood;
  focusColor: string;
  bodyType?: AvatarBodyType;
  skinTone?: AvatarSkinTone;
  hairStyle?: AvatarHairStyle;
  hairColor?: AvatarHairColor;
}) {
  const tierInfo = getMascotTier(level);
  const tier = tierInfo.tier;
  const t = muscleFactor(level);
  const palette = useMemo(() => outfitPalette(tier, focusColor), [tier, focusColor]);

  const refs = useRef<AnimRefs>({
    root: null,
    torso: null,
    head: null,
    armL: null,
    armR: null,
    elbowL: null,
    elbowR: null,
    chestMorph: null,
  });

  const moodRef = useRef(mood);
  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  const skinHex = SKIN_TONES[skinTone];
  const skinMat = useMemo(() => new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68, metalness: 0.02, envMapIntensity: 0.55 }), [skinHex]);
  const skinDarkMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: new THREE.Color(skinHex).multiplyScalar(0.82), roughness: 0.74, envMapIntensity: 0.5 }),
    [skinHex],
  );
  const hairMat = useMemo(() => new THREE.MeshStandardMaterial({ color: HAIR_COLORS[hairColor], roughness: 0.74, envMapIntensity: 0.3 }), [hairColor]);
  const topMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: palette.top,
        roughness: 0.56,
        metalness: tier >= 4 ? 0.3 : 0.04,
        envMapIntensity: 0.55,
        side: THREE.DoubleSide,
      }),
    [palette, tier],
  );
  const trimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: palette.topTrim,
        roughness: 0.38,
        metalness: 0.45,
        emissive: new THREE.Color(palette.emissive),
        emissiveIntensity: palette.emissiveIntensity,
        envMapIntensity: 0.7,
      }),
    [palette],
  );
  const bottomMat = useMemo(() => new THREE.MeshStandardMaterial({ color: palette.bottom, roughness: 0.76, envMapIntensity: 0.4 }), [palette]);
  const shoeMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: palette.shoe, roughness: 0.48, metalness: 0.08, envMapIntensity: 0.5 }),
    [palette],
  );
  const soleMat = useMemo(() => new THREE.MeshStandardMaterial({ color: palette.sole, roughness: 0.82, envMapIntensity: 0.3 }), [palette]);
  const eyeWhiteMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f6f9fc', roughness: 0.28 }), []);
  const irisMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#241a20', roughness: 0.22 }), []);
  const glowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: palette.emissive,
        emissive: new THREE.Color(palette.emissive),
        emissiveIntensity: 1.6,
        roughness: 0.22,
      }),
    [palette],
  );

  const torsoGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.002, 0.0),
      new THREE.Vector2(0.146, -0.07),
      new THREE.Vector2(0.142, -0.045),
      new THREE.Vector2(0.134, -0.015),
      new THREE.Vector2(0.124, 0.012),
      new THREE.Vector2(0.122, 0.08),
      new THREE.Vector2(0.128, 0.16),
      new THREE.Vector2(0.148, 0.24),
      new THREE.Vector2(0.17, 0.32),
      new THREE.Vector2(0.184, 0.38),
      new THREE.Vector2(0.168, 0.426),
      new THREE.Vector2(0.12, 0.452),
      new THREE.Vector2(0.06, 0.47),
    ];
    return addBulkMorph(new THREE.LatheGeometry(pts, 40), 0.12);
  }, []);

  // Body-type proportions.
  const fem = bodyType === 'feminine';
  const masc = bodyType === 'masculine';
  const shoulderX = (0.168 + 0.022 * t) * (masc ? 1.06 : fem ? 0.95 : 1);
  const hipSpread = 0.076 + 0.008 * t + (fem ? 0.01 : 0);
  const shortR = 0.158 + 0.02 * t + (fem ? 0.008 : 0);
  const torsoW = fem ? 0.94 : masc ? 1.05 : 1;

  const bicepR = 0.064 + 0.02 * t;
  const foreR = 0.05 + 0.013 * t;
  const thighR = 0.092 + 0.018 * t;
  const shinR = 0.066 + 0.013 * t;

  const thighLen = BODY.hipY - BODY.kneeY;
  const shinLen = BODY.kneeY - BODY.ankleY;
  const headLocalY = BODY.headY - BODY.hipY;
  const shoulderLocalY = BODY.shoulderY - BODY.hipY;

  useFrame((state, delta) => {
    const r = refs.current;
    if (!r.root || !r.armL || !r.armR || !r.elbowL || !r.elbowR || !r.head || !r.torso) return;
    const time = state.clock.elapsedTime;
    const m = moodRef.current === 'tired' ? 'recovery' : moodRef.current;
    const d = Math.min(0.12, delta);

    let armLZ = 0.115;
    let armRZ = -0.115;
    let armLX = 0;
    let armRX = 0;
    let elbowL = -0.17;
    let elbowR = -0.17;
    let headRotY = 0;
    let headRotX = 0;
    let lean = 0;
    let crouch = 0;
    let bounce = 0;
    let sway = 0;
    let speed = 1;

    switch (m) {
      case 'speaking':
        armLZ = 0.62;
        armRZ = -0.62;
        armLX = -0.45;
        armRX = -0.45;
        elbowL = -1.25;
        elbowR = -1.15;
        headRotY = Math.sin(time * 3) * 0.12;
        headRotX = Math.sin(time * 2.4) * 0.05;
        speed = 1.2;
        break;
      case 'thinking':
        armRZ = -0.42;
        armRX = -1.0;
        elbowR = -1.95;
        headRotY = -0.2;
        headRotX = 0.1;
        armLZ = 0.16;
        elbowL = -0.4;
        speed = 0.8;
        break;
      case 'hype':
        armLZ = 2.45;
        armRZ = -2.45;
        armLX = -0.18;
        armRX = -0.18;
        elbowL = -0.45;
        elbowR = -0.45;
        bounce = Math.abs(Math.sin(time * 7)) * 0.055;
        headRotX = -0.1;
        speed = 1.3;
        break;
      case 'recovery':
        armLZ = 0.14;
        armRZ = -0.14;
        armLX = 0.1;
        armRX = 0.1;
        elbowL = -0.26;
        elbowR = -0.26;
        crouch = 0.045;
        lean = 0.1;
        headRotX = 0.26;
        speed = 0.7;
        break;
      case 'alert':
        armRZ = -0.16;
        armRX = -1.25;
        elbowR = -0.18;
        armLZ = 0.14;
        elbowL = -0.22;
        headRotX = -0.03;
        break;
      case 'happy':
        armLZ = 0.95;
        armRZ = -0.95;
        elbowL = -1.35;
        elbowR = -1.35;
        bounce = Math.abs(Math.sin(time * 5)) * 0.045;
        headRotX = -0.05;
        speed = 1.2;
        break;
      case 'flex':
        armLZ = 1.28;
        armRZ = -1.28;
        elbowL = -2.0;
        elbowR = -2.0;
        armLX = -0.1;
        armRX = -0.1;
        headRotX = -0.03;
        break;
      default:
        armLZ = 0.085 + Math.sin(time * 1.15) * 0.018;
        armRZ = -0.085 - Math.sin(time * 1.15) * 0.018;
        elbowL = -0.13 - Math.sin(time * 1.15) * 0.02;
        elbowR = -0.13 - Math.sin(time * 1.15) * 0.02;
        headRotY = Math.sin(time * 0.55) * 0.15;
        headRotX = Math.sin(time * 0.9) * 0.028;
        sway = Math.sin(time * 0.7) * 0.005;
    }

    const damp = THREE.MathUtils.damp;
    r.armL.rotation.z = damp(r.armL.rotation.z, armLZ, 8, d);
    r.armR.rotation.z = damp(r.armR.rotation.z, armRZ, 8, d);
    r.armL.rotation.x = damp(r.armL.rotation.x, armLX, 8, d);
    r.armR.rotation.x = damp(r.armR.rotation.x, armRX, 8, d);
    r.elbowL.rotation.x = damp(r.elbowL.rotation.x, elbowL, 8, d);
    r.elbowR.rotation.x = damp(r.elbowR.rotation.x, elbowR, 8, d);
    r.head.rotation.y = damp(r.head.rotation.y, headRotY, 6, d);
    r.head.rotation.x = damp(r.head.rotation.x, headRotX, 6, d);
    r.torso.rotation.x = damp(r.torso.rotation.x, lean, 6, d);
    r.torso.rotation.z = damp(r.torso.rotation.z, sway, 6, d);

    const breath = Math.sin(time * 1.4 * speed) * 0.007;
    r.root.position.y = damp(r.root.position.y, -crouch + bounce + breath, 8, d);

    if (r.chestMorph) {
      const infl = r.chestMorph.morphTargetInfluences;
      if (infl && infl.length > 0) infl[0] = damp(infl[0], t, 6, d);
    }
  });

  const sleeveLen = palette.sleeve === 'long' ? 0.16 : palette.sleeve === 'short' ? 0.095 : 0;
  const sleeveMat = topMat;

  return (
    <group ref={(g) => { refs.current.root = g; }}>
      {/* ── Legs ── */}
      {([-1, 1] as const).map((side) => (
        <group key={`leg${side}`} position={[side * hipSpread, BODY.hipY, 0]}>
          {/* thigh: tapered, so it flows into the knee without a seam */}
          <mesh material={skinMat} position={[0, -thighLen / 2, 0]} castShadow>
            <cylinderGeometry args={[thighR, shinR * 1.04, thighLen, 24, 1]} />
          </mesh>
          <group position={[0, -thighLen, 0]}>
            {/* knee */}
            <mesh material={skinMat} position={[0, 0, 0]} scale={[1, 0.92, 1]}>
              <sphereGeometry args={[shinR * 1.04, 18, 14]} />
            </mesh>
            {/* shin */}
            <mesh material={skinMat} position={[0, -shinLen / 2, 0]} castShadow>
              <cylinderGeometry args={[shinR * 1.04, shinR * 0.78, shinLen, 20, 1]} />
            </mesh>
            {/* calf */}
            <mesh material={skinMat} position={[0, -0.15, -0.012]} scale={[0.9, 1.55, 0.92]}>
              <sphereGeometry args={[shinR * 0.78, 14, 12]} />
            </mesh>
            <mesh material={skinMat} position={[0, -shinLen, 0]}>
              <sphereGeometry args={[shinR * 0.78, 14, 12]} />
            </mesh>
            {/* sneaker */}
            <group position={[0, -shinLen, 0]}>
              <RoundedBox args={[shinR * 2.2, 0.098, 0.29]} radius={0.04} smoothness={4} position={[0, -0.05, 0.06]} material={shoeMat} castShadow />
              <RoundedBox args={[shinR * 2.32, 0.036, 0.3]} radius={0.015} smoothness={3} position={[0, -0.095, 0.06]} material={soleMat} />
              <mesh material={tier >= 4 ? glowMat : trimMat} position={[0, -0.034, 0.105]}>
                <boxGeometry args={[shinR * 1.45, 0.012, 0.055]} />
              </mesh>
              <mesh material={shoeMat} position={[0, -0.018, 0.14]} scale={[0.8, 0.5, 0.72]}>
                <sphereGeometry args={[shinR * 0.92, 14, 12]} />
              </mesh>
            </group>
          </group>
        </group>
      ))}

      {/* ── Shorts / pelvis ── */}
      <mesh material={bottomMat} position={[0, 0.92, 0]} scale={[1, 1, 0.8]} castShadow>
        <cylinderGeometry args={[shortR * 1.01, shortR * 1.14, 0.21, 30]} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <group key={`cuff${side}`} position={[side * hipSpread, 0.835, 0]} scale={[1, 1, 0.88]}>
          <mesh material={bottomMat}>
            <cylinderGeometry args={[thighR * 1.1, thighR * 1.14, 0.145, 24, 1, true]} />
          </mesh>
          {tier >= 3 && (
            <mesh material={trimMat} position={[0, -0.068, 0]}>
              <cylinderGeometry args={[thighR * 1.15, thighR * 1.15, 0.014, 24]} />
            </mesh>
          )}
        </group>
      ))}

      {/* ── Torso ── */}
      <group ref={(g) => { refs.current.torso = g; }} position={[0, BODY.hipY, 0]}>
        <mesh
          ref={(m) => {
            refs.current.chestMorph = m;
            if (m) {
              m.updateMorphTargets();
              if (m.morphTargetInfluences) m.morphTargetInfluences[0] = 0;
            }
          }}
          geometry={torsoGeo}
          material={topMat}
          scale={[torsoW, 1, 0.66]}
          castShadow
        />

        {/* neck + traps */}
        <mesh material={skinMat} position={[0, 0.51, 0]} castShadow>
          <cylinderGeometry args={[0.052, 0.064, 0.15, 18]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={`trap${s}`} material={palette.sleeve === 'none' ? skinMat : topMat} position={[s * 0.062, 0.452, 0]} scale={[1, 0.42, 0.9]}>
            <sphereGeometry args={[0.05, 14, 12]} />
          </mesh>
        ))}

        {/* ── Head ── */}
        <group ref={(g) => { refs.current.head = g; }} position={[0, headLocalY, 0]}>
          <mesh material={skinMat} scale={[0.95, 1.06, 0.98]} castShadow>
            <sphereGeometry args={[BODY.headR, 36, 30]} />
          </mesh>
          {/* chin */}
          <mesh material={skinMat} position={[0, -0.088, 0.028]} scale={[0.5, 0.36, 0.42]}>
            <sphereGeometry args={[BODY.headR, 20, 16]} />
          </mesh>
          {/* ears */}
          {[-1, 1].map((s) => (
            <mesh key={`ear${s}`} material={skinMat} position={[s * BODY.headR * 0.94, -0.006, -0.004]} scale={[0.34, 0.72, 0.55]}>
              <sphereGeometry args={[0.046, 14, 12]} />
            </mesh>
          ))}
          {/* eyes */}
          {[-1, 1].map((s) => (
            <group key={`eye${s}`} position={[s * 0.042, 0.012, 0.102]}>
              <mesh material={eyeWhiteMat} scale={[1, 0.92, 0.42]}>
                <sphereGeometry args={[0.022, 18, 14]} />
              </mesh>
              <mesh material={irisMat} position={[0, -0.001, 0.009]} scale={[1, 1.06, 0.42]}>
                <sphereGeometry args={[0.0155, 14, 12]} />
              </mesh>
              <mesh position={[s * 0.004, 0.006, 0.016]}>
                <sphereGeometry args={[0.0045, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}
          {/* brows */}
          {[-1, 1].map((s) => (
            <mesh key={`brow${s}`} material={hairMat} position={[s * 0.043, 0.058, 0.106]} rotation={[0, 0, s * -0.14]}>
              <boxGeometry args={[0.046, 0.011, 0.011]} />
            </mesh>
          ))}
          {/* nose */}
          <mesh material={skinDarkMat} position={[0, -0.012, 0.114]} scale={[0.5, 0.75, 0.85]}>
            <sphereGeometry args={[0.017, 12, 10]} />
          </mesh>
          {/* smile */}
          <mesh position={[0, -0.048, 0.114]} rotation={[0.08, 0, Math.PI]}>
            <torusGeometry args={[0.019, 0.0045, 8, 20, Math.PI * 0.8]} />
            <meshStandardMaterial color="#7a4436" roughness={0.65} />
          </mesh>

          {/* hair */}
          <group>
            <mesh material={hairMat} position={[0, 0.004, -0.004]} rotation={[-0.22, 0, 0]} scale={[1.02, 1.0, 1.03]}>
              <sphereGeometry args={[BODY.headR * 1.035, 32, 24, 0, TAU, 0, Math.PI * 0.5]} />
            </mesh>
            {hairStyle !== 'buzz' && (
              <mesh material={hairMat} position={[0.004, 0.062, 0.064]} rotation={[0.5, 0, 0.14]} scale={[0.88, 0.2, 0.4]}>
                <sphereGeometry args={[BODY.headR * 0.8, 20, 14]} />
              </mesh>
            )}
            {hairStyle === 'buzz' && (
              <mesh material={hairMat} position={[0, 0.01, 0]} rotation={[-0.12, 0, 0]} scale={[1.0, 0.92, 1.0]}>
                <sphereGeometry args={[BODY.headR * 1.01, 26, 18, 0, TAU, 0, Math.PI * 0.5]} />
              </mesh>
            )}
            {(hairStyle === 'medium' || hairStyle === 'long') &&
              [-1, 1].map((s) => (
                <mesh key={`sidehair${s}`} material={hairMat} position={[s * BODY.headR * 0.9, -0.045, -0.018]} scale={[0.45, 1.0, 0.85]}>
                  <sphereGeometry args={[BODY.headR * 0.62, 14, 12]} />
                </mesh>
              ))}
            {hairStyle === 'long' && (
              <mesh material={hairMat} position={[0, -0.17, -0.07]} scale={[0.92, 1.5, 0.55]}>
                <sphereGeometry args={[BODY.headR * 0.68, 18, 14]} />
              </mesh>
            )}
            {hairStyle === 'bun' && (
              <mesh material={hairMat} position={[0, 0.09, -0.1]} scale={[1, 0.9, 1]}>
                <sphereGeometry args={[BODY.headR * 0.4, 16, 14]} />
              </mesh>
            )}
          </group>
        </group>

        {/* ── Arms ── */}
        {([-1, 1] as const).map((side) => {
          const isLeft = side === 1;
          return (
            <group
              key={`arm${side}`}
              ref={(g) => { if (isLeft) refs.current.armL = g; else refs.current.armR = g; }}
              position={[side * shoulderX, shoulderLocalY, 0]}
            >
              {/* deltoid blends into a tapered upper arm */}
              <mesh material={palette.sleeve === 'none' ? skinMat : sleeveMat} position={[0, 0.004, 0]} scale={[0.98, 0.92, 0.98]} castShadow>
                <sphereGeometry args={[bicepR, 20, 16]} />
              </mesh>
              <mesh material={skinMat} position={[0, -BODY.upperArm / 2, 0]} castShadow>
                <cylinderGeometry args={[bicepR, foreR * 1.02, BODY.upperArm, 20, 1]} />
              </mesh>
              {sleeveLen > 0 && (
                <mesh material={sleeveMat} position={[0, -sleeveLen / 2, 0]}>
                  <cylinderGeometry args={[bicepR * 1.14, bicepR * 1.2, sleeveLen, 18, 1, true]} />
                </mesh>
              )}
              {/* elbow + forearm */}
              <group
                ref={(g) => { if (isLeft) refs.current.elbowL = g; else refs.current.elbowR = g; }}
                position={[0, -BODY.upperArm, 0]}
              >
                <mesh material={skinMat} position={[0, 0, 0]} scale={[1, 0.92, 1]}>
                  <sphereGeometry args={[foreR * 1.02, 16, 14]} />
                </mesh>
                <mesh material={skinMat} position={[0, -BODY.foreArm / 2, 0]} castShadow>
                  <cylinderGeometry args={[foreR * 1.02, foreR * 0.8, BODY.foreArm, 18, 1]} />
                </mesh>
                {palette.sleeve === 'long' && (
                  <mesh material={sleeveMat} position={[0, -0.075, 0]}>
                    <cylinderGeometry args={[foreR * 1.24, foreR * 1.3, 0.15, 16, 1, true]} />
                  </mesh>
                )}
                <mesh material={trimMat} position={[0, -BODY.foreArm + 0.036, 0]}>
                  <cylinderGeometry args={[foreR * 0.96, foreR * 0.96, 0.022, 16]} />
                </mesh>
                {tier >= 3 && (
                  <mesh material={glowMat} position={[0, -BODY.foreArm * 0.62, 0]}>
                    <cylinderGeometry args={[foreR * 1.12, foreR * 1.12, 0.016, 16]} />
                  </mesh>
                )}
                {tier === 2 && (
                  <mesh material={trimMat} position={[0, -BODY.foreArm * 0.86, 0]}>
                    <cylinderGeometry args={[foreR * 1.24, foreR * 1.24, 0.05, 16]} />
                  </mesh>
                )}
                {/* hand: rounded mitt + thumb */}
                <group position={[0, -BODY.foreArm + 0.004, 0]} rotation={[0, 0, isLeft ? -0.08 : 0.08]}>
                  <mesh material={skinMat} position={[0, -0.004, 0]}>
                    <sphereGeometry args={[foreR * 0.8, 14, 12]} />
                  </mesh>
                  <RoundedBox args={[0.036, 0.078, 0.048]} radius={0.013} smoothness={4} position={[0, -0.042, 0.004]} material={skinMat} castShadow />
                  <mesh material={skinMat} position={[side * -0.012, -0.026, 0.03]} rotation={[0.5, 0, side * 0.35]} scale={[0.38, 0.8, 0.42]}>
                    <sphereGeometry args={[0.02, 10, 10]} />
                  </mesh>
                </group>
              </group>
              {tier === 4 && (
                <mesh material={trimMat} position={[0, 0.024, 0]} scale={[1.08, 0.72, 1.06]}>
                  <sphereGeometry args={[bicepR * 1.3, 18, 14]} />
                </mesh>
              )}
              {tier === 5 && (
                <mesh material={glowMat} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[bicepR * 1.12, 0.007, 8, 22]} />
                </mesh>
              )}
            </group>
          );
        })}

        {/* ── Tier trims on the chest ── */}
        {tier <= 4 && (
          <mesh material={trimMat} position={[0.058, 0.33, 0.109]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.042, 0.042, 0.012]} />
          </mesh>
        )}
        {tier === 2 && (
          <mesh material={trimMat} position={[0, 0.44, 0.06]} scale={[1, 0.7, 1]}>
            <torusGeometry args={[0.062, 0.007, 8, 24, Math.PI]} />
          </mesh>
        )}
        {tier === 3 && (
          <>
            {[-1, 1].map((s) => (
              <mesh key={`neon${s}`} material={glowMat} position={[s * 0.132, 0.3, 0.075]}>
                <boxGeometry args={[0.009, 0.14, 0.01]} />
              </mesh>
            ))}
          </>
        )}
        {tier === 4 && (
          <>
            {[-1, 1].map((s) => (
              <mesh key={`chev${s}`} material={trimMat} position={[s * 0.08, 0.33, 0.105]} rotation={[0, 0, s * 0.5]}>
                <boxGeometry args={[0.018, 0.1, 0.014]} />
              </mesh>
            ))}

          </>
        )}
        {tier === 5 && (
          <>
            <mesh material={glowMat} position={[0, 0.34, 0.113]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.062, 0.062, 0.014]} />
            </mesh>
            <mesh material={glowMat} position={[0, 0.34, 0.116]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.026, 0.026, 0.012]} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={`energy${s}`} material={glowMat} position={[s * 0.14, 0.29, 0.062]}>
                <boxGeometry args={[0.007, 0.12, 0.008]} />
              </mesh>
            ))}
          </>
        )}
      </group>

      {/* Pedestal */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <ringGeometry args={[0.3, 0.355, 72]} />
        <meshBasicMaterial color={tierInfo.auraColor} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <circleGeometry args={[0.3, 56]} />
        <meshBasicMaterial color={tierInfo.auraColor} transparent opacity={0.07} />
      </mesh>

      {tier >= 5 && (
        <mesh position={[0, 0.95, 0]}>
          <sphereGeometry args={[0.95, 26, 20]} />
          <meshBasicMaterial color={focusColor} transparent opacity={0.05} side={THREE.BackSide} />
        </mesh>
      )}
    </group>
  );
}

// ── Camera / framing ─────────────────────────────────────────────────────────

const FRAMING = {
  full: { lookY: 0.9, dist: 3.6 },
  half: { lookY: 1.32, dist: 1.86 },
  head: { lookY: 1.645, dist: 0.84 },
} as const;

function CameraRig({ framing, autoRotate, interactive }: { framing: AvatarFraming; autoRotate: boolean; interactive: boolean }) {
  const { camera } = useThree();
  const controls = useRef<any>(null);

  useEffect(() => {
    const f = FRAMING[framing];
    camera.position.set(0, f.lookY + 0.08, f.dist);
    camera.lookAt(0, f.lookY, 0);
    if (controls.current) {
      controls.current.target.set(0, f.lookY, 0);
      controls.current.update();
    }
  }, [framing, camera]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableZoom={false}
      enabled={interactive}
      autoRotate={autoRotate && interactive}
      autoRotateSpeed={0.75}
      minPolarAngle={THREE.MathUtils.degToRad(72)}
      maxPolarAngle={THREE.MathUtils.degToRad(108)}
      target={[0, FRAMING[framing].lookY, 0]}
    />
  );
}

function Studio({ focusColor, tier }: { focusColor: string; tier: number }) {
  return (
    <>
      <ambientLight intensity={0.85} />
      <hemisphereLight args={['#dcecff', '#141a24', 0.55]} />
      <directionalLight position={[2.6, 4.4, 3.2]} intensity={2.0} color="#fff2e0" castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-3, 2.2, -3]} intensity={2.0} color={tier >= 3 ? focusColor : '#a78bfa'} />
      <directionalLight position={[-2, 1.5, 3]} intensity={0.5} color="#9fb3c8" />
      <directionalLight position={[0.4, 1.6, 4]} intensity={1.0} color="#eaf4ff" />
      <Suspense fallback={null}>
        <Environment resolution={64}>
          <Lightformer intensity={1.9} position={[0, 4, 2]} scale={[6, 6, 1]} />
          <Lightformer intensity={1.05} color={focusColor} position={[-3, 1, -3]} scale={[4, 4, 1]} />
          <Lightformer intensity={0.8} color="#8b5cf6" position={[3, 1, -3]} scale={[4, 4, 1]} />
          <Lightformer intensity={0.4} color="#ffffff" position={[0, -2, 1]} scale={[6, 3, 1]} />
        </Environment>
      </Suspense>
      <ContactShadows position={[0, 0.001, 0]} opacity={0.5} scale={2.2} blur={2.4} far={1.2} color="#000000" />
    </>
  );
}

// ── 2D fallback portrait ─────────────────────────────────────────────────────

function Portrait2D({ level, framing, className }: { level: number; framing: AvatarFraming; className?: string }) {
  const tierInfo = getMascotTier(level);
  const p = outfitPalette(tierInfo.tier, DEFAULT_FOCUS_COLOR);
  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label={tierInfo.label.id}>
        <defs>
          <radialGradient id="pglow" cx="50%" cy="60%" r="60%">
            <stop offset="0%" stopColor={tierInfo.auraColor} stopOpacity="0.45" />
            <stop offset="100%" stopColor={tierInfo.auraColor} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="58" r="46" fill="url(#pglow)" />
        {framing === 'head' ? (
          <g>
            <circle cx="50" cy="48" r="27" fill={skin} />
            <path d="M23 45a27 27 0 0 1 54 0c-6-11-15-14-27-14s-21 3-27 14Z" fill={hair} />
            <circle cx="41" cy="48" r="4.5" fill="#f4f7fb" />
            <circle cx="59" cy="48" r="4.5" fill="#f4f7fb" />
            <circle cx="41" cy="48" r="2.2" fill="#20161f" />
            <circle cx="59" cy="48" r="2.2" fill="#20161f" />
            <path d="M43 59q7 5 14 0" stroke="#8a5340" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <ellipse cx="50" cy="86" rx="26" ry="7" fill={tierInfo.auraColor} opacity="0.35" />
            <rect x="38" y="52" width="24" height="30" rx="8" fill={p.top} />
            <rect x="42" y="70" width="16" height="18" rx="5" fill={p.bottom} />
            <rect x="34" y="54" width="6" height="20" rx="3" fill={p.top} />
            <rect x="60" y="54" width="6" height="20" rx="3" fill={p.top} />
            <circle cx="50" cy="40" r="18" fill={skin} />
            <path d="M32 38a18 18 0 0 1 36 0c-5-8-10-10-18-10s-13 2-18 10Z" fill={hair} />
            <circle cx="44" cy="40" r="3" fill="#f4f7fb" />
            <circle cx="56" cy="40" r="3" fill="#f4f7fb" />
            <circle cx="44" cy="40" r="1.5" fill="#20161f" />
            <circle cx="56" cy="40" r="1.5" fill="#20161f" />
          </g>
        )}
      </svg>
    </div>
  );
}

// ── Public component ─────────────────────────────────────────────────────────

export function Avatar3D({
  level,
  mood = 'idle',
  framing = 'full',
  size = 240,
  autoRotate = true,
  interactive = true,
  focusColor = DEFAULT_FOCUS_COLOR,
  bodyType,
  skinTone,
  hairStyle,
  hairColor,
  fill = false,
  className,
  onReady,
}: Avatar3DProps): JSX.Element {
  const [webgl] = useState<boolean>(() => supportsWebGL());
  const tierInfo = getMascotTier(level);

  if (!webgl) {
    return <Portrait2D level={level} framing={framing} className={className} />;
  }

  return (
    <div className={className} style={fill ? { width: '100%', height: '100%' } : { width: size, height: size, maxWidth: '100%' }}>
      <Canvas
        dpr={[1, 1.75]}
        shadows
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        camera={{ fov: 32, position: [0, 0.98, 3.6], near: 0.1, far: 100 }}
        onCreated={() => onReady?.()}
        style={{ touchAction: 'pan-y' }}
      >
        <Studio focusColor={focusColor} tier={tierInfo.tier} />
        <Suspense fallback={null}>
          <Character level={level} mood={mood} focusColor={focusColor} bodyType={bodyType} skinTone={skinTone} hairStyle={hairStyle} hairColor={hairColor} />
        </Suspense>
        <CameraRig framing={framing} autoRotate={autoRotate} interactive={interactive} />
      </Canvas>
    </div>
  );
}
