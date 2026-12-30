"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import PlaceSearch from "@/components/admin/PlaceSearch";
import type { PlaceTally } from "@/lib/audience";
import { THAI_PROVINCES } from "@/lib/thai-provinces";

/**
 * Readers on a 3D globe. The map (public/geo/globe.json) gives every country and
 * every Thai province its own colour. It is painted on a canvas and wrapped round
 * a sphere; the area around Thailand gets a second, sharper canvas so provinces stay crisp up close.
 * Drag turns it, the buttons, a pinch or Ctrl + wheel zoom; a plain wheel scrolls the page.
 * Picking a place, by search or from the lists, flies there, outlines it and sharpens its map.
 */

type Rings = number[][]; // [outer, ...holes], each a flat lon, lat, lon, lat …
type Box = [number, number, number, number]; // west, south, east, north
type Kind = "country" | "province";
interface Area {
  kind: Kind;
  code: string;
  name: string;
  also: string; // other names people may type
  fill: string;
  polygons: Rings[];
  box: Box;
  main: Box; // the largest piece only: France without its islands overseas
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
const CLOSEST = 1.25;

const nf = (n: number) => n.toLocaleString("en-US");

// ─── Geography ───────────────────────────────────────────────────────────────
const regionName = new Intl.DisplayNames(["th"], { type: "region" });
const englishName = new Intl.DisplayNames(["en"], { type: "region" });
/** Everyday names the official ones don't contain. */
const NICKNAMES: Record<string, string> = {
  AE: "ยูเออี uae",
  GB: "อังกฤษ uk england",
  NL: "ฮอลแลนด์ holland",
  US: "usa",
};

/**
 * A shape that crosses the 180° line jumps from one edge of the flat map to the
 * other. It is made whole beyond the edge and repeated on the far side, so Russia
 * and Fiji have no line across the map. Antarctica goes all the way round and is closed along the pole.
 */
function acrossDateLine(rings: Rings): Rings[] {
  let past = 0; // which way it runs over the edge
  const whole = rings.map((r) => {
    const out: number[] = [];
    let shift = 0;
    for (let i = 0; i < r.length; i += 2) {
      out.push(r[i] + shift, r[i + 1]);
      const next = r[(i + 2) % r.length] - r[i];
      if (Math.abs(next) > 180) shift -= 360 * Math.sign(next);
      if (shift) past = Math.sign(shift);
    }
    if (!shift) return out;
    const pole = Math.sign(r[1]) * 90;
    return [...out, out[0] + shift, out[1], out[0] + shift, pole, out[0], pole];
  });
  return past ? [whole, whole.map((r) => r.map((v, i) => (i % 2 ? v : v - 360 * past)))] : [whole];
}

function area(kind: Kind, code: string, name: string, also: string, fill: string, raw: Rings[], scale: number): Area {
  const polygons = raw.flatMap((p) => acrossDateLine(p.map((r) => r.map((v) => v / scale))));
  const box: Box = [180, 90, -180, -90];
  let main = box;
  let center: [number, number] = [0, 0];
  let biggest = -1;
  for (const [ring] of polygons) {
    let twice = 0;
    let x = 0;
    let y = 0;
    const own: Box = [180, 90, -180, -90];
    for (let i = 0; i < ring.length; i += 2) {
      const [ax, ay] = [ring[i], ring[i + 1]];
      const [bx, by] = [ring[(i + 2) % ring.length], ring[(i + 3) % ring.length]];
      const cross = ax * by - bx * ay;
      twice += cross;
      x += (ax + bx) * cross;
      y += (ay + by) * cross;
      for (const b of [own, box]) {
        b[0] = Math.min(b[0], ax);
        b[1] = Math.min(b[1], ay);
        b[2] = Math.max(b[2], ax);
        b[3] = Math.max(b[3], ay);
      }
    }
    if (Math.abs(twice) > biggest) {
      biggest = Math.abs(twice);
      main = own;
      center = twice ? [x / (3 * twice), y / (3 * twice)] : [ring[0], ring[1]];
    }
  }
  return { kind, code, name, also, fill, polygons, box, main, center };
}

/** How many degrees of the globe the place covers, across its longer side. */
const spanOf = ({ main: [west, south, east, north], center }: Area) =>
  Math.max(north - south, (east - west) * Math.cos(THREE.MathUtils.degToRad(center[1])));

/** The camera distance at which the place fills a good part of the view. */
const distanceFor = (a: Area) =>
  THREE.MathUtils.clamp(1 + 4.4 * Math.sin(THREE.MathUtils.degToRad(Math.min(spanOf(a), 90) / 2)), CLOSEST, 2.6);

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
  mark: (a: Area | null) => void;
  fly: (to: [number, number], distance: number) => void;
  zoom: (factor: number) => void;
  dispose: () => void;
}

function createScene(
  host: HTMLElement,
  map: { countries: Area[]; provinces: Area[]; lake: Rings[] },
  views: { countries: Map<string, number>; provinces: Map<string, number> },
  onHover: (h: { x: number; y: number; area: Area } | null) => void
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
  const patch = (box: typeof CLOSE_UP, map: THREE.Texture, radius: number) =>
    new THREE.Mesh(
      new THREE.SphereGeometry(
        radius, 32, 48,
        rad(box.west + 180), rad(box.east - box.west),
        rad(90 - box.north), rad(box.north - box.south)
      ),
      new THREE.MeshBasicMaterial({ map })
    );
  scene.add(globe, patch(CLOSE_UP, thai, 1.0012));

  // The picked place: a white outline, and a sharper piece of map when it is small.
  const marked = new THREE.Group();
  scene.add(marked);
  const clearMark = () => {
    for (const o of [...marked.children] as (THREE.Mesh | THREE.LineLoop)[]) {
      const material = o.material as THREE.MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
      o.geometry.dispose();
      marked.remove(o);
    }
  };
  const mark: Scene["mark"] = (a) => {
    clearMark();
    if (!a) return;
    const span = spanOf(a);
    const [west, south, east, north] = a.main;
    const room = Math.max(6, span);
    if (a.kind === "country" && a.code !== "TH" && span < 40) {
      const wider = room / Math.max(0.2, Math.cos(rad(a.center[1])));
      const box = {
        west: Math.max(-180, west - wider),
        east: Math.min(180, east + wider),
        south: Math.max(-90, south - room),
        north: Math.min(90, north + room),
      };
      const sharp = paint([2048, 2048], box, map.countries, { color: "rgba(8,18,32,0.85)", width: 2 }, OCEAN);
      sharp.anisotropy = world.anisotropy;
      marked.add(patch(box, sharp, 1.0008));
    }
    const white = () => new THREE.LineBasicMaterial({ color: 0xffffff });
    for (const [ring] of a.polygons) {
      const points: THREE.Vector3[] = [];
      for (let i = 0; i < ring.length; i += 2) points.push(toPoint([ring[i], ring[i + 1]], 1.002));
      marked.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), white()));
    }
    // A tiny island is easy to miss, so a ring goes round it.
    if (span < 1.5) {
      const at = toPoint(a.center);
      const side = new THREE.Vector3(0, 1, 0).cross(at).normalize();
      const up = at.clone().cross(side);
      const points = Array.from({ length: 48 }, (_, i) => {
        const t = (i / 48) * 2 * Math.PI;
        return at.clone().addScaledVector(side, 0.022 * Math.cos(t)).addScaledVector(up, 0.022 * Math.sin(t)).setLength(1.002);
      });
      marked.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), white()));
    }
  };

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
  controls.minDistance = CLOSEST;
  controls.maxDistance = 4;
  controls.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = 0.6;
  renderer.domElement.style.touchAction = "pan-y"; // a vertical swipe still scrolls the page

  type Stop = { lon: number; lat: number; far: number };
  let flight: { from: Stop; to: Stop; start: number } | null = null;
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
    onHover(found ? { x, y, area: found } : null);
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
      const { from, to } = flight;
      const at = (key: keyof Stop) => THREE.MathUtils.lerp(from[key], to[key], k);
      camera.position.copy(toPoint([at("lon"), at("lat")], at("far")));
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

  // Flying by longitude and latitude goes the short way round and never over a pole,
  // even to the far side of the globe.
  const fly: Scene["fly"] = ([lon, lat], distance) => {
    stopTurning();
    const [fromLon, fromLat] = toLonLat(camera.position);
    const turn = ((((lon - fromLon) % 360) + 540) % 360) - 180;
    flight = {
      from: { lon: fromLon, lat: fromLat, far: camera.position.length() },
      to: { lon: fromLon + turn, lat: THREE.MathUtils.clamp(lat, -85, 85), far: distance },
      start: performance.now(),
    };
  };
  return {
    fly,
    mark,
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
      clearMark();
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
  const [hover, setHover] = useState<{ x: number; y: number; area: Area } | null>(null);
  const [chosen, setChosen] = useState<Area | null>(null);

  const views = useMemo(
    () => ({
      countries: new Map(countries.map((c) => [c.code, c.views])),
      provinces: new Map(provinces.map((p) => [p.code, p.views])),
    }),
    [countries, provinces]
  );
  const viewsOf = (a: Area) => (a.code && views[a.kind === "province" ? "provinces" : "countries"].get(a.code)) || 0;
  const viewsText = (a: Area) => {
    const n = viewsOf(a);
    if (n) return `${nf(n)} ครั้ง`;
    // Older views in Thailand carry no province, so an empty province is not proof of no readers.
    const unknown = a.kind === "province" ? (views.provinces.get("") ?? 0) : 0;
    return unknown ? `ไม่พบยอดอ่าน (ไม่ทราบจังหวัดอีก ${nf(unknown)} ครั้ง)` : "ไม่มียอดอ่านในช่วงนี้";
  };
  const choose = (a: Area) => {
    setChosen(a);
    scene.current?.mark(a);
    scene.current?.fly(a.center, distanceFor(a));
  };
  const show = (to: [number, number], distance: number) => {
    setChosen(null);
    scene.current?.mark(null);
    scene.current?.fly(to, distance);
  };

  useEffect(() => {
    let gone = false;
    fetch("/geo/globe.json")
      .then((r) => (r.ok ? (r.json() as Promise<GlobeFile>) : Promise.reject(new Error(String(r.status)))))
      .then((file) => {
        if (gone || !host.current) return;
        const map = {
          countries: file.countries.map((c) => {
            const name = c.c ? (regionName.of(c.c) ?? c.n) : c.n;
            const also = [c.n, c.c, c.c && englishName.of(c.c), NICKNAMES[c.c]].filter(Boolean).join(" ");
            return area("country", c.c, name, also, c.f, c.p, 100);
          }),
          provinces: file.provinces.map((p) => area("province", p.c, THAI_PROVINCES[p.c], "", p.f, p.p, 1000)),
          lake: file.lake.map((p) => p.map((r) => r.map((v) => v / 1000))),
        };
        scene.current = createScene(host.current, map, views, setHover);
        setChosen(null);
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
  }, [views]);

  const all = useMemo(() => (areas ? [...areas.countries, ...areas.provinces] : []), [areas]);
  const places = all.map((a) => ({
    name: a.name,
    also: a.also,
    fill: a.fill,
    note: a.kind === "province" ? "จังหวัด" : "",
    views: viewsOf(a),
  }));

  if (failed)
    return <p className="py-10 text-sm text-muted">เปิดลูกโลกบนเครื่องนี้ไม่ได้ ดูตัวเลขได้ที่แท็บอันดับประเทศ</p>;

  const button =
    "rounded-lg border border-line/10 px-3 py-1.5 text-xs text-muted transition-colors hover:border-cyan/40 hover:text-cyan";
  const list = (title: string, places: PlaceTally[], from: Area[]) => (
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
                onClick={() => a && choose(a)}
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
                  <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: hover.area.fill }} aria-hidden />
                  {hover.area.name}
                </span>
                <span className="text-xs text-muted">{viewsText(hover.area)}</span>
              </div>
            )}
          </div>
          <p className="mt-2 flex min-h-6 flex-wrap items-center justify-center gap-x-2 text-sm" aria-live="polite">
            {chosen && (
              <>
                <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: chosen.fill }} aria-hidden />
                <strong>{chosen.name}</strong>
                <span className="text-muted">{viewsText(chosen)}</span>
              </>
            )}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <PlaceSearch
              places={places}
              value={chosen?.name ?? ""}
              onPick={(i) => choose(all[i])}
            />
            <button type="button" className={button} onClick={() => show(HOME, FAR)}>ทั้งโลก</button>
            <button type="button" className={button} onClick={() => show([101.3, 13.2], NEAR)}>ดูจังหวัดของไทย</button>
            <button type="button" className={button} aria-label="ขยาย" onClick={() => scene.current?.zoom(0.65)}>+</button>
            <button type="button" className={button} aria-label="ย่อ" onClick={() => scene.current?.zoom(1.5)}>−</button>
          </div>
        </div>
        <div className="space-y-6">
          {list("ประเทศที่มีคนอ่าน", countries, areas?.countries ?? [])}
          {provinces.some((p) => p.code) && list("จังหวัดที่มีคนอ่าน", provinces, areas?.provinces ?? [])}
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
