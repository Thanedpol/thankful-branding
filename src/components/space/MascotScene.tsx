"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * "Thankie", the brand's astronaut-bot mascot, built from plain three.js
 * shapes (no model file to download). Drag to spin it all the way round, tap
 * to make it wave and hop, and its head follows the cursor. It sleeps while
 * offscreen or in a hidden tab, and holds still for visitors who asked for
 * less motion.
 */

const TAU = Math.PI * 2;
const JUMP_SECONDS = 0.7;

interface Ctl {
  yaw: number; // turn around the vertical axis, radians
  vel: number; // spin left over after a flick, radians/second
  pend: number; // drag not yet applied, radians
  active: boolean; // finger/mouse is down
  idle: number; // seconds since the last drag
  look: { x: number; y: number }; // where the pointer is, -1..1 around the mascot
  wave: number; // seconds of waving left
  jump: number; // seconds of hop left
}

const WHITE = "#f3f7ff";
const NAVY = "#06102a";
const BLUE = "#1659d6";
const GREEN = "#00bf63";
const GOLD = "#f5c45e";
const GLOW = "#46ffa8";

function Mascot({
  ctl,
  still,
  onInvalidate,
}: {
  ctl: MutableRefObject<Ctl>;
  still: boolean;
  onInvalidate: (fn: () => void) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => onInvalidate(invalidate), [invalidate, onInvalidate]);

  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const flameL = useRef<THREE.Group>(null);
  const flameR = useRef<THREE.Group>(null);
  const orb = useRef<THREE.MeshStandardMaterial>(null);
  const st = useRef({ t: 0, blinkAt: 2.2, blink: 0, sway: 0, wave: 0 });

  // the curved microphone arm of the headset, nodding to the logo's mic
  const mic = useMemo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.9, -0.1, 0.05),
          new THREE.Vector3(0.95, -0.3, 0.38),
          new THREE.Vector3(0.62, -0.36, 0.76),
          new THREE.Vector3(0.26, -0.2, 0.9),
        ]),
        24,
        0.026,
        8,
        false
      ),
    []
  );
  useEffect(() => () => mic.dispose(), [mic]);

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

    const g = root.current;
    if (g) {
      g.rotation.y = c.yaw + Math.sin(s.t * 0.7) * 0.22 * s.sway;
      let y = still ? 0 : Math.sin(s.t * 1.5) * 0.09;
      let stretch = 1;
      if (c.jump > 0) {
        const p = 1 - c.jump / JUMP_SECONDS;
        y += Math.sin(p * Math.PI) * 0.7;
        stretch = 1 + 0.07 * Math.sin(p * Math.PI);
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
    }

    // ─ blink ─
    if (!still && s.t > s.blinkAt) {
      s.blink = 0.13;
      s.blinkAt = s.t + 2.4 + Math.random() * 3;
    }
    if (eyes.current) eyes.current.scale.y = s.blink > 0 ? 0.12 : 1;
    s.blink -= dt;

    // ─ arms: wave on hello and on tap ─
    s.wave += ((c.wave > 0 ? 1 : 0) - s.wave) * (1 - Math.exp(-dt * 8));
    c.wave -= dt;
    if (armR.current) {
      const rest = 0.35 + (still ? 0 : Math.sin(s.t * 1.2) * 0.04);
      armR.current.rotation.z = rest + (2.5 + Math.sin(s.t * 11) * 0.35 - rest) * s.wave;
    }
    if (armL.current) armL.current.rotation.z = -0.35 - (still ? 0 : Math.sin(s.t * 1.2 + 1) * 0.04);

    // ─ jet flames and the antenna light ─
    const burn = (c.jump > 0 ? 1.7 : 1) * (still ? 1 : 0.85 + 0.2 * Math.sin(s.t * 28));
    if (flameL.current) flameL.current.scale.y = burn;
    if (flameR.current) flameR.current.scale.y = burn * (still ? 1 : 0.95 + 0.1 * Math.sin(s.t * 31 + 1));
    if (orb.current) orb.current.emissiveIntensity = 1.4 + (still ? 0 : 0.6 * Math.sin(s.t * 3));
  });

  return (
    <>
      <ambientLight intensity={1.1} />
      <directionalLight position={[3, 4, 5]} intensity={2.6} />
      <pointLight position={[-4, 1, -3]} intensity={30} color="#5aa0ff" />
      <pointLight position={[3, -2, 3]} intensity={10} color={GOLD} />

      <group ref={root} position={[0, 0.1, 0]}>
        {/* body */}
        <mesh position={[0, -0.45, 0]}>
          <capsuleGeometry args={[0.5, 0.55, 8, 20]} />
          <meshStandardMaterial color={BLUE} roughness={0.5} metalness={0.1} />
        </mesh>
        {/* chest badge */}
        <mesh position={[0, -0.35, 0.5]}>
          <torusGeometry args={[0.17, 0.035, 12, 32]} />
          <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.35, 0.5]}>
          <circleGeometry args={[0.14, 24]} />
          <meshBasicMaterial color={GLOW} />
        </mesh>
        {/* jet pack on the back, so spinning it round shows something */}
        <mesh position={[0, -0.35, -0.55]}>
          <boxGeometry args={[0.62, 0.62, 0.22]} />
          <meshStandardMaterial color={WHITE} roughness={0.5} />
        </mesh>
        {([-0.22, 0.22] as const).map((x) => (
          <group key={x} ref={x < 0 ? flameL : flameR} position={[x, -1.27, 0]}>
            <mesh position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.13, 0.4, 14]} />
              <meshBasicMaterial color="#ffb347" />
            </mesh>
          </group>
        ))}
        {([-0.22, 0.22] as const).map((x) => (
          <mesh key={`n${x}`} position={[x, -1.2, 0]}>
            <cylinderGeometry args={[0.15, 0.12, 0.14, 16]} />
            <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} />
          </mesh>
        ))}

        {/* arms: pivot at the shoulder, hanging down */}
        <group ref={armR} position={[0.58, -0.15, 0]}>
          <mesh position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.13, 0.3, 6, 12]} />
            <meshStandardMaterial color={WHITE} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.64, 0]}>
            <sphereGeometry args={[0.17, 16, 16]} />
            <meshStandardMaterial color={WHITE} roughness={0.5} />
          </mesh>
        </group>
        <group ref={armL} position={[-0.58, -0.15, 0]}>
          <mesh position={[0, -0.3, 0]}>
            <capsuleGeometry args={[0.13, 0.3, 6, 12]} />
            <meshStandardMaterial color={WHITE} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.64, 0]}>
            <sphereGeometry args={[0.17, 16, 16]} />
            <meshStandardMaterial color={WHITE} roughness={0.5} />
          </mesh>
        </group>

        {/* head */}
        <group ref={head} position={[0, 0.75, 0]}>
          <mesh>
            <sphereGeometry args={[0.85, 40, 32]} />
            <meshStandardMaterial color={WHITE} roughness={0.4} metalness={0.05} />
          </mesh>
          {/* visor */}
          <mesh position={[0, 0.03, 0.52]} scale={[1, 0.78, 0.55]}>
            <sphereGeometry args={[0.62, 32, 24]} />
            <meshStandardMaterial color={NAVY} roughness={0.15} metalness={0.6} />
          </mesh>
          {/* eyes and smile glow on their own, like a screen */}
          <group ref={eyes} position={[0, 0.07, 0.845]}>
            {([-0.2, 0.2] as const).map((x) => (
              <mesh key={x} position={[x, 0, 0]} scale={[0.5, 0.85, 0.3]}>
                <sphereGeometry args={[0.15, 16, 16]} />
                <meshBasicMaterial color={GLOW} />
              </mesh>
            ))}
          </group>
          <mesh position={[0, -0.1, 0.845]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.12, 0.02, 8, 24, Math.PI]} />
            <meshBasicMaterial color={GLOW} />
          </mesh>
          {/* headset: band over the top, green ear cups, mic arm */}
          <mesh>
            <torusGeometry args={[0.92, 0.035, 12, 56, Math.PI]} />
            <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} />
          </mesh>
          {([-0.9, 0.9] as const).map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.21, 0.21, 0.17, 24]} />
              <meshStandardMaterial color={GREEN} roughness={0.4} emissive={GREEN} emissiveIntensity={0.25} />
            </mesh>
          ))}
          <mesh geometry={mic}>
            <meshStandardMaterial color={GOLD} metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0.26, -0.2, 0.9]}>
            <sphereGeometry args={[0.065, 14, 14]} />
            <meshStandardMaterial color={GREEN} emissive={GREEN} emissiveIntensity={0.6} />
          </mesh>
          {/* antenna with a light on top, tucked behind the headset band */}
          <mesh position={[0, 0.9, -0.36]} rotation={[-0.3, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.32, 8]} />
            <meshStandardMaterial color={WHITE} />
          </mesh>
          <mesh position={[0, 1.06, -0.42]}>
            <sphereGeometry args={[0.085, 16, 16]} />
            <meshStandardMaterial ref={orb} color={GOLD} emissive={GOLD} emissiveIntensity={1.4} />
          </mesh>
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

export default function MascotScene() {
  const wrap = useRef<HTMLDivElement>(null);
  const ctl = useRef<Ctl>({
    yaw: 0,
    vel: 0,
    pend: 0,
    active: false,
    idle: 9,
    look: { x: 0, y: 0 },
    wave: 2.4, // says hello on arrival
    jump: 0,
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
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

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

  const frameloop = !active ? "never" : reduced && !dragging ? "demand" : "always";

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
      className={`relative aspect-[3/4] w-full select-none rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-[#f5c45e]/70 ${
        dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      // vertical swipes still scroll the page on touch screens; horizontal ones spin the mascot
      style={{ touchAction: "pan-y" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <Boundary>
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [0, 0.1, 8.2], fov: 30 }}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          frameloop={frameloop}
          style={{ position: "absolute", inset: 0 }}
          aria-hidden
        >
          <Suspense fallback={null}>
            <Mascot ctl={ctl} still={reduced} onInvalidate={onInvalidate} />
          </Suspense>
        </Canvas>
      </Boundary>
      {!hinted && (
        <p className="pointer-events-none absolute -bottom-1 left-2 whitespace-nowrap rounded-full border border-white/15 bg-[#050a18]/80 px-2.5 py-1 font-mono text-[10px] text-white/80 backdrop-blur-md">
          ลากหมุน · แตะทักทาย
        </p>
      )}
    </div>
  );
}
