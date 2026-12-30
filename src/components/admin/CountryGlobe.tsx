"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { PlaceTally } from "@/lib/audience";
import { THAI_PROVINCES } from "@/lib/thai-provinces";

/**
 * Readers on a 3D globe. The map (public/geo/globe.json) gives every country and
 * every Thai province its own colour. It is painted on a canvas and wrapped round
 * a sphere; the area around Thailand gets a second, sharper canvas so provinces stay crisp up close.
 * Drag turns it, the buttons, a pinch or Ctrl + wheel zoom; a plain wheel scrolls the page.
 */

type Rings = number[][]; // [outer, ...holes], each a flat lon, lat, lon, lat …
interface Area {
  code: string;
  name: string;
  fill: string;
  polygons: Rings[];
  box: [number, number, number, number]; // west, south, east, north
  center: [number, number];
}
interface GlobeFile {
  countries: { c: string; n: string; f: string; p: Rings[] }[];
  provinces: { c: string; f: string; p: Rings[] }[];
  lake: Rings[];
}

const OCEAN = "#10253f";
const CLOSE_UP = { west: 88, east: 114, south: -2, north: 28 };
const HOME: [number, number] = [101, 14];
const FAR = 3.1;
const NEAR = 1.42;

const nf = (n: number) => n.toLocaleString("en-US");

// ─── Geography ───────────────────────────────────────────────────────────────
const regionName = new Intl.DisplayNames(["th"], { type: "region" });

function area(code: string, name: string, fill: string, raw: Rings[], scale: number): Area {
  const polygons = raw.map((p) => p.map((r) => r.map((v) => v / scale)));
  const box: Area["box"] = [180, 90, -180, -90];
  let center: [number, number] = [0, 0];
  let biggest = -1;
  for (const [ring] of polygons) {
    let twice = 0;
    let x = 0;
    let y = 0;
    for (let i = 0; i < ring.length; i += 2) {
      const [ax, ay] = [ring[i], ring[i + 1]];
      const [bx, by] = [ring[(i + 2) % ring.length], ring[(i + 3) % ring.length]];
      const cross = ax * by - bx * ay;
      twice += cross;
      x += (ax + bx) * cross;
      y += (ay + by) * cross;
      box[0] = Math.min(box[0], ax);
      box[1] = Math.min(box[1], ay);
      box[2] = Math.max(box[2], ax);
      box[3] = Math.max(box[3], ay);
    }
    if (Math.abs(twice) > biggest) {
      biggest = Math.abs(twice);
      center = twice ? [x / (3 * twice), y / (3 * twice)] : [ring[0], ring[1]];
    }
  }
  return { code, name, fill, polygons, box, center };
}

function contains(a: Area, lon: number, lat: number): boolean {
  if (lon < a.box[0] || lon > a.box[2] || lat < a.box[1] || lat > a.box[3]) return false;
  return a.polygons.some((rings) => {
    let inside = false;
    for (const r of rings)
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
        if (r[i + 1] > lat !== r[j + 1] > lat && lon < ((r[j] - r[i]) * (lat - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i])
          inside = !inside;
    return inside;
  });
}

/** Longitude and latitude to a point, matching the texture layout of SphereGeometry. */
function toPoint([lon, lat]: [number, number], r = 1) {
  const phi = THREE.MathUtils.degToRad(lon + 180);
  const theta = THREE.MathUtils.degToRad(90 - lat);
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)).multiplyScalar(r);
}
function toLonLat(p: THREE.Vector3): [number, number] {
  const u = p.clone().normalize();
  const lon = THREE.MathUtils.radToDeg(Math.atan2(u.z, -u.x)) - 180;
  return [lon < -180 ? lon + 360 : lon, 90 - THREE.MathUtils.radToDeg(Math.acos(u.y))];
}

// ─── Painting ────────────────────────────────────────────────────────────────
function paint(
  size: [number, number],
  box: typeof CLOSE_UP,
  layers: { polygons: Rings[]; fill: string }[],
  border: { color: string; width: number },
  background?: string
) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = size;
  const g = canvas.getContext("2d")!;
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, ...size);
  }
  const sx = size[0] / (box.east - box.west);
  const sy = size[1] / (box.north - box.south);
  g.strokeStyle = border.color;
  g.lineWidth = border.width;
  g.lineJoin = "round";
  for (const { polygons, fill } of layers) {
    g.fillStyle = fill;
    g.beginPath();
    for (const r of polygons.flat()) {
      for (let i = 0; i < r.length; i += 2) {
        const x = (r[i] - box.west) * sx;
        const y = (box.north - r[i + 1]) * sy;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.closePath();
    }
    g.fill("evenodd");
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// ─── Scene ───────────────────────────────────────────────────────────────────
interface Scene {
  fly: (to: [number, number], distance: number) => void;
  zoom: (factor: number) => void;
  dispose: () => void;
}

function createScene(
  host: HTMLElement,
  map: { countries: Area[]; provinces: Area[]; lake: Rings[] },
  views: { countries: Map<string, number>; provinces: Map<string, number> },
  onHover: (h: { x: number; y: number; area: Area; kind: "country" | "province" } | null) => void
): Scene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 20);
  camera.position.copy(toPoint(HOME, FAR));

  const wide = Math.min(renderer.capabilities.maxTextureSize, 4096);
  const world = paint(
    [wide, wide / 2],
    { west: -180, east: 180, south: -90, north: 90 },
    map.countries,
    { color: "rgba(8,18,32,0.75)", width: 1 },
    OCEAN
  );
  const thai = paint(
    [2600, 3000],
    CLOSE_UP,
    [...map.countries, ...map.provinces, { polygons: map.lake, fill: OCEAN }],
    { color: "rgba(8,18,32,0.85)", width: 2 },
    OCEAN
  );
  world.anisotropy = thai.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const rad = THREE.MathUtils.degToRad;
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.MeshBasicMaterial({ map: world }));
  const patch = new THREE.Mesh(
    new THREE.SphereGeometry(
      1.0012, 32, 48,
      rad(CLOSE_UP.west + 180), rad(CLOSE_UP.east - CLOSE_UP.west),
      rad(90 - CLOSE_UP.north), rad(CLOSE_UP.north - CLOSE_UP.south)
    ),
    new THREE.MeshBasicMaterial({ map: thai })
  );
  scene.add(globe, patch);

  // A bar stands on every place with readers; its height is the number of views.
  const bars = (areas: Area[], counts: Map<string, number>, radius: number, tall: number) => {
    const group = new THREE.Group();
    const most = Math.max(1, ...counts.values());
    for (const a of areas) {
      const n = a.code ? counts.get(a.code) : 0;
      if (!n) continue;
      const height = tall * (0.12 + 0.88 * (n / most));
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, height, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      const at = toPoint(a.center);
      bar.position.copy(at).multiplyScalar(1 + height / 2);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), at);
      group.add(bar);
    }
    scene.add(group);
    return group;
  };
  const countryBars = bars(map.countries, views.countries, 0.012, 0.32);
  const provinceBars = bars(map.provinces, views.provinces, 0.004, 0.09);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 1.25;
  controls.maxDistance = 4;
  controls.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = 0.6;
  renderer.domElement.style.touchAction = "pan-y"; // a vertical swipe still scrolls the page

  let flight: { from: THREE.Vector3; to: THREE.Vector3; start: number } | null = null;
  const stopTurning = () => {
    controls.autoRotate = false;
    flight = null;
  };
  controls.addEventListener("start", stopTurning);

  const pointer = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  let moved: PointerEvent | null = null;
  let held = false;
  const onMove = (e: PointerEvent) => (moved = e);
  const onLeave = () => {
    moved = null;
    onHover(null);
  };
  const onDown = () => (held = true);
  const onUp = () => (held = false);
  const el = renderer.domElement;
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerleave", onLeave);
  el.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey) e.stopPropagation();
  };
  host.addEventListener("wheel", onWheel, { capture: true });

  const pick = (e: PointerEvent) => {
    const box = el.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left, e.clientY - box.top];
    ray.setFromCamera(pointer.set((x / box.width) * 2 - 1, 1 - (y / box.height) * 2), camera);
    const hit = ray.intersectObject(globe)[0];
    if (!hit) return onHover(null);
    const [lon, lat] = toLonLat(hit.point);
    const province = map.provinces.find((a) => contains(a, lon, lat));
    const found = province ?? map.countries.find((a) => contains(a, lon, lat));
    onHover(found ? { x, y, area: found, kind: province ? "province" : "country" } : null);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Keep the whole globe in view on a narrow screen.
    camera.fov = w < h ? 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(rad(20)) * (h / w))) : 40;
    camera.updateProjectionMatrix();
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  resize();

  const draw = (now: number) => {
    if (flight) {
      const t = Math.min(1, (now - flight.start) / 900);
      const k = t * t * (3 - 2 * t);
      const far = THREE.MathUtils.lerp(flight.from.length(), flight.to.length(), k);
      camera.position.copy(flight.from).normalize().lerp(flight.to.clone().normalize(), k).normalize().multiplyScalar(far);
      if (t === 1) flight = null;
    }
    const distance = camera.position.length();
    controls.rotateSpeed = Math.min(1, (distance - 1) * 0.5);
    controls.update();
    // Up close a country's bar would hide the map, so the provinces' small ones take over.
    countryBars.visible = distance > 1.8;
    provinceBars.visible = !countryBars.visible;
    if (moved && !held) {
      pick(moved);
      moved = null;
    }
    renderer.render(scene, camera);
  };
  const seen = new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? draw : null));
  seen.observe(host);

  const fly: Scene["fly"] = (to, distance) => {
    stopTurning();
    flight = { from: camera.position.clone(), to: toPoint(to, distance), start: performance.now() };
  };
  return {
    fly,
    zoom: (factor) => {
      const now = camera.position.length();
      fly(toLonLat(camera.position), THREE.MathUtils.clamp(1 + (now - 1) * factor, controls.minDistance, controls.maxDistance));
    },
    dispose: () => {
      renderer.setAnimationLoop(null);
      seen.disconnect();
      sizes.disconnect();
      controls.dispose();
      window.removeEventListener("pointerup", onUp);
      host.removeEventListener("wheel", onWheel, { capture: true });
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      world.dispose();
      thai.dispose();
      renderer.dispose();
      el.remove();
    },
  };
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function CountryGlobe({ countries, provinces }: { countries: PlaceTally[]; provinces: PlaceTally[] }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [areas, setAreas] = useState<{ countries: Area[]; provinces: Area[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<{ x: number; y: number; name: string; fill: string; text: string } | null>(null);

  useEffect(() => {
    let gone = false;
    const views = {
      countries: new Map(countries.map((c) => [c.code, c.views])),
      provinces: new Map(provinces.map((p) => [p.code, p.views])),
    };
    fetch("/geo/globe.json")
      .then((r) => (r.ok ? (r.json() as Promise<GlobeFile>) : Promise.reject(new Error(String(r.status)))))
      .then((file) => {
        if (gone || !host.current) return;
        const map = {
          countries: file.countries.map((c) => area(c.c, c.c ? regionName.of(c.c) ?? c.n : c.n, c.f, c.p, 100)),
          provinces: file.provinces.map((p) => area(p.c, THAI_PROVINCES[p.c], p.f, p.p, 1000)),
          lake: file.lake.map((p) => p.map((r) => r.map((v) => v / 1000))),
        };
        scene.current = createScene(host.current, map, views, (h) => {
          if (!h) return setHover(null);
          const n = (h.area.code && views[h.kind === "province" ? "provinces" : "countries"].get(h.area.code)) || 0;
          // Older views in Thailand carry no province, so an empty province is not proof of no readers.
          const unknown = h.kind === "province" ? (views.provinces.get("") ?? 0) : 0;
          const text = n
            ? `${nf(n)} ครั้ง`
            : unknown
              ? `ไม่พบยอดอ่าน (ไม่ทราบจังหวัดอีก ${nf(unknown)} ครั้ง)`
              : "ไม่มียอดอ่านในช่วงนี้";
          setHover({ x: h.x, y: h.y, name: h.area.name, fill: h.area.fill, text });
        });
        setAreas(map);
      })
      .catch((e) => {
        console.error("[globe]", e);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [countries, provinces]);

  if (failed)
    return <p className="py-10 text-sm text-muted">เปิดลูกโลกบนเครื่องนี้ไม่ได้ ดูตัวเลขได้ที่แท็บอันดับประเทศ</p>;

  const button =
    "rounded-lg border border-line/10 px-3 py-1.5 text-xs text-muted transition-colors hover:border-cyan/40 hover:text-cyan";
  const list = (title: string, places: PlaceTally[], from: Area[], distance: number) => (
    <div>
      <h4 className="text-xs text-muted">{title}</h4>
      <ul className="mt-2 max-h-64 overflow-y-auto">
        {places.map((p) => {
          const a = p.code ? from.find((x) => x.code === p.code) : undefined;
          return (
            <li key={p.code}>
              <button
                type="button"
                disabled={!a}
                onClick={() => a && scene.current?.fly(a.center, distance)}
                className="flex w-full items-center gap-2.5 rounded px-1.5 py-1.5 text-left text-sm transition-colors enabled:hover:bg-cyan/10"
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-sm border border-line/20"
                  style={{ backgroundColor: a?.fill ?? "transparent" }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">{p.label}</span>
                <span className="tabular-nums">{nf(p.views)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div>
          <div className="relative">
            <div
              ref={host}
              role="img"
              aria-label="ลูกโลก 3 มิติแสดงยอดอ่านแต่ละประเทศ ตัวเลขอยู่ในรายการข้างลูกโลก"
              className="h-[22rem] cursor-grab active:cursor-grabbing sm:h-[32rem]"
            />
            {!areas && (
              <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">กำลังโหลดลูกโลก</p>
            )}
            {hover && (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line/10 bg-space-light px-3 py-2 text-sm shadow-xl"
                style={{ left: hover.x, top: hover.y - 14 }}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: hover.fill }} aria-hidden />
                  {hover.name}
                </span>
                <span className="text-xs text-muted">{hover.text}</span>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" className={button} onClick={() => scene.current?.fly(HOME, FAR)}>ทั้งโลก</button>
            <button type="button" className={button} onClick={() => scene.current?.fly([101.3, 13.2], NEAR)}>ดูจังหวัดของไทย</button>
            <button type="button" className={button} aria-label="ขยาย" onClick={() => scene.current?.zoom(0.65)}>+</button>
            <button type="button" className={button} aria-label="ย่อ" onClick={() => scene.current?.zoom(1.5)}>−</button>
          </div>
        </div>
        <div className="space-y-6">
          {list("ประเทศที่มีคนอ่าน", countries, areas?.countries ?? [], 2.2)}
          {provinces.some((p) => p.code) && list("จังหวัดที่มีคนอ่าน", provinces, areas?.provinces ?? [], 1.3)}
        </div>
      </div>
      <p className="mt-4 text-[11px] text-muted">
        แผนที่ Natural Earth และ{" "}
        <a href="https://mapsvg.com/maps/thailand" target="_blank" rel="noopener noreferrer" className="underline">MapSVG</a>{" "}
        (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline">CC BY 4.0</a>) ปรับพิกัดและสีใหม่
      </p>
    </div>
  );
}
