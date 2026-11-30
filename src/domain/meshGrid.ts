import meshCalculator, { type Mesh } from "./calculateMesh";

export const MESH_GRID_RADIUS = 10;

const FIRST_MAX_DIGIT = 99;
const SECOND_MAX_DIGIT = 7;
const THIRD_MAX_DIGIT = 9;

type Level = 1 | 2 | 3;

type ParsedCenter = {
  level: Level;
  ys: number[];
  xs: number[];
  yMax: number[];
  xMax: number[];
};

function stripMeshCode(meshCode: string): string {
  return meshCode.replace(/-/g, "");
}

function invalidMeshLength(mesh: string): Error {
  return new Error(`Invalid mesh code found.
The length of the mesh code is 4, 6, or 8.
The actual length is ${mesh.length}, the mesh code is "${mesh}".`);
}

function parseCenter(meshCode: string): ParsedCenter {
  const mesh = stripMeshCode(meshCode);
  if (mesh.length === 4) {
    return {
      level: 1,
      ys: [Number(mesh.substring(0, 2))],
      xs: [Number(mesh.substring(2))],
      yMax: [FIRST_MAX_DIGIT],
      xMax: [FIRST_MAX_DIGIT],
    };
  }
  if (mesh.length === 6) {
    return {
      level: 2,
      ys: [Number(mesh.substring(0, 2)), Number(mesh.substring(4, 5))],
      xs: [Number(mesh.substring(2, 4)), Number(mesh.substring(5))],
      yMax: [FIRST_MAX_DIGIT, SECOND_MAX_DIGIT],
      xMax: [FIRST_MAX_DIGIT, SECOND_MAX_DIGIT],
    };
  }
  if (mesh.length === 8) {
    return {
      level: 3,
      ys: [
        Number(mesh.substring(0, 2)),
        Number(mesh.substring(4, 5)),
        Number(mesh.substring(6, 7)),
      ],
      xs: [Number(mesh.substring(2, 4)), Number(mesh.substring(5, 6)), Number(mesh.substring(7))],
      yMax: [FIRST_MAX_DIGIT, SECOND_MAX_DIGIT, THIRD_MAX_DIGIT],
      xMax: [FIRST_MAX_DIGIT, SECOND_MAX_DIGIT, THIRD_MAX_DIGIT],
    };
  }
  throw invalidMeshLength(mesh);
}

function fillShift(
  target: number[],
  source: readonly number[],
  maxDigits: readonly number[],
  delta: number,
): void {
  for (let index = 0; index < source.length; index++) {
    target[index] = source[index];
  }
  if (delta === 0) {
    return;
  }
  let carry = delta;
  for (let index = target.length - 1; index >= 1; index--) {
    const radix = maxDigits[index] + 1;
    const sum = target[index] + carry;
    const quotient = Math.floor(sum / radix);
    target[index] = sum - quotient * radix;
    carry = quotient;
  }
  target[0] += carry;
}

function formatCode(level: Level, ys: readonly number[], xs: readonly number[]): string {
  if (level === 1) {
    return `${ys[0]}${xs[0]}`;
  }
  if (level === 2) {
    return `${ys[0]}${xs[0]}${ys[1]}${xs[1]}`;
  }
  return `${ys[0]}${xs[0]}${ys[1]}${xs[1]}${ys[2]}${xs[2]}`;
}

function hasDecimalShape(level: Level, code: string): boolean {
  const expected = level === 1 ? 4 : level === 2 ? 6 : 8;
  if (code.length !== expected) {
    return false;
  }
  for (let index = 0; index < code.length; index++) {
    const charCode = code.charCodeAt(index);
    if (charCode < 48 || charCode > 57) {
      return false;
    }
  }
  return true;
}

function digitsInRange(level: Level, ys: readonly number[], xs: readonly number[]): boolean {
  if (
    level > 1 &&
    (ys[1] < 0 || ys[1] > SECOND_MAX_DIGIT || xs[1] < 0 || xs[1] > SECOND_MAX_DIGIT)
  ) {
    return false;
  }
  if (level > 2 && (ys[2] < 0 || ys[2] > THIRD_MAX_DIGIT || xs[2] < 0 || xs[2] > THIRD_MAX_DIGIT)) {
    return false;
  }
  return true;
}

function meshFromCalculator(code: string): Mesh {
  return {
    bounds: meshCalculator.toBounds(code),
    center: meshCalculator.toCenterLatLng(code),
    code,
  };
}

function meshFromLevel1(code: string, y1: number, x1: number): Mesh {
  const cy = y1 / 1.5;
  const cx = x1 + 100;
  return {
    bounds: {
      leftTop: { lat: cy + 2 / 3, lng: cx },
      rightBottom: { lat: cy, lng: cx + 1 },
    },
    center: { lat: y1 / 1.5 + 1 / 3, lng: x1 + 100 + 1 / 2 },
    code,
  };
}

function meshFromLevel2(code: string, y1: number, y2: number, x1: number, x2: number): Mesh {
  const cy = (y1 + y2 / 8) / 1.5;
  const cx = x1 + x2 / 8 + 100;
  return {
    bounds: {
      leftTop: { lat: cy + 1 / 12, lng: cx },
      rightBottom: { lat: cy, lng: cx + 1 / 8 },
    },
    center: {
      lat: (y1 + y2 / 8) / 1.5 + 1 / 24,
      lng: x1 + x2 / 8 + 100 + 1 / 16,
    },
    code,
  };
}

function meshFromLevel3(
  code: string,
  y1: number,
  y2: number,
  y3: number,
  x1: number,
  x2: number,
  x3: number,
): Mesh {
  const cy = (y1 + (y2 + y3 / 10) / 8) / 1.5;
  const cx = x1 + (x2 + x3 / 10) / 8 + 100;
  return {
    bounds: {
      leftTop: { lat: cy + 1 / 120, lng: cx },
      rightBottom: { lat: cy, lng: cx + 1 / 80 },
    },
    center: {
      lat: (y1 + (y2 + y3 / 10) / 8) / 1.5 + 1 / 240,
      lng: x1 + (x2 + x3 / 10) / 8 + 100 + 1 / 160,
    },
    code,
  };
}

function meshFromDigits(level: Level, ys: readonly number[], xs: readonly number[]): Mesh {
  const code = formatCode(level, ys, xs);
  if (!hasDecimalShape(level, code) || !digitsInRange(level, ys, xs)) {
    return meshFromCalculator(code);
  }
  if (level === 1) {
    return meshFromLevel1(code, ys[0], xs[0]);
  }
  if (level === 2) {
    return meshFromLevel2(code, ys[0], ys[1], xs[0], xs[1]);
  }
  return meshFromLevel3(code, ys[0], ys[1], ys[2], xs[0], xs[1], xs[2]);
}

export function squareGridKey(lat: number, lng: number, zoom: number): string {
  const scale = meshCalculator.scaleFrom(zoom);
  return `${scale}:${meshCalculator.toMeshCode(lat, lng, scale)}`;
}

export function buildSquareGrid(
  lat: number,
  lng: number,
  zoom: number,
  radius = MESH_GRID_RADIUS,
): Mesh[] {
  const scale = meshCalculator.scaleFrom(zoom);
  const parsed = parseCenter(meshCalculator.toMeshCode(lat, lng, scale));
  const ys = parsed.ys.slice();
  const xs = parsed.xs.slice();
  const count = radius * 2 + 1;
  const meshes = new Array<Mesh>(count * count);
  let index = 0;
  for (let offsetX = -radius; offsetX <= radius; offsetX++) {
    for (let offsetY = -radius; offsetY <= radius; offsetY++) {
      fillShift(ys, parsed.ys, parsed.yMax, offsetY);
      fillShift(xs, parsed.xs, parsed.xMax, offsetX);
      meshes[index] = meshFromDigits(parsed.level, ys, xs);
      index += 1;
    }
  }
  return meshes;
}
