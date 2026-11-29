import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { AntScalePreset, FeederParams } from '../types/feeder';

export interface Vec2 {
  x: number;
  z: number;
}

export interface DishMetrics {
  maxOuterW: number;
  maxOuterL: number;
  innerW: number;
  innerL: number;
  totalH: number;
  overallH: number;
  approxNectarVolumeMl: number;
  triangleCount: number;
}

export interface BuiltDishResult {
  printableGroup: THREE.Group;
  mergedPrintableGeometry: THREE.BufferGeometry;
  nectarGeometry: THREE.BufferGeometry | null;
  metrics: DishMetrics;
}

const SEGS_PER_CORNER = 20; // 80 segments total for full circle ($fn = 80)

/**
 * Generates a closed 2D rounded-rectangle (or circle when r == w/2 == l/2) loop
 * with exactly 4 * segsPerCorner distinct points ordered monotonically around the origin:
 * (+x, 0) -> (0, +z) -> (-x, 0) -> (0, -z).
 */
export function generateRoundedRectLoop(
  w: number,
  l: number,
  r: number,
  segsPerCorner: number = SEGS_PER_CORNER
): Vec2[] {
  const safeW = Math.max(1.0, w);
  const safeL = Math.max(1.0, l);
  const safeR = Math.max(0.05, Math.min(r, safeW / 2 - 0.001, safeL / 2 - 0.001));
  const hx = Math.max(0, safeW / 2 - safeR);
  const hz = Math.max(0, safeL / 2 - safeR);

  const centers: { cx: number; cz: number; startAngle: number }[] = [
    { cx: hx, cz: hz, startAngle: 0 },
    { cx: -hx, cz: hz, startAngle: Math.PI / 2 },
    { cx: -hx, cz: -hz, startAngle: Math.PI },
    { cx: hx, cz: -hz, startAngle: (Math.PI * 3) / 2 },
  ];

  const pts: Vec2[] = [];
  for (let q = 0; q < 4; q++) {
    const { cx, cz, startAngle } = centers[q];
    for (let k = 0; k < segsPerCorner; k++) {
      const a = startAngle + (k / segsPerCorner) * (Math.PI / 2);
      pts.push({
        x: cx + safeR * Math.cos(a),
        z: cz + safeR * Math.sin(a),
      });
    }
  }
  return pts;
}

/**
 * Generates a regular N-gon loop ordered CCW in (x, z), rotated by PI/N so +X is always a flat wall.
 */
export function generatePolygonLoop(circumR: number, sides: number): Vec2[] {
  const n = Math.max(3, Math.round(sides));
  const safeR = Math.max(0.5, circumR);
  const angleOffset = Math.PI / n;
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + angleOffset;
    pts.push({
      x: safeR * Math.cos(a),
      z: safeR * Math.sin(a),
    });
  }
  return pts;
}

/**
 * Builds a single closed, watertight solid dish base (with bottom, sloped outer wall,
 * top rim, inner cavity wall, and inner floor) from 4 matching-length 2D loops.
 * Every triangle normal is guaranteed to point outward.
 */
function buildDishBaseGeometry(
  params: FeederParams,
  baseY: number
): THREE.BufferGeometry {
  const {
    shapeType,
    polygonSides,
    outerW,
    outerL,
    cornerRadius,
    slopeWidth,
    bottomT,
    dishDepth,
    wallT,
  } = params;

  const actualOuterL = shapeType === 'square' ? outerL : outerW;
  const maxW = outerW + slopeWidth * 2;
  const maxL = actualOuterL + slopeWidth * 2;

  const minWall = Math.min(wallT, outerW * 0.35, actualOuterL * 0.35);
  const innerW = Math.max(2.0, outerW - minWall * 2);
  const innerL = Math.max(2.0, actualOuterL - minWall * 2);

  const totalH = bottomT + dishDepth;

  let outerBottom: Vec2[];
  let outerTop: Vec2[];
  let innerTop: Vec2[];

  if (shapeType === 'polygon') {
    const sides = Math.max(3, Math.round(polygonSides));
    const cosHalf = Math.cos(Math.PI / sides);
    const rTop = outerW / 2;
    const rBot = rTop + slopeWidth / cosHalf;
    const rIn = Math.max(1.0, rTop - minWall / cosHalf);
    outerBottom = generatePolygonLoop(rBot, sides);
    outerTop = generatePolygonLoop(rTop, sides);
    innerTop = generatePolygonLoop(rIn, sides);
  } else {
    const rTop = shapeType === 'round' ? outerW / 2 : cornerRadius;
    const rBot = shapeType === 'round' ? maxW / 2 : cornerRadius + slopeWidth;
    const rIn =
      shapeType === 'round'
        ? innerW / 2
        : Math.max(0.2, cornerRadius - minWall);

    outerBottom = generateRoundedRectLoop(maxW, maxL, rBot, SEGS_PER_CORNER);
    outerTop = generateRoundedRectLoop(outerW, actualOuterL, rTop, SEGS_PER_CORNER);
    innerTop = generateRoundedRectLoop(innerW, innerL, rIn, SEGS_PER_CORNER);
  }

  const innerFloor = innerTop;
  const N = outerBottom.length;
  const positions: number[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };

  // Helper to connect lower loop (y0) to upper/inner loop (y1)
  // Outward normal follows (loop1[i] - loop0[i]) x (loop0[i+1] - loop0[i])
  const connectLoops = (loop0: Vec2[], y0: number, loop1: Vec2[], y1: number) => {
    for (let i = 0; i < N; i++) {
      const next = (i + 1) % N;
      const a0 = loop0[i];
      const a1 = loop0[next];
      const b0 = loop1[i];
      const b1 = loop1[next];

      pushTri(a0.x, y0, a0.z, b0.x, y1, b0.z, a1.x, y0, a1.z);
      pushTri(a1.x, y0, a1.z, b0.x, y1, b0.z, b1.x, y1, b1.z);
    }
  };

  // 1. Outer sloped wall (y: baseY -> baseY + totalH)
  connectLoops(outerBottom, baseY, outerTop, baseY + totalH);
  // 2. Top rim (outerTop -> innerTop at baseY + totalH)
  connectLoops(outerTop, baseY + totalH, innerTop, baseY + totalH);
  // 3. Inner cavity wall (innerTop at top -> innerFloor at bottomT)
  connectLoops(innerTop, baseY + totalH, innerFloor, baseY + bottomT);

  // 4. Bottom cap at y = baseY (normal points -Y)
  for (let i = 0; i < N; i++) {
    const next = (i + 1) % N;
    const p0 = outerBottom[i];
    const p1 = outerBottom[next];
    pushTri(0, baseY, 0, p0.x, baseY, p0.z, p1.x, baseY, p1.z);
  }

  // 5. Inner floor cap at y = baseY + bottomT (normal points +Y)
  const floorY = baseY + bottomT;
  for (let i = 0; i < N; i++) {
    const next = (i + 1) % N;
    const p0 = innerFloor[i];
    const p1 = innerFloor[next];
    pushTri(0, floorY, 0, p1.x, floorY, p1.z, p0.x, floorY, p0.z);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Signed area of 2D polygon in (x, z) plane.
 */
function polygonAreaXZ(pts: Vec2[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].z - pts[j].x * pts[i].z;
  }
  return area / 2;
}

function ensureCCW2D(pts: Vec2[]): Vec2[] {
  // For THREE.Shape we pass (x, -z). Let's check area in (x, y_shape) = (x, -z).
  let areaShape = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    areaShape += pts[i].x * -pts[j].z - pts[j].x * -pts[i].z;
  }
  return areaShape < 0 ? [...pts].reverse() : pts;
}

/**
 * Extrudes a 2D XZ polygon (with optional XZ hole polygons) upward along +Y
 * starting at yBase with height extrudeH.
 */
function extrudeXZPolygon(
  outerPts: Vec2[],
  yBase: number,
  extrudeH: number,
  holePolys: Vec2[][] = []
): THREE.BufferGeometry | null {
  if (outerPts.length < 3 || extrudeH <= 0.01) return null;

  const ccwOuter = ensureCCW2D(outerPts);
  const shape = new THREE.Shape();
  shape.moveTo(ccwOuter[0].x, -ccwOuter[0].z);
  for (let i = 1; i < ccwOuter.length; i++) {
    shape.lineTo(ccwOuter[i].x, -ccwOuter[i].z);
  }
  shape.closePath();

  for (const hole of holePolys) {
    if (hole.length < 3) continue;
    // Holes in THREE.Shape must be CW in (x, -z)
    const ccwHole = ensureCCW2D(hole);
    const cwHole = [...ccwHole].reverse();
    const path = new THREE.Path();
    path.moveTo(cwHole[0].x, -cwHole[0].z);
    for (let i = 1; i < cwHole.length; i++) {
      path.lineTo(cwHole[i].x, -cwHole[i].z);
    }
    path.closePath();
    shape.holes.push(path);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeH,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yBase, 0);
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) geo.dispose();
  nonIndexed.deleteAttribute('uv');
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Clips a subject polygon against a half-plane defined by a*x + b*z + c >= 0.
 */
function clipHalfPlane(
  poly: Vec2[],
  a: number,
  b: number,
  c: number
): Vec2[] {
  if (poly.length === 0) return [];
  const evalFn = (p: Vec2) => a * p.x + b * p.z + c;
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const dCurr = evalFn(curr);
    const dPrev = evalFn(prev);
    const currIn = dCurr >= -1e-6;
    const prevIn = dPrev >= -1e-6;

    if (currIn !== prevIn) {
      const denom = dPrev - dCurr;
      const t = Math.abs(denom) > 1e-9 ? dPrev / denom : 0.5;
      out.push({
        x: prev.x + t * (curr.x - prev.x),
        z: prev.z + t * (curr.z - prev.z),
      });
    }
    if (currIn) {
      out.push(curr);
    }
  }
  return dedupeClosePoints(out, 1e-4);
}

function dedupeClosePoints(pts: Vec2[], eps: number): Vec2[] {
  if (pts.length === 0) return pts;
  const out: Vec2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z) > eps) {
      out.push(pts[i]);
    }
  }
  if (
    out.length > 2 &&
    Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z) <= eps
  ) {
    out.pop();
  }
  return out;
}

/**
 * Clips a polygon against a convex CCW clip polygon (Sutherland-Hodgman).
 */
function clipPolygonToConvex(subject: Vec2[], convexClip: Vec2[]): Vec2[] {
  let output = subject;
  const n = convexClip.length;
  for (let i = 0; i < n; i++) {
    if (output.length === 0) return [];
    const e1 = convexClip[i];
    const e2 = convexClip[(i + 1) % n];
    // For CCW in (x, z) where +x=(1,0), +z=(0,1):
    // edge = (dx, dz). Interior is to the LEFT of edge in standard xy,
    // which for (x, z) CCW means cross(edge, p - e1) >= 0:
    // dx * (pz - e1.z) - dz * (px - e1.x) >= 0
    // => (-dz)*px + (dx)*pz + (dz*e1.x - dx*e1.z) >= 0
    const dx = e2.x - e1.x;
    const dz = e2.z - e1.z;
    output = clipHalfPlane(output, -dz, dx, dz * e1.x - dx * e1.z);
  }
  return output;
}

/**
 * Generates points along a Q1 rounded-rect curve (x >= 0, z >= 0) from angle 0 to PI/2.
 */
function getQ1Curve(w: number, l: number, r: number, segs = 24): Vec2[] {
  const safeR = Math.max(0.05, Math.min(r, w / 2 - 0.001, l / 2 - 0.001));
  const hx = Math.max(0, w / 2 - safeR);
  const hz = Math.max(0, l / 2 - safeR);
  const pts: Vec2[] = [];

  if (hz > 1e-4) {
    pts.push({ x: w / 2, z: 0 });
  }
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * (Math.PI / 2);
    pts.push({
      x: hx + safeR * Math.cos(a),
      z: hz + safeR * Math.sin(a),
    });
  }
  if (hx > 1e-4) {
    pts.push({ x: 0, z: l / 2 });
  }
  return dedupeClosePoints(pts, 1e-4);
}

/**
 * Clips an open monotonic Q1 polyline (from +X axis toward +Z axis) to x >= minX, z >= minZ.
 */
function clipOpenPolylineQ1(pts: Vec2[], minX: number, minZ: number): Vec2[] {
  if (pts.length < 2) return [];
  // First clip against z >= minZ, then x >= minX
  const clipOpen = (
    poly: Vec2[],
    evalFn: (p: Vec2) => number
  ): Vec2[] => {
    const res: Vec2[] = [];
    for (let i = 0; i < poly.length; i++) {
      const curr = poly[i];
      const dCurr = evalFn(curr);
      if (i > 0) {
        const prev = poly[i - 1];
        const dPrev = evalFn(prev);
        if ((dCurr >= 0 && dPrev < 0) || (dCurr < 0 && dPrev >= 0)) {
          const t = dPrev / (dPrev - dCurr);
          res.push({
            x: prev.x + t * (curr.x - prev.x),
            z: prev.z + t * (curr.z - prev.z),
          });
        }
      }
      if (dCurr >= -1e-6) {
        res.push(curr);
      }
    }
    return dedupeClosePoints(res, 1e-4);
  };

  const step1 = clipOpen(pts, (p) => p.z - minZ);
  if (step1.length < 2) return [];
  const step2 = clipOpen(step1, (p) => p.x - minX);
  return step2.length >= 2 ? step2 : [];
}

/**
 * Builds concentric rings + cross slit footing geometries (for both round and square).
 */
function buildConcentricCrossPattern(
  params: FeederParams,
  yBase: number,
  ribH: number,
  innerW: number,
  innerL: number,
  rInBoundary: number,
  innerPolyR: number
): THREE.BufferGeometry[] {
  const { shapeType, polygonSides, numRings, ribT, channelW } = params;
  const geos: THREE.BufferGeometry[] = [];
  const halfSlit = Math.max(0.1, channelW / 2);

  if (shapeType === 'polygon') {
    const sides = Math.max(3, Math.round(polygonSides));
    const cosHalf = Math.cos(Math.PI / sides);
    const quadrants: [number, number][] = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ];

    for (let i = 1; i <= numRings; i++) {
      const frac = i / (numRings + 1);
      const rMid = innerPolyR * frac;
      const halfRadial = (ribT / 2) / cosHalf;
      const rOut = Math.min(innerPolyR - 0.05, rMid + halfRadial);
      const rIn = Math.max(0.05, rMid - halfRadial);
      if (rOut <= rIn + 0.05) continue;

      const outerLoop = generatePolygonLoop(rOut, sides);
      const innerLoop = generatePolygonLoop(rIn, sides);

      for (let k = 0; k < sides; k++) {
        const next = (k + 1) % sides;
        const trap: Vec2[] = [
          outerLoop[k],
          outerLoop[next],
          innerLoop[next],
          innerLoop[k],
        ];
        for (const [sx, sz] of quadrants) {
          let clipped = clipHalfPlane(trap, sx, 0, -halfSlit);
          if (clipped.length < 3) continue;
          clipped = clipHalfPlane(clipped, 0, sz, -halfSlit);
          if (clipped.length >= 3 && Math.abs(polygonAreaXZ(clipped)) > 0.02) {
            const geo = extrudeXZPolygon(clipped, yBase, ribH);
            if (geo) geos.push(geo);
          }
        }
      }
    }
    return geos;
  }

  for (let i = 1; i <= numRings; i++) {
    const frac = i / (numRings + 1);
    let q1Poly: Vec2[] = [];

    if (shapeType === 'round') {
      const innerR = innerW / 2;
      const rMid = innerR * frac;
      const rOut = Math.min(innerR - 0.05, rMid + ribT / 2);
      const rIn = Math.max(0.05, rMid - ribT / 2);
      if (rOut <= rIn + 0.05) continue;

      const outerArc = clipOpenPolylineQ1(
        getQ1Curve(rOut * 2, rOut * 2, rOut, 20),
        halfSlit,
        halfSlit
      );
      if (outerArc.length < 2) continue;

      const innerArc = clipOpenPolylineQ1(
        getQ1Curve(rIn * 2, rIn * 2, rIn, 20),
        halfSlit,
        halfSlit
      );

      if (innerArc.length >= 2) {
        q1Poly = [...outerArc, ...[...innerArc].reverse()];
      } else {
        q1Poly = [...outerArc, { x: halfSlit, z: halfSlit }];
      }
    } else {
      const wMid = innerW * frac;
      const lMid = innerL * frac;
      const wOut = Math.min(innerW - 0.08, wMid + ribT);
      const lOut = Math.min(innerL - 0.08, lMid + ribT);
      const wIn = Math.max(0.1, wMid - ribT);
      const lIn = Math.max(0.1, lMid - ribT);
      if (wOut <= wIn + 0.05 || lOut <= lIn + 0.05) continue;

      const rOut = Math.max(0.15, rInBoundary * frac + ribT / 2);
      const rIn = Math.max(0.1, rInBoundary * frac - ribT / 2);

      const outerArc = clipOpenPolylineQ1(
        getQ1Curve(wOut, lOut, rOut, 14),
        halfSlit,
        halfSlit
      );
      if (outerArc.length < 2) continue;

      const innerArc = clipOpenPolylineQ1(
        getQ1Curve(wIn, lIn, rIn, 14),
        halfSlit,
        halfSlit
      );

      if (innerArc.length >= 2) {
        q1Poly = [...outerArc, ...[...innerArc].reverse()];
      } else {
        q1Poly = [...outerArc, { x: halfSlit, z: halfSlit }];
      }
    }

    q1Poly = dedupeClosePoints(q1Poly, 1e-4);
    if (q1Poly.length < 3 || Math.abs(polygonAreaXZ(q1Poly)) < 0.02) continue;

    // Mirror Q1 polygon into all 4 quadrants
    const quadrants: [number, number][] = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ];
    for (const [sx, sz] of quadrants) {
      const mirrored = q1Poly.map((p) => ({ x: p.x * sx, z: p.z * sz }));
      const geo = extrudeXZPolygon(mirrored, yBase, ribH);
      if (geo) geos.push(geo);
    }
  }
  return geos;
}

/**
 * Checks if a disk (cx, cz, radius) fits completely inside a convex CCW polygon in (x, z).
 */
function isDiskInsideConvexPolygon(
  cx: number,
  cz: number,
  diskR: number,
  poly: Vec2[]
): boolean {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const dist = (dx * (cz - a.z) - dz * (cx - a.x)) / len;
    if (dist < diskR) return false;
  }
  return true;
}

/**
 * Builds a staggered hex-packed pin/pillar grid inside the inner cavity.
 */
function buildPinsPattern(
  params: FeederParams,
  yBase: number,
  ribH: number,
  innerBoundary: Vec2[],
  spanW: number,
  spanL: number
): THREE.BufferGeometry[] {
  const { pinD, pinSpacing } = params;
  const safeD = Math.max(0.5, pinD);
  const safeSpacing = Math.max(safeD + 0.4, pinSpacing);
  const pinR = safeD / 2;
  const margin = 0.25;

  const dx = safeSpacing;
  const dz = safeSpacing * (Math.sqrt(3) / 2);
  const cols = Math.ceil(spanW / 2 / dx) + 1;
  const rows = Math.ceil(spanL / 2 / dz) + 1;

  const geos: THREE.BufferGeometry[] = [];
  const basePin = new THREE.CylinderGeometry(pinR * 0.9, pinR, ribH, 16);
  basePin.translate(0, yBase + ribH / 2, 0);
  const basePinNonIndexed = basePin.index ? basePin.toNonIndexed() : basePin;
  if (basePinNonIndexed !== basePin) basePin.dispose();
  basePinNonIndexed.deleteAttribute('uv');

  for (let row = -rows; row <= rows; row++) {
    const cz = row * dz;
    const xOffset = (Math.abs(row) % 2) * (dx / 2);
    for (let col = -cols; col <= cols; col++) {
      const cx = col * dx + xOffset;
      if (isDiskInsideConvexPolygon(cx, cz, pinR + margin, innerBoundary)) {
        const g = basePinNonIndexed.clone();
        g.translate(cx, 0, cz);
        geos.push(g);
      }
    }
  }
  basePinNonIndexed.dispose();
  return geos;
}

/**
 * Builds parallel corrugated wave ribs inside the inner cavity (with optional center distribution channel).
 */
function buildCorrugatedPattern(
  params: FeederParams,
  yBase: number,
  ribH: number,
  clipPoly: Vec2[],
  spanW: number,
  spanL: number
): THREE.BufferGeometry[] {
  const { ribT, wavePitch, waveCrossSlit, channelW } = params;
  const safeRibT = Math.max(0.4, ribT);
  const safePitch = Math.max(safeRibT + 0.5, wavePitch);
  const halfSlit = Math.max(0.2, channelW / 2);

  const maxRow = Math.ceil(spanL / 2 / safePitch) + 1;
  const halfX = spanW / 2 + 1;

  const geos: THREE.BufferGeometry[] = [];

  for (let r = -maxRow; r <= maxRow; r++) {
    const cz = r * safePitch;
    const z0 = cz - safeRibT / 2;
    const z1 = cz + safeRibT / 2;
    if (z1 < -spanL / 2 || z0 > spanL / 2) continue;

    const segments: [number, number][] = waveCrossSlit
      ? [
          [-halfX, -halfSlit],
          [halfSlit, halfX],
        ]
      : [[-halfX, halfX]];

    for (const [x0, x1] of segments) {
      const rect: Vec2[] = [
        { x: x0, z: z0 },
        { x: x1, z: z0 },
        { x: x1, z: z1 },
        { x: x0, z: z1 },
      ];
      const clipped = clipPolygonToConvex(rect, clipPoly);
      if (clipped.length >= 3 && Math.abs(polygonAreaXZ(clipped)) > 0.04) {
        const geo = extrudeXZPolygon(clipped, yBase, ribH);
        if (geo) geos.push(geo);
      }
    }
  }
  return geos;
}

/**
 * Builds elevated legs under the dish base.
 */
function buildLegsGeometry(
  params: FeederParams
): THREE.BufferGeometry[] {
  if (!params.hasLegs || params.legH <= 0.1) return [];

  const { shapeType, polygonSides, outerW, outerL, slopeWidth, wallT, legCount, legH, legD } = params;
  const actualOuterL = shapeType === 'square' ? outerL : outerW;
  const maxW = outerW + slopeWidth * 2;
  const maxL = actualOuterL + slopeWidth * 2;
  const legR = Math.max(0.5, legD / 2);

  const overlap = 0.25; // slight overlap into dish bottom for clean manifold join
  const cyl = new THREE.CylinderGeometry(legR, legR * 0.92, legH + overlap, 20);
  cyl.translate(0, (legH + overlap) / 2, 0);
  const baseLeg = cyl.index ? cyl.toNonIndexed() : cyl;
  if (baseLeg !== cyl) cyl.dispose();
  baseLeg.deleteAttribute('uv');

  const coords: Vec2[] = [];
  if (shapeType === 'round') {
    const ringR = Math.max(legR + 0.5, maxW / 2 - legR - Math.min(wallT, 1.0) * 0.5);
    for (let i = 0; i < legCount; i++) {
      const a = (i / legCount) * Math.PI * 2 + Math.PI / 4;
      coords.push({ x: ringR * Math.cos(a), z: ringR * Math.sin(a) });
    }
  } else if (shapeType === 'polygon') {
    const sides = Math.max(3, Math.round(polygonSides));
    const maxApothem = (outerW / 2) * Math.cos(Math.PI / sides) + slopeWidth;
    const ringR = Math.max(legR + 0.4, maxApothem - legR - 0.5);
    const offset = legCount === sides ? Math.PI / sides : Math.PI / 4;
    for (let i = 0; i < legCount; i++) {
      const a = (i / legCount) * Math.PI * 2 + offset;
      coords.push({ x: ringR * Math.cos(a), z: ringR * Math.sin(a) });
    }
  } else {
    const ox = Math.max(legR + 0.5, maxW / 2 - legR - 0.8);
    const oz = Math.max(legR + 0.5, maxL / 2 - legR - 0.8);
    if (legCount === 3) {
      coords.push({ x: ox, z: 0 }, { x: -ox * 0.85, z: oz }, { x: -ox * 0.85, z: -oz });
    } else if (legCount === 6) {
      coords.push(
        { x: ox, z: oz },
        { x: 0, z: oz },
        { x: -ox, z: oz },
        { x: ox, z: -oz },
        { x: 0, z: -oz },
        { x: -ox, z: -oz }
      );
    } else {
      coords.push(
        { x: ox, z: oz },
        { x: -ox, z: oz },
        { x: -ox, z: -oz },
        { x: ox, z: -oz }
      );
    }
  }

  const geos = coords.map(({ x, z }) => {
    const g = baseLeg.clone();
    g.translate(x, 0, z);
    return g;
  });
  baseLeg.dispose();
  return geos;
}

/**
 * Builds the wall-extension handle(s) matching the user's OpenSCAD design.
 */
function buildHandleGeometry(
  params: FeederParams,
  baseY: number
): THREE.BufferGeometry[] {
  const totalH = params.bottomT + params.dishDepth;
  if (!params.hasHandle || params.handleH <= totalH + 0.2) return [];

  const {
    shapeType,
    polygonSides,
    outerW,
    outerL,
    cornerRadius,
    wallT,
    handleW,
    handleH,
    handleBothSides,
  } = params;
  const actualOuterL = shapeType === 'square' ? outerL : outerW;
  const minWall = Math.min(wallT, outerW * 0.35, actualOuterL * 0.35);
  const extH = handleH - totalH + 0.15; // slight overlap into wall top
  const startY = baseY + totalH - 0.15;

  const geos: THREE.BufferGeometry[] = [];
  const sidesList = handleBothSides ? [1, -1] : [1];

  if (shapeType === 'round') {
    const outerR = outerW / 2;
    const innerR = outerR - minWall;
    const safeHalfW = Math.min(handleW / 2, innerR - 0.1);
    if (safeHalfW <= 0.1) return [];

    // Curved arc clipped by |z| <= safeHalfW on +X side
    const thetaOuterMax = Math.asin(Math.min(0.999, safeHalfW / outerR));
    const thetaInnerMax = Math.asin(Math.min(0.999, safeHalfW / innerR));
    const segs = 16;

    const poly: Vec2[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = -thetaOuterMax + (i / segs) * (thetaOuterMax * 2);
      poly.push({ x: outerR * Math.cos(a), z: outerR * Math.sin(a) });
    }
    for (let i = segs; i >= 0; i--) {
      const a = -thetaInnerMax + (i / segs) * (thetaInnerMax * 2);
      poly.push({ x: innerR * Math.cos(a), z: innerR * Math.sin(a) });
    }

    for (const s of sidesList) {
      const sidePoly = poly.map((p) => ({ x: p.x * s, z: p.z * s }));
      const g = extrudeXZPolygon(sidePoly, startY, extH);
      if (g) geos.push(g);
    }
  } else if (shapeType === 'polygon') {
    const nSides = Math.max(3, Math.round(polygonSides));
    const cosHalf = Math.cos(Math.PI / nSides);
    const sinHalf = Math.sin(Math.PI / nSides);
    const rTop = outerW / 2;
    const rIn = Math.max(1.0, rTop - minWall / cosHalf);
    const outerPoly = generatePolygonLoop(rTop, nSides);
    const innerPoly = generatePolygonLoop(rIn, nSides);
    const flatEdgeLen = outerW * sinHalf;
    const safeHalfW = Math.min(handleW / 2, Math.max(0.4, flatEdgeLen / 2 - 0.2));

    for (const s of sidesList) {
      if (s === 1 || nSides % 2 === 0) {
        const xOut = s * (rTop * cosHalf);
        const xIn = s * (rTop * cosHalf - minWall);
        const xMin = Math.min(xIn, xOut);
        const xMax = Math.max(xIn, xOut);
        const poly: Vec2[] = [
          { x: xMin, z: -safeHalfW },
          { x: xMax, z: -safeHalfW },
          { x: xMax, z: safeHalfW },
          { x: xMin, z: safeHalfW },
        ];
        const g = extrudeXZPolygon(poly, startY, extH);
        if (g) geos.push(g);
      } else {
        // Odd polygon -X corner: clip strip against outerPoly with innerPoly hole
        const box: Vec2[] = [
          { x: -rTop - 1, z: -safeHalfW },
          { x: 0, z: -safeHalfW },
          { x: 0, z: safeHalfW },
          { x: -rTop - 1, z: safeHalfW },
        ];
        const clippedOuter = clipPolygonToConvex(outerPoly, box);
        const clippedInner = clipPolygonToConvex(innerPoly, box);
        if (clippedOuter.length >= 3 && Math.abs(polygonAreaXZ(clippedOuter)) > 0.05) {
          const holes =
            clippedInner.length >= 3 && Math.abs(polygonAreaXZ(clippedInner)) > 0.05
              ? [clippedInner]
              : [];
          const g = extrudeXZPolygon(clippedOuter, startY, extH, holes);
          if (g) geos.push(g);
        }
      }
    }
  } else {
    const straightSpan = Math.max(0.6, actualOuterL - cornerRadius * 2);
    const safeW = Math.min(handleW, straightSpan);
    const xOut = outerW / 2;
    const xIn = xOut - minWall;

    const poly: Vec2[] = [
      { x: xIn, z: -safeW / 2 },
      { x: xOut, z: -safeW / 2 },
      { x: xOut, z: safeW / 2 },
      { x: xIn, z: safeW / 2 },
    ];

    for (const s of sidesList) {
      const sidePoly = poly.map((p) => ({ x: p.x * s, z: p.z * s }));
      const g = extrudeXZPolygon(sidePoly, startY, extH);
      if (g) geos.push(g);
    }
  }

  return geos;
}

/**
 * Builds the entire dish assembly and computes accurate real-world metrics.
 */
export function buildFeederDish(
  params: FeederParams,
  nectarLevel: number
): BuiltDishResult {
  const baseY = params.hasLegs ? params.legH : 0;
  const totalH = params.bottomT + params.dishDepth;
  const actualOuterL = params.shapeType === 'square' ? params.outerL : params.outerW;
  const minWall = Math.min(params.wallT, params.outerW * 0.35, actualOuterL * 0.35);
  const innerW = Math.max(2.0, params.outerW - minWall * 2);
  const innerL = Math.max(2.0, actualOuterL - minWall * 2);
  const rInBoundary =
    params.shapeType === 'round'
      ? innerW / 2
      : Math.max(0.2, params.cornerRadius - minWall);

  const sides = Math.max(3, Math.round(params.polygonSides));
  const cosHalf = Math.cos(Math.PI / sides);
  const innerPolyR = Math.max(1.0, params.outerW / 2 - minWall / cosHalf);

  const innerBoundary: Vec2[] =
    params.shapeType === 'polygon'
      ? generatePolygonLoop(innerPolyR - 0.04, sides)
      : generateRoundedRectLoop(innerW - 0.08, innerL - 0.08, rInBoundary, 20);

  const spanW = params.shapeType === 'polygon' ? innerPolyR * 2 : innerW;
  const spanL = params.shapeType === 'polygon' ? innerPolyR * 2 : innerL;

  const parts: THREE.BufferGeometry[] = [];

  // 1. Dish Base
  parts.push(buildDishBaseGeometry(params, baseY));

  // 2. Internal Footing Pattern
  const ribH = Math.max(0.3, params.dishDepth * params.ribHeightRatio);
  const floorOverlap = 0.08;
  const ribBaseY = baseY + params.bottomT - floorOverlap;
  const ribExtrudeH = ribH + floorOverlap;

  if (params.pattern === 'concentric_cross') {
    parts.push(
      ...buildConcentricCrossPattern(
        params,
        ribBaseY,
        ribExtrudeH,
        innerW,
        innerL,
        rInBoundary,
        innerPolyR
      )
    );
  } else if (params.pattern === 'pins') {
    parts.push(
      ...buildPinsPattern(
        params,
        ribBaseY,
        ribExtrudeH,
        innerBoundary,
        spanW,
        spanL
      )
    );
  } else if (params.pattern === 'corrugated') {
    parts.push(
      ...buildCorrugatedPattern(
        params,
        ribBaseY,
        ribExtrudeH,
        innerBoundary,
        spanW,
        spanL
      )
    );
  }

  // 3. Elevated Legs
  parts.push(...buildLegsGeometry(params));

  // 4. Wall-Extension Handle
  parts.push(...buildHandleGeometry(params, baseY));

  // Normalize attributes before merging
  const cleanParts = parts.map((g) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (nonIdx !== g) g.dispose();
    if (nonIdx.getAttribute('uv')) nonIdx.deleteAttribute('uv');
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    return nonIdx;
  });

  const merged = mergeGeometries(cleanParts, false);
  cleanParts.forEach((g) => g.dispose());

  const printableGroup = new THREE.Group();
  printableGroup.name = 'AntNectarFeederDish';
  if (merged) {
    const mesh = new THREE.Mesh(merged);
    printableGroup.add(mesh);
  }

  // Nectar preview geometry (not included in STL export)
  let nectarGeometry: THREE.BufferGeometry | null = null;
  if (nectarLevel > 0.02) {
    const nectarH = Math.max(0.08, params.dishDepth * nectarLevel);
    const nectarLoop =
      params.shapeType === 'polygon'
        ? generatePolygonLoop(innerPolyR - 0.02, sides)
        : generateRoundedRectLoop(
            innerW - 0.04,
            innerL - 0.04,
            Math.max(0.15, rInBoundary - 0.02),
            SEGS_PER_CORNER
          );
    nectarGeometry = extrudeXZPolygon(
      nectarLoop,
      baseY + params.bottomT + 0.01,
      nectarH
    );
  }

  // Approximate inner cavity volume in milliliters (1000 mm³ = 1 mL / cc)
  const cavityArea =
    params.shapeType === 'round'
      ? Math.PI * Math.pow(innerW / 2, 2)
      : params.shapeType === 'polygon'
      ? 0.5 * sides * Math.pow(innerPolyR, 2) * Math.sin((Math.PI * 2) / sides)
      : innerW * innerL -
        (4 - Math.PI) *
          Math.pow(Math.min(rInBoundary, innerW / 2, innerL / 2), 2);
  const fillFactor =
    params.pattern === 'flat'
      ? 1.0
      : params.pattern === 'pins'
      ? 0.85
      : params.pattern === 'concentric_cross'
      ? 0.72
      : 0.65;
  const approxNectarVolumeMl = Number(
    ((cavityArea * params.dishDepth * fillFactor) / 1000).toFixed(2)
  );

  const posAttr = merged?.getAttribute('position');
  const triangleCount = posAttr ? Math.floor(posAttr.count / 3) : 0;

  const maxOuterWVal =
    params.shapeType === 'polygon'
      ? (params.outerW / 2 + params.slopeWidth / cosHalf) * 2
      : params.outerW + params.slopeWidth * 2;
  const maxOuterLVal =
    params.shapeType === 'polygon'
      ? maxOuterWVal
      : actualOuterL + params.slopeWidth * 2;

  return {
    printableGroup,
    mergedPrintableGeometry: merged || new THREE.BufferGeometry(),
    nectarGeometry,
    metrics: {
      maxOuterW: Number(maxOuterWVal.toFixed(1)),
      maxOuterL: Number(maxOuterLVal.toFixed(1)),
      innerW: Number((params.shapeType === 'polygon' ? innerPolyR * 2 : innerW).toFixed(1)),
      innerL: Number((params.shapeType === 'polygon' ? innerPolyR * 2 : innerL).toFixed(1)),
      totalH: Number(totalH.toFixed(1)),
      overallH: Number(
        (
          baseY +
          (params.hasHandle ? Math.max(totalH, params.handleH) : totalH)
        ).toFixed(1)
      ),
      approxNectarVolumeMl,
      triangleCount,
    },
  };
}

/**
 * Procedural 9-part Ant Scale Reference model (1 unit = 1 mm)
 * oriented at real-world millimeter body length.
 */
export function buildAntScaleModel(preset: AntScalePreset): THREE.Group | null {
  if (preset === 'none') return null;

  const targetLengthMm =
    preset === 'small' ? 2.5 : preset === 'medium' ? 5.2 : 11.0;
  // Base model constructed at ~10mm length, scaled cleanly to targetLengthMm
  const s = targetLengthMm / 10.0;

  const ant = new THREE.Group();
  ant.name = 'AntScaleReference';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: preset === 'small' ? 0x8b4513 : 0x1c1917,
    roughness: 0.35,
    metalness: 0.1,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: preset === 'small' ? 0x6b3410 : 0x292524,
    roughness: 0.55,
    metalness: 0.05,
  });

  // Gaster (abdomen)
  const gaster = new THREE.Mesh(new THREE.SphereGeometry(1.55 * s, 18, 14), bodyMat);
  gaster.scale.set(1.35, 1.0, 1.05);
  gaster.position.set(-2.6 * s, 1.9 * s, 0);
  gaster.castShadow = true;
  ant.add(gaster);

  // Petiole node
  const petiole = new THREE.Mesh(new THREE.SphereGeometry(0.45 * s, 12, 10), bodyMat);
  petiole.position.set(-0.6 * s, 1.7 * s, 0);
  ant.add(petiole);

  // Mesosoma (thorax)
  const thorax = new THREE.Mesh(new THREE.CapsuleGeometry(0.65 * s, 1.8 * s, 6, 12), bodyMat);
  thorax.rotation.z = Math.PI / 2 - 0.18;
  thorax.position.set(1.1 * s, 2.0 * s, 0);
  thorax.castShadow = true;
  ant.add(thorax);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.05 * s, 16, 12), bodyMat);
  head.scale.set(1.15, 0.9, 1.0);
  head.position.set(3.2 * s, 2.0 * s, 0);
  head.castShadow = true;
  ant.add(head);

  // 2 Antennae
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.8 * s, 2.2 * s, side * 0.45 * s),
      new THREE.Vector3(4.7 * s, 2.8 * s, side * 1.1 * s),
      new THREE.Vector3(5.6 * s, 2.2 * s, side * 1.45 * s),
    ]);
    const antGeo = new THREE.TubeGeometry(curve, 10, 0.09 * s, 6, false);
    const antMesh = new THREE.Mesh(antGeo, legMat);
    ant.add(antMesh);
  }

  // 6 Jointed Legs touching y = 0
  const legOffsets = [
    { x: 0.3 * s, spreadX: -1.3 * s, spreadZ: 2.3 * s },
    { x: 1.1 * s, spreadX: 0.1 * s, spreadZ: 2.5 * s },
    { x: 1.9 * s, spreadX: 1.4 * s, spreadZ: 2.1 * s },
  ];
  for (const l of legOffsets) {
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(l.x, 1.75 * s, side * 0.45 * s),
        new THREE.Vector3(l.x + l.spreadX * 0.45, 2.4 * s, side * l.spreadZ * 0.55),
        new THREE.Vector3(l.x + l.spreadX, 0.08 * s, side * l.spreadZ),
      ]);
      const legGeo = new THREE.TubeGeometry(curve, 10, 0.11 * s, 6, false);
      const legMesh = new THREE.Mesh(legGeo, legMat);
      legMesh.castShadow = true;
      ant.add(legMesh);
    }
  }

  return ant;
}

/**
 * Exports the dish geometry to a standard Binary STL Blob oriented Z-up
 * so it drops flat onto the 3D printer build plate in slicers.
 */
export function exportDishToBinarySTL(geometry: THREE.BufferGeometry): Blob {
  const zUpGeo = geometry.clone();
  // Rotate +90 deg around X so Three.js +Y (up) becomes Slicer +Z (up),
  // keeping right-handed outward normals intact and base flat at z = 0.
  zUpGeo.rotateX(Math.PI / 2);

  const exportMesh = new THREE.Mesh(zUpGeo);
  const exporter = new STLExporter();
  const result = exporter.parse(exportMesh, { binary: true });
  zUpGeo.dispose();

  if (result instanceof DataView) {
    const buffer = result.buffer.slice(
      result.byteOffset,
      result.byteOffset + result.byteLength
    ) as ArrayBuffer;
    return new Blob([buffer], { type: 'application/octet-stream' });
  }
  return new Blob([result], { type: 'text/plain' });
}
