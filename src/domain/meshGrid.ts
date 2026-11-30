import meshCalculator, { isInitialized, type Mesh } from "./calculateMesh";

declare const LOGIC_TYPE: string | undefined;

export const MESH_GRID_RADIUS = 10;

const FIRST_MIN_DIGIT = 10;
const FIRST_MAX_DIGIT = 99;
const SECOND_MAX_DIGIT = 7;
const THIRD_MAX_DIGIT = 9;

export type MeshGridLevel = 1 | 2 | 3;

export type SquareMeshGrid = {
  readonly key: string;
  readonly level: MeshGridLevel;
  readonly count: number;
  readonly cellCount: number;
  readonly lngEdges: Float64Array;
  readonly latEdges: Float64Array;
  readonly x1: Int32Array;
  readonly x2: Int32Array;
  readonly x3: Int32Array;
  readonly y1: Int32Array;
  readonly y2: Int32Array;
  readonly y3: Int32Array;
  readonly fallbackMeshes: readonly Mesh[] | null;
};

const EMPTY_FLOAT64 = new Float64Array(0);
const EMPTY_INT32 = new Int32Array(0);

const TWO_DIGIT_STRINGS: readonly string[] = Array.from({ length: 100 }, (_, index) =>
  String(index).padStart(2, "0"),
);

const ONE_DIGIT_STRINGS: readonly string[] = Array.from({ length: 10 }, (_, index) =>
  String(index),
);

function isBasicCalculator(): boolean {
  return typeof LOGIC_TYPE === "undefined" || LOGIC_TYPE === "basic";
}

function scaleFromZoom(zoom: number): MeshGridLevel {
  if (zoom <= 19 && zoom >= 14) {
    return 3;
  }
  if (zoom <= 13 && zoom >= 11) {
    return 2;
  }
  return 1;
}

function buildFallbackMeshes(lat: number, lng: number, zoom: number, radius: number): Mesh[] {
  const scale = meshCalculator.scaleFrom(zoom);
  const centerMeshCode = meshCalculator.toMeshCode(lat, lng, scale);
  const count = radius * 2 + 1;
  const meshes = new Array<Mesh>(count * count);
  let index = 0;
  for (let offsetX = -radius; offsetX <= radius; offsetX++) {
    for (let offsetY = -radius; offsetY <= radius; offsetY++) {
      const code = meshCalculator.offset(centerMeshCode, offsetX, offsetY);
      meshes[index] = {
        bounds: meshCalculator.toBounds(code),
        center: meshCalculator.toCenterLatLng(code),
        code,
      };
      index += 1;
    }
  }
  return meshes;
}

function formatCenterKey(
  level: MeshGridLevel,
  y1: number,
  x1: number,
  y2: number,
  x2: number,
  y3: number,
  x3: number,
): string {
  if (level === 1) {
    return `1:${TWO_DIGIT_STRINGS[y1]}${TWO_DIGIT_STRINGS[x1]}`;
  }
  if (level === 2) {
    return `2:${TWO_DIGIT_STRINGS[y1]}${TWO_DIGIT_STRINGS[x1]}-${ONE_DIGIT_STRINGS[y2]}${ONE_DIGIT_STRINGS[x2]}`;
  }
  return `3:${TWO_DIGIT_STRINGS[y1]}${TWO_DIGIT_STRINGS[x1]}-${ONE_DIGIT_STRINGS[y2]}${ONE_DIGIT_STRINGS[x2]}-${ONE_DIGIT_STRINGS[y3]}${ONE_DIGIT_STRINGS[x3]}`;
}

export function formatGridCellCode(grid: SquareMeshGrid, col: number, row: number): string {
  const y1 = TWO_DIGIT_STRINGS[grid.y1[row]];
  const x1 = TWO_DIGIT_STRINGS[grid.x1[col]];
  if (grid.level === 1) {
    return `${y1}${x1}`;
  }
  const y2 = ONE_DIGIT_STRINGS[grid.y2[row]];
  const x2 = ONE_DIGIT_STRINGS[grid.x2[col]];
  if (grid.level === 2) {
    return `${y1}${x1}${y2}${x2}`;
  }
  const y3 = ONE_DIGIT_STRINGS[grid.y3[row]];
  const x3 = ONE_DIGIT_STRINGS[grid.x3[col]];
  return `${y1}${x1}${y2}${x2}${y3}${x3}`;
}

export function squareGridKey(lat: number, lng: number, zoom: number): string {
  if (!isInitialized() || !isBasicCalculator()) {
    const scale = meshCalculator.scaleFrom(zoom);
    return `${scale}:${meshCalculator.toMeshCode(lat, lng, scale)}`;
  }
  const level = scaleFromZoom(zoom);
  const y1f = lat * 1.5;
  const x1f = lng - 100;
  const y1 = Math.trunc(y1f);
  const x1 = Math.trunc(x1f);
  if (
    y1 < FIRST_MIN_DIGIT ||
    y1 > FIRST_MAX_DIGIT ||
    x1 < FIRST_MIN_DIGIT ||
    x1 > FIRST_MAX_DIGIT
  ) {
    const scale = meshCalculator.scaleFrom(zoom);
    return `${scale}:${meshCalculator.toMeshCode(lat, lng, scale)}`;
  }
  if (level === 1) {
    return `1:${TWO_DIGIT_STRINGS[y1]}${TWO_DIGIT_STRINGS[x1]}`;
  }
  const y2f = (y1f - y1) * 8;
  const x2f = (x1f - x1) * 8;
  const y2 = Math.trunc(y2f);
  const x2 = Math.trunc(x2f);
  if (y2 < 0 || y2 > SECOND_MAX_DIGIT || x2 < 0 || x2 > SECOND_MAX_DIGIT) {
    const scale = meshCalculator.scaleFrom(zoom);
    return `${scale}:${meshCalculator.toMeshCode(lat, lng, scale)}`;
  }
  if (level === 2) {
    return `2:${TWO_DIGIT_STRINGS[y1]}${TWO_DIGIT_STRINGS[x1]}-${ONE_DIGIT_STRINGS[y2]}${ONE_DIGIT_STRINGS[x2]}`;
  }
  const y3 = Math.trunc((y2f - y2) * 10);
  const x3 = Math.trunc((x2f - x2) * 10);
  if (y3 < 0 || y3 > THIRD_MAX_DIGIT || x3 < 0 || x3 > THIRD_MAX_DIGIT) {
    const scale = meshCalculator.scaleFrom(zoom);
    return `${scale}:${meshCalculator.toMeshCode(lat, lng, scale)}`;
  }
  return `3:${TWO_DIGIT_STRINGS[y1]}${TWO_DIGIT_STRINGS[x1]}-${ONE_DIGIT_STRINGS[y2]}${ONE_DIGIT_STRINGS[x2]}-${ONE_DIGIT_STRINGS[y3]}${ONE_DIGIT_STRINGS[x3]}`;
}

export function buildSquareGridGeometry(
  lat: number,
  lng: number,
  zoom: number,
  radius = MESH_GRID_RADIUS,
): SquareMeshGrid {
  const count = radius * 2 + 1;
  const cellCount = count * count;
  if (!isInitialized() || !isBasicCalculator()) {
    const scale = meshCalculator.scaleFrom(zoom);
    const meshes = buildFallbackMeshes(lat, lng, zoom, radius);
    return {
      key: `${scale}:${meshCalculator.toMeshCode(lat, lng, scale)}`,
      level: scale === 3 ? 3 : scale === 2 ? 2 : 1,
      count,
      cellCount,
      lngEdges: EMPTY_FLOAT64,
      latEdges: EMPTY_FLOAT64,
      x1: EMPTY_INT32,
      x2: EMPTY_INT32,
      x3: EMPTY_INT32,
      y1: EMPTY_INT32,
      y2: EMPTY_INT32,
      y3: EMPTY_INT32,
      fallbackMeshes: meshes,
    };
  }

  const level = scaleFromZoom(zoom);
  const y1f = lat * 1.5;
  const x1f = lng - 100;
  const cy1 = Math.trunc(y1f);
  const cx1 = Math.trunc(x1f);

  let cy2 = 0;
  let cx2 = 0;
  let cy3 = 0;
  let cx3 = 0;
  let validCenter =
    cy1 >= FIRST_MIN_DIGIT &&
    cy1 <= FIRST_MAX_DIGIT &&
    cx1 >= FIRST_MIN_DIGIT &&
    cx1 <= FIRST_MAX_DIGIT;

  if (validCenter && level >= 2) {
    const y2f = (y1f - cy1) * 8;
    const x2f = (x1f - cx1) * 8;
    cy2 = Math.trunc(y2f);
    cx2 = Math.trunc(x2f);
    validCenter = cy2 >= 0 && cy2 <= SECOND_MAX_DIGIT && cx2 >= 0 && cx2 <= SECOND_MAX_DIGIT;
    if (validCenter && level === 3) {
      cy3 = Math.trunc((y2f - cy2) * 10);
      cx3 = Math.trunc((x2f - cx2) * 10);
      validCenter = cy3 >= 0 && cy3 <= THIRD_MAX_DIGIT && cx3 >= 0 && cx3 <= THIRD_MAX_DIGIT;
    }
  }

  if (validCenter) {
    const scaleFactor = level === 1 ? 1 : level === 2 ? 8 : 80;
    const baseY = level === 1 ? cy1 : level === 2 ? cy1 * 8 + cy2 : (cy1 * 8 + cy2) * 10 + cy3;
    const baseX = level === 1 ? cx1 : level === 2 ? cx1 * 8 + cx2 : (cx1 * 8 + cx2) * 10 + cx3;

    const minY1 = Math.floor((baseY - radius) / scaleFactor);
    const maxY1 = Math.floor((baseY + radius) / scaleFactor);
    const minX1 = Math.floor((baseX - radius) / scaleFactor);
    const maxX1 = Math.floor((baseX + radius) / scaleFactor);

    if (
      minY1 >= FIRST_MIN_DIGIT &&
      maxY1 <= FIRST_MAX_DIGIT &&
      minX1 >= FIRST_MIN_DIGIT &&
      maxX1 <= FIRST_MAX_DIGIT
    ) {
      const lngEdges = new Float64Array(count + 1);
      const latEdges = new Float64Array(count + 1);
      const x1 = new Int32Array(count);
      const x2 = level >= 2 ? new Int32Array(count) : EMPTY_INT32;
      const x3 = level === 3 ? new Int32Array(count) : EMPTY_INT32;
      const y1 = new Int32Array(count);
      const y2 = level >= 2 ? new Int32Array(count) : EMPTY_INT32;
      const y3 = level === 3 ? new Int32Array(count) : EMPTY_INT32;

      if (level === 1) {
        const startY = baseY - radius;
        const startX = baseX - radius;
        for (let i = 0; i < count; i++) {
          const yy1 = startY + i;
          const xx1 = startX + i;
          y1[i] = yy1;
          x1[i] = xx1;
          latEdges[i] = yy1 / 1.5;
          lngEdges[i] = xx1 + 100;
        }
        latEdges[count] = latEdges[count - 1] + 2 / 3;
        lngEdges[count] = lngEdges[count - 1] + 1;
      } else if (level === 2) {
        const startY = baseY - radius;
        const startX = baseX - radius;
        for (let i = 0; i < count; i++) {
          const valY = startY + i;
          const yy1 = valY >> 3;
          const yy2 = valY & 7;
          y1[i] = yy1;
          y2[i] = yy2;
          latEdges[i] = (yy1 + yy2 / 8) / 1.5;

          const valX = startX + i;
          const xx1 = valX >> 3;
          const xx2 = valX & 7;
          x1[i] = xx1;
          x2[i] = xx2;
          lngEdges[i] = xx1 + xx2 / 8 + 100;
        }
        latEdges[count] = latEdges[count - 1] + 1 / 12;
        lngEdges[count] = lngEdges[count - 1] + 1 / 8;
      } else {
        const startY = baseY - radius;
        const startX = baseX - radius;
        for (let i = 0; i < count; i++) {
          const valY = startY + i;
          const qY = (valY / 10) | 0;
          const yy3 = valY - qY * 10;
          const yy1 = qY >> 3;
          const yy2 = qY & 7;
          y1[i] = yy1;
          y2[i] = yy2;
          y3[i] = yy3;
          latEdges[i] = (yy1 + (yy2 + yy3 / 10) / 8) / 1.5;

          const valX = startX + i;
          const qX = (valX / 10) | 0;
          const xx3 = valX - qX * 10;
          const xx1 = qX >> 3;
          const xx2 = qX & 7;
          x1[i] = xx1;
          x2[i] = xx2;
          x3[i] = xx3;
          lngEdges[i] = xx1 + (xx2 + xx3 / 10) / 8 + 100;
        }
        latEdges[count] = latEdges[count - 1] + 1 / 120;
        lngEdges[count] = lngEdges[count - 1] + 1 / 80;
      }

      return {
        key: formatCenterKey(level, cy1, cx1, cy2, cx2, cy3, cx3),
        level,
        count,
        cellCount,
        lngEdges,
        latEdges,
        x1,
        x2,
        x3,
        y1,
        y2,
        y3,
        fallbackMeshes: null,
      };
    }
  }

  const meshes = buildFallbackMeshes(lat, lng, zoom, radius);
  const scale = meshCalculator.scaleFrom(zoom);
  return {
    key: `${scale}:${meshCalculator.toMeshCode(lat, lng, scale)}`,
    level: scale === 3 ? 3 : scale === 2 ? 2 : 1,
    count,
    cellCount,
    lngEdges: new Float64Array(0),
    latEdges: new Float64Array(0),
    x1: new Int32Array(0),
    x2: new Int32Array(0),
    x3: new Int32Array(0),
    y1: new Int32Array(0),
    y2: new Int32Array(0),
    y3: new Int32Array(0),
    fallbackMeshes: meshes,
  };
}

export function materializeSquareGrid(grid: SquareMeshGrid): Mesh[] {
  if (grid.fallbackMeshes !== null) {
    return grid.fallbackMeshes.slice();
  }
  const { level, count, lngEdges, latEdges, x1, x2, x3, y1, y2, y3 } = grid;
  const latStep = level === 1 ? 2 / 3 : level === 2 ? 1 / 12 : 1 / 120;
  const lngStep = level === 1 ? 1 : level === 2 ? 1 / 8 : 1 / 80;
  const latHalf = level === 1 ? 1 / 3 : level === 2 ? 1 / 24 : 1 / 240;
  const lngHalf = level === 1 ? 1 / 2 : level === 2 ? 1 / 16 : 1 / 160;

  const yTop = new Float64Array(count);
  const yCenter = new Float64Array(count);
  const y1Str = new Array<string>(count);
  const y2Str = level >= 2 ? new Array<string>(count) : null;
  const y3Str = level === 3 ? new Array<string>(count) : null;

  for (let row = 0; row < count; row++) {
    const cy = latEdges[row];
    yTop[row] = cy + latStep;
    yCenter[row] = cy + latHalf;
    y1Str[row] = TWO_DIGIT_STRINGS[y1[row]];
    if (y2Str) {
      y2Str[row] = ONE_DIGIT_STRINGS[y2[row]];
    }
    if (y3Str) {
      y3Str[row] = ONE_DIGIT_STRINGS[y3[row]];
    }
  }

  const meshes = new Array<Mesh>(count * count);
  let index = 0;

  if (level === 1) {
    for (let col = 0; col < count; col++) {
      const cx = lngEdges[col];
      const cxRight = cx + lngStep;
      const cxCenter = cx + lngHalf;
      const sx1 = TWO_DIGIT_STRINGS[x1[col]];
      for (let row = 0; row < count; row++) {
        meshes[index] = {
          bounds: {
            leftTop: { lat: yTop[row], lng: cx },
            rightBottom: { lat: latEdges[row], lng: cxRight },
          },
          center: { lat: yCenter[row], lng: cxCenter },
          code: `${y1Str[row]}${sx1}`,
        };
        index += 1;
      }
    }
  } else if (level === 2 && y2Str) {
    for (let col = 0; col < count; col++) {
      const cx = lngEdges[col];
      const cxRight = cx + lngStep;
      const cxCenter = cx + lngHalf;
      const sx1 = TWO_DIGIT_STRINGS[x1[col]];
      const sx2 = ONE_DIGIT_STRINGS[x2[col]];
      for (let row = 0; row < count; row++) {
        meshes[index] = {
          bounds: {
            leftTop: { lat: yTop[row], lng: cx },
            rightBottom: { lat: latEdges[row], lng: cxRight },
          },
          center: { lat: yCenter[row], lng: cxCenter },
          code: `${y1Str[row]}${sx1}${y2Str[row]}${sx2}`,
        };
        index += 1;
      }
    }
  } else if (y2Str && y3Str) {
    for (let col = 0; col < count; col++) {
      const cx = lngEdges[col];
      const cxRight = cx + lngStep;
      const cxCenter = cx + lngHalf;
      const sx1 = TWO_DIGIT_STRINGS[x1[col]];
      const sx2 = ONE_DIGIT_STRINGS[x2[col]];
      const sx3 = ONE_DIGIT_STRINGS[x3[col]];
      for (let row = 0; row < count; row++) {
        meshes[index] = {
          bounds: {
            leftTop: { lat: yTop[row], lng: cx },
            rightBottom: { lat: latEdges[row], lng: cxRight },
          },
          center: { lat: yCenter[row], lng: cxCenter },
          code: `${y1Str[row]}${sx1}${y2Str[row]}${sx2}${y3Str[row]}${sx3}`,
        };
        index += 1;
      }
    }
  }

  return meshes;
}

export function buildSquareGrid(
  lat: number,
  lng: number,
  zoom: number,
  radius = MESH_GRID_RADIUS,
): Mesh[] {
  return materializeSquareGrid(buildSquareGridGeometry(lat, lng, zoom, radius));
}
