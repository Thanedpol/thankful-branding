"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useCpuPace } from "./useHero3D";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * "Thankie", the brand's chibi mascot (side-swept quiff, thick black glasses, sunny jacket,
 * headphones round the neck), built from plain three.js shapes with no model file. Drag to spin it all the way round, tap
 * to make it wave and hop, and its head follows the cursor. It walks a full
 * circle round the globe: off to the right, behind it, back out on the left, then
 * stops there to wave. Pointing at it or dragging it makes it stand still. It sleeps while
 * offscreen or in a hidden tab, and holds still for visitors who asked for
 * less motion.
 */

const TAU = Math.PI * 2;
const JUMP_SECONDS = 0.7;

// The walk: an ellipse round the globe seen from slightly above. The angle is 0
// nearest the viewer and grows to the right; lengths are shares of the hero square.
const HOME = -Math.PI / 2; // left of the globe, facing the viewer
const LAP_SECONDS = 24;
const REST_SECONDS = 4; // at home, each time round
function spot(angle: number) {
  const near = Math.cos(angle); // 1 in front of the globe, -1 behind it
  return { x: 0.5 + 0.4 * Math.sin(angle), y: 0.62 + 0.06 * near, scale: 0.93 + 0.13 * near, front: near > -0.02 };
}

interface Ctl {
  yaw: number; // turn around the vertical axis, radians
  vel: number; // spin left over after a flick, radians/second
  pend: number; // drag not yet applied, radians
  active: boolean; // finger/mouse is down
  idle: number; // seconds since the last drag
  look: { x: number; y: number }; // where the pointer is, -1..1 around the mascot
  wave: number; // seconds of waving left
  jump: number; // seconds of hop left
  angle: number; // where on the walk round the globe
  rest: number; // seconds left standing before walking on
  hover: boolean; // the mouse is on it
}

const SKIN = "#efc6a1";
const HAIR = "#17130f";
const JACKET = "#1d5fd8"; // royal blue body
const SLEEVE = "#0aa865"; // green sleeves, a colour-blocked bomber
const TEE = "#f6f8ff";
const JEANS = "#17244f";
const WHITE = "#f4f7ff";
const GREEN = "#00bf63";
const GOLD = "#f5c45e";
const INK = "#12151d";

/** Soft studio reflections, so glossy surfaces have something to reflect. */
function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pm.fromScene(room, 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      rt.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
}

/**
 * For browsers that draw on the CPU: the studio light is painted once onto a
 * small ball per finish, and every part then looks its shade up from there
 * instead of computing reflections for each pixel. The lights and the camera
 * never move, so the picture stays the same.
 */
function BakedLight() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const made: { dispose: () => void }[] = [];
    const balls = new Map<string, THREE.Texture>();
    const ball = new THREE.SphereGeometry(1, 48, 32);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    cam.position.z = 5;
    const lights: THREE.Object3D[] = [];
    const parts: THREE.Mesh[] = [];
    scene.traverse((o) => {
      if ((o as THREE.Light).isLight) lights.push(o.clone());
      if ((o as THREE.Mesh).isMesh) parts.push(o as THREE.Mesh);
    });
    const shade = (m: THREE.MeshPhysicalMaterial) => {
      const coat = m.clearcoat ?? 0;
      const key = `${m.roughness}/${coat}`;
      const old = balls.get(key);
      if (old) return old;
      const studio = new THREE.Scene();
      studio.environment = scene.environment;
      studio.environmentIntensity = scene.environmentIntensity;
      const white = new THREE.MeshPhysicalMaterial({
        roughness: m.roughness,
        clearcoat: coat,
        clearcoatRoughness: m.clearcoatRoughness ?? 0,
      });
      studio.add(new THREE.Mesh(ball, white), ...lights.map((l) => l.clone()));
      const rt = new THREE.WebGLRenderTarget(192, 192, { type: THREE.HalfFloatType });
      gl.setRenderTarget(rt);
      gl.render(studio, cam);
      gl.setRenderTarget(null);
      white.dispose();
      made.push(rt);
      balls.set(key, rt.texture);
      return rt.texture;
    };
    for (const p of parts) {
      const m = p.material as THREE.MeshPhysicalMaterial;
      if (!m.isMeshStandardMaterial) continue;
      const glowing = m.emissive.getHex() !== 0;
      const cheap = glowing
        ? new THREE.MeshBasicMaterial({ color: m.color })
        : new THREE.MeshMatcapMaterial({
            color: m.color,
            matcap: shade(m),
            transparent: m.transparent,
            opacity: m.opacity,
            depthWrite: m.depthWrite,
          });
      made.push(cheap);
      p.material = cheap;
      m.dispose();
    }
    ball.dispose();
    return () => made.forEach((d) => d.dispose());
  }, [gl, scene]);
  return null;
}

const HEAD: [number, number, number] = [1, 0.97, 0.96];

/**
 * One lock of the swept fringe, laid on the forehead at (x, y) and tilted to
 * follow the curve of the skull. Spread left to right and angled downward, they
 * make the side-parted quiff from the reference photo.
 */
function lock(x: number, y: number, sx: number, sy: number, sz: number, rz: number) {
  const z = Math.sqrt(Math.max(0.05, 1 - (x / HEAD[0]) ** 2 - (y / HEAD[1]) ** 2)) * HEAD[2] + 0.035;
  const rot: [number, number, number] = [-Math.asin(Math.min(0.95, y / HEAD[1])) * 0.85, Math.asin(Math.max(-0.95, Math.min(0.95, x))) * 0.8, rz];
  return { pos: [x, y, z] as [number, number, number], scale: [sx, sy, sz] as [number, number, number], rot };
}
const LOCKS = [
  lock(-0.5, 0.7, 0.24, 0.085, 0.15, -0.1),
  lock(-0.3, 0.84, 0.36, 0.09, 0.17, -0.3),
  lock(0.05, 0.93, 0.44, 0.1, 0.2, -0.3),
  lock(-0.02, 0.79, 0.4, 0.095, 0.18, -0.36),
  lock(0.3, 0.71, 0.36, 0.09, 0.16, -0.44),
  lock(0.56, 0.6, 0.26, 0.08, 0.14, -0.52),
];

function roundedRect(path: THREE.Shape | THREE.Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
}

function radialTexture(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function Mascot({
  ctl,
  still,
  onInvalidate,
  onPlace,
  lite,
}: {
  lite: boolean;
  ctl: MutableRefObject<Ctl>;
  still: boolean;
  onPlace: (angle: number) => void;
  onInvalidate: (fn: () => void) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => onInvalidate(invalidate), [invalidate, onInvalidate]);

  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const pad = useRef<THREE.Mesh>(null);
  const st = useRef({ t: 0, blinkAt: 2.2, blink: 0, sway: 0, wave: 0, walk: 0, step: 0, face: 0 });

  const geo = useMemo(() => {
    // thick black rectangular frames, as in the photo
    const outer = new THREE.Shape();
    roundedRect(outer, 0.64, 0.48, 0.14);
    const hole = new THREE.Path();
    roundedRect(hole, 0.5, 0.34, 0.1);
    outer.holes.push(hole);
    const lensShape = new THREE.Shape();
    roundedRect(lensShape, 0.52, 0.36, 0.1);
    // A single head, widened toward the jaw so the cute round skull reads firmer.
    // Normals are left as the sphere's: the change is gentle and this keeps it seamless.
    const head = new THREE.SphereGeometry(1, 64, 48);
    const hp = head.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const y = hp.getY(i);
      if (y < 0) {
        const k = Math.sin(Math.min(1, -y) * (Math.PI / 2));
        hp.setX(i, hp.getX(i) * (1 + 0.13 * k));
        hp.setZ(i, hp.getZ(i) * (1 + 0.03 * k));
        hp.setY(i, y * (1 + 0.04 * k));
      }
    }
    hp.needsUpdate = true;
    return {
      head,
      frame: new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }),
      lens: new THREE.ShapeGeometry(lensShape),
      shoe: new RoundedBoxGeometry(0.42, 0.22, 0.64, 4, 0.1),
      sole: new RoundedBoxGeometry(0.44, 0.07, 0.66, 3, 0.03),
      tee: new RoundedBoxGeometry(0.3, 0.8, 0.08, 3, 0.035),
      // headphone cable resting round the neck
      cable: new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.27, -0.3, 0.46),
          new THREE.Vector3(-0.3, -0.05, 0.38),
          new THREE.Vector3(-0.05, 0.05, 0.3),
          new THREE.Vector3(0.05, 0.05, 0.3),
          new THREE.Vector3(0.3, -0.05, 0.38),
          new THREE.Vector3(0.27, -0.3, 0.46),
        ]),
        24,
        0.02,
        6,
        false
      ),
    };
  }, []);
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
    },
    [geo]
  );
  const tex = useMemo(
    () => ({
      floor: radialTexture([
        [0, "rgba(70,255,168,0.85)"],
        [0.45, "rgba(0,191,99,0.28)"],
        [1, "rgba(0,191,99,0)"],
      ]),
      aura: radialTexture([
        [0, "rgba(40,220,140,0.34)"],
        [0.5, "rgba(20,140,110,0.12)"],
        [1, "rgba(20,140,110,0)"],
      ]),
    }),
    []
  );
  useEffect(
    () => () => {
      tex.floor.dispose();
      tex.aura.dispose();
    },
    [tex]
  );

  useFrame((_, rawDt) => {
    const c = ctl.current;
    const s = st.current;
    const dt = Math.min(rawDt, 0.05);
    s.t += dt;

    // ─ spin: follows the drag, coasts after a flick, then eases back to face front ─
    if (c.active) {
      c.yaw += c.pend;
      // a flick can spin it, but never so hard it blurs
      c.vel = Math.max(-9, Math.min(9, c.vel + ((dt > 0 ? c.pend / dt : 0) - c.vel) * 0.35));
      c.pend = 0;
      c.idle = 0;
    } else if (!still) {
      c.idle += dt;
      c.yaw += c.vel * dt;
      c.vel *= Math.exp(-dt * 2.2);
      if (c.idle > 1.8) {
        const front = Math.round(c.yaw / TAU) * TAU;
        c.yaw += (front - c.yaw) * (1 - Math.exp(-dt * 2.2));
      }
    }
    const resting = !c.active && c.idle > 1.8 && Math.abs(c.vel) < 0.3;
    s.sway += ((resting && !still ? 1 : 0) - s.sway) * (1 - Math.exp(-dt * 3));

    // ─ walk: on round the globe, unless someone is with it or it is resting at home ─
    const stay = still || c.active || c.hover || c.idle < 2.5 || c.wave > 0;
    if (!stay && c.rest > 0) c.rest -= dt;
    const going = !stay && c.rest <= 0;
    s.walk += ((going ? 1 : 0) - s.walk) * (1 - Math.exp(-dt * 5));
    if (s.walk > 0.01) {
      const from = c.angle;
      c.angle += (TAU / LAP_SECONDS) * s.walk * dt;
      s.step += 7.5 * s.walk * dt;
      if (from < HOME + TAU && c.angle >= HOME + TAU) {
        c.angle -= TAU;
        c.rest = REST_SECONDS;
        c.wave = 2.2;
      }
    }
    onPlace(c.angle);
    // turn the short way: along the path when walking, to the viewer when standing
    const turn = (going ? c.angle + Math.PI / 2 : 0) - s.face;
    s.face += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 5));
    const swing = Math.sin(s.step) * s.walk;
    legs.current.forEach((leg, i) => {
      if (leg) leg.rotation.x = (i ? -1 : 1) * swing * 0.55;
    });

    const g = root.current;
    let lift = 0;
    if (g) {
      g.rotation.y = c.yaw + s.face + Math.sin(s.t * 0.7) * 0.22 * s.sway * (1 - s.walk);
      let y = still ? 0 : Math.sin(s.t * 1.5) * 0.07 * (1 - s.walk) + Math.abs(Math.cos(s.step)) * 0.09 * s.walk;
      let stretch = 1;
      if (c.jump > 0) {
        const p = 1 - c.jump / JUMP_SECONDS;
        lift = Math.sin(p * Math.PI);
        y += lift * 0.7;
        stretch = 1 + 0.07 * lift;
        c.jump -= dt;
      }
      g.position.y = y;
      g.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
    }

    // ─ head follows the pointer while the mascot faces front ─
    const h = head.current;
    if (h) {
      const front = Math.max(0, Math.cos(g?.rotation.y ?? 0));
      const k = 1 - Math.exp(-dt * 6);
      h.rotation.y += (c.look.x * 0.5 * front - h.rotation.y) * k;
      h.rotation.x += (c.look.y * 0.3 * front - h.rotation.x) * k;
      h.rotation.z = still ? 0 : Math.sin(s.t * 1.1) * 0.025;
    }

    // ─ blink ─
    if (!still && s.t > s.blinkAt) {
      s.blink = 0.13;
      s.blinkAt = s.t + 2.4 + Math.random() * 3;
    }
    if (eyes.current) eyes.current.scale.y = s.blink > 0 ? 0.1 : 1;
    s.blink -= dt;

    // ─ arms: a confident wide stance, one hand waves on hello and on tap ─
    s.wave += ((c.wave > 0 ? 1 : 0) - s.wave) * (1 - Math.exp(-dt * 8));
    c.wave -= dt;
    if (armR.current) {
      const rest = 0.42 + (still ? 0 : Math.sin(s.t * 1.2) * 0.03);
      armR.current.rotation.z = rest + (2.55 + Math.sin(s.t * 11) * 0.35 - rest) * s.wave;
      armR.current.rotation.x = swing * 0.6;
    }
    if (armL.current) {
      armL.current.rotation.z = -0.42 - (still ? 0 : Math.sin(s.t * 1.2 + 1) * 0.03);
      armL.current.rotation.x = -swing * 0.6;
    }

    // ─ glow under the feet shrinks as it hops up ─
    if (pad.current) {
      const k = 1 - lift * 0.35;
      pad.current.scale.set(k, k, k);
      pad.current.position.y = -2.1 - (g ? g.position.y : 0);
    }
  });

  return (
    <>
      <Studio />
      {lite && <BakedLight />}
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 6]} intensity={2.4} />
      <pointLight position={[-5, 2, -4]} intensity={40} color="#5aa0ff" />
      <pointLight position={[5, -1, -3]} intensity={25} color={GOLD} />

      {/* a green glow behind and under him; stays put while the body bobs */}
      <mesh position={[0, 0.2, -2.5]}>
        <planeGeometry args={[4.6, 4.6]} />
        <meshBasicMaterial map={tex.aura} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={pad} position={[0, -2.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.8, 2.8]} />
        <meshBasicMaterial map={tex.floor} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>

      <group ref={root} position={[0, 0.2, 0]}>
        {/* legs: denim, feet planted wide; pivot at the hip */}
        {([-0.27, 0.27] as const).map((x, i) => (
          <group
            key={x}
            ref={(el) => {
              legs.current[i] = el;
            }}
            position={[x, -1.1, 0]}
          >
            <mesh position={[0, -0.3, 0]}>
              <capsuleGeometry args={[0.2, 0.32, 8, 14]} />
              <meshPhysicalMaterial color={JEANS} roughness={0.7} />
            </mesh>
            <mesh geometry={geo.shoe} position={[0, -0.72, 0.08]}>
              <meshPhysicalMaterial color={WHITE} roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.3} />
            </mesh>
            <mesh geometry={geo.sole} position={[0, -0.85, 0.08]}>
              <meshStandardMaterial color={GREEN} emissive={GREEN} emissiveIntensity={0.9} roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* body: broad shoulders in an open sunny jacket over a white tee */}
        <mesh position={[0, -0.55, 0]} scale={[1.22, 1, 0.84]}>
          <capsuleGeometry args={[0.5, 0.34, 10, 24]} />
          <meshPhysicalMaterial color={JACKET} roughness={0.55} clearcoat={0.2} clearcoatRoughness={0.5} />
        </mesh>
        <mesh geometry={geo.tee} position={[0, -0.5, 0.43]}>
          <meshPhysicalMaterial color={TEE} roughness={0.6} />
        </mesh>
        {/* green hem band round the bottom of the jacket */}
        <group position={[0, -0.9, 0]} scale={[1.22, 1, 0.84]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.468, 0.05, 12, 48]} />
            <meshPhysicalMaterial color={SLEEVE} roughness={0.45} clearcoat={0.4} />
          </mesh>
        </group>
        {/* zip edges */}
        {([-0.17, 0.17] as const).map((x) => (
          <mesh key={`z${x}`} position={[x, -0.5, 0.44]}>
            <boxGeometry args={[0.025, 0.8, 0.05]} />
            <meshStandardMaterial color="#c99a10" metalness={0.4} roughness={0.5} />
          </mesh>
        ))}
        {/* headphones resting round his neck */}
        <mesh geometry={geo.cable}>
          <meshStandardMaterial color={INK} roughness={0.5} />
        </mesh>
        {([-0.27, 0.27] as const).map((x) => (
          <group key={`p${x}`} position={[x, -0.32, 0.47]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.15, 0.15, 0.11, 28]} />
              <meshPhysicalMaterial color={WHITE} roughness={0.25} clearcoat={1} />
            </mesh>
            <mesh position={[0, 0.058, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.02, 24]} />
              <meshStandardMaterial color="#46ffa8" emissive="#46ffa8" emissiveIntensity={0.8} />
            </mesh>
          </group>
        ))}
        {/* neck */}
        <mesh position={[0, -0.02, 0]}>
          <cylinderGeometry args={[0.24, 0.27, 0.3, 20]} />
          <meshPhysicalMaterial color={SKIN} roughness={0.6} />
        </mesh>

        {/* arms: strong sleeves, fists; pivot at the shoulder */}
        {([
          [armR, 0.68],
          [armL, -0.68],
        ] as const).map(([ref, x]) => (
          <group key={x} ref={ref} position={[x, -0.28, 0]}>
            <mesh position={[0, -0.22, 0]}>
              <capsuleGeometry args={[0.17, 0.22, 8, 14]} />
              <meshPhysicalMaterial color={SLEEVE} roughness={0.5} clearcoat={0.3} />
            </mesh>
            <mesh position={[0, -0.55, 0]}>
              <sphereGeometry args={[0.19, 20, 20]} />
              <meshPhysicalMaterial color={SKIN} roughness={0.6} />
            </mesh>
          </group>
        ))}

        {/* head */}
        <group ref={head} position={[0, 1.0, 0]}>
          <mesh geometry={geo.head} scale={HEAD}>
            <meshPhysicalMaterial color={SKIN} roughness={0.55} clearcoat={0.2} clearcoatRoughness={0.5} />
          </mesh>

          {/* hair: short sides, a swept-back cap, big quiff, fringe falling to one side */}
          <mesh scale={[HEAD[0] * 1.07, HEAD[1] * 1.06, HEAD[2] * 1.06]} rotation={[-0.45, 0, 0]}>
            <sphereGeometry args={[1, 48, 36, 0, TAU, 0, 1.5]} />
            <meshPhysicalMaterial color={HAIR} roughness={0.7} clearcoat={0.12} clearcoatRoughness={0.7} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0.1, 0.94, 0.14]} rotation={[-0.3, 0, -0.18]} scale={[0.86, 0.25, 0.6]}>
            <sphereGeometry args={[1, 32, 24]} />
            <meshPhysicalMaterial color={HAIR} roughness={0.7} clearcoat={0.12} clearcoatRoughness={0.7} />
          </mesh>
          {LOCKS.map((l, i) => (
            <mesh key={i} position={l.pos} rotation={l.rot} scale={l.scale}>
              <sphereGeometry args={[1, 24, 18]} />
              <meshPhysicalMaterial color={HAIR} roughness={0.7} clearcoat={0.12} clearcoatRoughness={0.7} />
            </mesh>
          ))}
          {([-1, 1] as const).map((sx) => (
            <mesh key={`sb${sx}`} position={[sx * 0.93, 0.2, 0.2]} scale={[0.1, 0.28, 0.16]}>
              <sphereGeometry args={[1, 16, 16]} />
              <meshPhysicalMaterial color={HAIR} roughness={0.7} />
            </mesh>
          ))}

          {/* eyes */}
          <group ref={eyes} position={[0, 0.02, 0.86]}>
            {([-0.36, 0.36] as const).map((x) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh scale={[0.1, 0.14, 0.07]}>
                  <sphereGeometry args={[1, 20, 20]} />
                  <meshPhysicalMaterial color={INK} roughness={0.1} clearcoat={1} />
                </mesh>
                <mesh position={[0.035, 0.05, 0.06]}>
                  <sphereGeometry args={[0.03, 12, 12]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>
          {/* thick black rectangular glasses */}
          {([-0.37, 0.37] as const).map((x) => (
            <group key={`g${x}`} position={[x, 0.02, 0.9]} rotation={[0, x < 0 ? -0.22 : 0.22, 0]}>
              <mesh geometry={geo.frame} position={[0, 0, -0.02]}>
                <meshPhysicalMaterial color={INK} roughness={0.25} clearcoat={1} />
              </mesh>
              <mesh geometry={geo.lens} position={[0, 0, 0.01]}>
                <meshPhysicalMaterial color="#cfe6ff" transparent opacity={0.12} roughness={0.05} clearcoat={1} depthWrite={false} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.07, 0.93]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.12, 8]} />
            <meshPhysicalMaterial color={INK} roughness={0.25} clearcoat={1} />
          </mesh>
          {/* brows: thick and slightly lowered inward, a firm look */}
          {([-0.37, 0.37] as const).map((x) => (
            <mesh key={`b${x}`} position={[x, 0.42, 0.88]} rotation={[0, 0, (x < 0 ? -0.2 : 0.2) - Math.PI / 2]}>
              <capsuleGeometry args={[0.04, 0.24, 4, 8]} />
              <meshStandardMaterial color={HAIR} />
            </mesh>
          ))}
          {/* nose */}
          <mesh position={[0, -0.17, 0.95]} scale={[1, 0.8, 0.8]}>
            <sphereGeometry args={[0.065, 14, 14]} />
            <meshPhysicalMaterial color="#e6ad86" roughness={0.5} />
          </mesh>
          {/* a confident smirk, higher on one side */}
          <mesh position={[0.04, -0.4, 0.86]} rotation={[0.12, 0, Math.PI + 0.14]} scale={[1.1, 0.8, 1]}>
            <torusGeometry args={[0.16, 0.022, 8, 28, Math.PI * 0.8]} />
            <meshStandardMaterial color="#7a3b2e" />
          </mesh>
          {([-0.6, 0.6] as const).map((x) => (
            <mesh key={`c${x}`} position={[x, -0.2, 0.74]} rotation={[0, x < 0 ? -0.7 : 0.7, 0]} scale={[1, 0.6, 0.3]}>
              <sphereGeometry args={[0.15, 16, 16]} />
              <meshBasicMaterial color="#ff8f9c" transparent opacity={0.3} depthWrite={false} />
            </mesh>
          ))}
          {/* ears */}
          {([-1.0, 1.0] as const).map((x) => (
            <mesh key={`e${x}`} position={[x, -0.05, 0]} scale={[0.6, 1, 0.8]}>
              <sphereGeometry args={[0.2, 16, 16]} />
              <meshPhysicalMaterial color={SKIN} roughness={0.6} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}

/** If WebGL is unavailable the mascot simply isn't drawn; the page is fine without it. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {}
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function MascotScene({ lite = false }: { lite?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const size = useRef({ hero: 0, w: 0, h: 0 });
  const ctl = useRef<Ctl>({
    yaw: 0,
    vel: 0,
    pend: 0,
    active: false,
    idle: 9,
    look: { x: 0, y: 0 },
    wave: 2.4, // says hello on arrival
    jump: 0,
    angle: HOME,
    rest: REST_SECONDS,
    hover: false,
  });
  const down = useRef({ x: 0, y: 0, t: 0, moved: 0 });
  const last = useRef({ x: 0 });
  const invalidateRef = useRef<() => void>(() => {});
  const onInvalidate = useMemo(
    () => (fn: () => void) => {
      invalidateRef.current = fn;
    },
    []
  );
  // Moves the whole box, so the globe's canvas can cover it: behind the globe it
  // drops below that layer (z-5 in Hero.tsx), in front it rises above.
  const place = useMemo(
    () => (angle: number) => {
      const el = wrap.current;
      const { hero, w, h } = size.current;
      if (!el || !hero) return;
      const p = spot(angle);
      el.style.transform = `translate3d(${(p.x * hero - w / 2).toFixed(1)}px, ${(p.y * hero - h / 2).toFixed(1)}px, 0) scale(${p.scale.toFixed(3)})`;
      el.style.zIndex = p.front ? "10" : "0";
      // the hint would trail over other labels, so it shows only at home
      if (hint.current) hint.current.style.opacity = Math.abs(angle - HOME) < 0.03 ? "1" : "0";
    },
    []
  );
  const [active, setActive] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hinted, setHinted] = useState(false);

  useEffect(() => {
    const r = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduced(r);
    if (r) ctl.current.wave = 0;
    const el = wrap.current;
    if (!el) return;
    const measure = () => {
      size.current = { hero: el.parentElement?.clientWidth ?? 0, w: el.offsetWidth, h: el.offsetHeight };
      place(ctl.current.angle);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    let visible = true;
    const sync = () => setActive(visible && !document.hidden);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    // the head follows the cursor anywhere on the page
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = el.getBoundingClientRect();
      const nx = (e.clientX - (b.left + b.width / 2)) / (window.innerWidth * 0.5);
      const ny = (e.clientY - (b.top + b.height * 0.3)) / (window.innerHeight * 0.5);
      ctl.current.look.x = Math.max(-1, Math.min(1, nx));
      ctl.current.look.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
    };
  }, [place]);

  function hello() {
    ctl.current.wave = 2;
    if (!reduced) ctl.current.jump = JUMP_SECONDS;
    invalidateRef.current();
  }
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current.x = e.clientX;
    down.current = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    const c = ctl.current;
    c.active = true;
    c.vel = 0;
    setDragging(true);
    setHinted(true);
    if (e.pointerType === "mouse") e.preventDefault();
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const c = ctl.current;
    if (!c.active) return;
    const dx = e.clientX - last.current.x;
    last.current.x = e.clientX;
    down.current.moved += Math.abs(dx) + Math.abs(e.movementY || 0);
    c.pend += dx * 0.012;
    invalidateRef.current();
  }
  function endDrag() {
    const c = ctl.current;
    if (!c.active) return;
    c.active = false;
    setDragging(false);
    // a tap, not a drag: say hi
    if (down.current.moved < 6 && performance.now() - down.current.t < 450) hello();
  }

  const moving = !reduced || dragging;
  const frameloop = !active ? "never" : moving && !lite ? "always" : "demand";
  useCpuPace(lite && active && moving, () => invalidateRef.current(), (beat) => beat % 2 === 1);

  return (
    <div
      ref={wrap}
      role="button"
      tabIndex={0}
      aria-label="Thankie มาสคอตของ Thankful: คลิกเพื่อทักทาย ลากเพื่อหมุน"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          hello();
        }
      }}
      className={`absolute left-0 top-0 aspect-[3/4] w-[42%] select-none rounded-3xl md:w-[36%] outline-none focus-visible:ring-2 focus-visible:ring-[#f5c45e]/70 ${
        dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      // vertical swipes still scroll the page on touch screens; horizontal ones spin the mascot
      style={{ touchAction: "pan-y" }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") ctl.current.hover = true;
      }}
      onPointerLeave={() => {
        ctl.current.hover = false;
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <Boundary>
        <Canvas
          dpr={[1, lite ? 1.25 : 1.75]}
          camera={{ position: [0, 0.25, 10.4], fov: 30 }}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          frameloop={frameloop}
          style={{ position: "absolute", inset: 0 }}
          aria-hidden
        >
          <Suspense fallback={null}>
            <Mascot ctl={ctl} still={reduced} onInvalidate={onInvalidate} onPlace={place} lite={lite} />
          </Suspense>
        </Canvas>
      </Boundary>
      {!hinted && (
        <p
          ref={hint}
          className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap transition-opacity duration-300 rounded-full border border-white/15 bg-[#050a18]/80 px-2.5 py-1 font-mono text-[10px] text-white/80 backdrop-blur-md"
        >
          ลากหมุน · แตะทักทาย
        </p>
      )}
    </div>
  );
}
