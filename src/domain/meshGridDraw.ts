import { MESH_COLORS } from "../theme/constants";
import type { Bounds, Mesh } from "./calculateMesh";
import { convertBoundsToWGS84IfNeeded, convertLatLngToWGS84 } from "./convertLatLng";
import { formatGridCellCode, type SquareMeshGrid } from "./meshGrid";

export const MESH_STROKE_WEIGHT = 3;
export const MESH_FILL_OPACITY = 0.2;
export const MESH_LABEL_VIEWBOX = 100;
export const MESH_LABEL_FONT_UNITS = 12;
export const MESH_LABEL_STROKE_UNITS = 0.5;
export const MESH_LABEL_FONT_WEIGHT = 700;
export const MESH_LABEL_FONT_FAMILY =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

const VIEWPORT_MARGIN = MESH_STROKE_WEIGHT;

export type ProjectedPoint = {
  x: number;
  y: number;
};

export type MeshCellLabel = {
  x: number;
  y: number;
  fontSize: number;
  strokeWidth: number;
};

export type MeshCellLayout = {
  code: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label: MeshCellLabel | null;
};

export type MeshGridDrawContext = Pick<
  CanvasRenderingContext2D,
  | "strokeRect"
  | "fillRect"
  | "strokeText"
  | "fillText"
  | "strokeStyle"
  | "fillStyle"
  | "globalAlpha"
  | "lineWidth"
  | "lineJoin"
  | "lineCap"
  | "font"
  | "textAlign"
  | "textBaseline"
> &
  Partial<Pick<CanvasRenderingContext2D, "beginPath" | "moveTo" | "lineTo" | "stroke">>;

export type MeshGridDrawOptions = {
  color: string;
  showLabel: boolean;
  datum: string;
  viewportWidth: number;
  viewportHeight: number;
};

let scratchScreenX = new Float64Array(64);
let scratchScreenY = new Float64Array(64);
let scratchColCenterX = new Float64Array(64);
let scratchColWidth = new Float64Array(64);

function ensureScratchCapacity(size: number): void {
  if (scratchScreenX.length < size) {
    scratchScreenX = new Float64Array(size);
    scratchScreenY = new Float64Array(size);
    scratchColCenterX = new Float64Array(size);
    scratchColWidth = new Float64Array(size);
  }
}

export function layoutMeshCell(
  bounds: Bounds,
  code: string,
  project: (lat: number, lng: number) => ProjectedPoint,
  showLabel: boolean,
): MeshCellLayout {
  const northWest = project(bounds.leftTop.lat, bounds.leftTop.lng);
  const southEast = project(bounds.rightBottom.lat, bounds.rightBottom.lng);
  const x = Math.min(northWest.x, southEast.x);
  const y = Math.min(northWest.y, southEast.y);
  const width = Math.abs(southEast.x - northWest.x);
  const height = Math.abs(southEast.y - northWest.y);
  const scale = Math.min(width, height) / MESH_LABEL_VIEWBOX;
  const label = showLabel
    ? {
        x: x + width / 2,
        y: y + height / 2,
        fontSize: MESH_LABEL_FONT_UNITS * scale,
        strokeWidth: MESH_LABEL_STROKE_UNITS * scale,
      }
    : null;
  return { code, x, y, width, height, label };
}

export function meshCellInViewport(
  cell: MeshCellLayout,
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  return (
    cell.x + cell.width >= -VIEWPORT_MARGIN &&
    cell.y + cell.height >= -VIEWPORT_MARGIN &&
    cell.x <= viewportWidth + VIEWPORT_MARGIN &&
    cell.y <= viewportHeight + VIEWPORT_MARGIN
  );
}

export function drawMeshGrid(
  ctx: MeshGridDrawContext,
  meshes: readonly Mesh[],
  project: (lat: number, lng: number) => ProjectedPoint,
  options: MeshGridDrawOptions,
): number {
  let drawn = 0;
  const { color, showLabel, datum, viewportWidth, viewportHeight } = options;
  const minBound = -VIEWPORT_MARGIN;
  const maxX = viewportWidth + VIEWPORT_MARGIN;
  const maxY = viewportHeight + VIEWPORT_MARGIN;
  const isTokyo = datum === "Tokyo";
  let lastFontSize = -1;

  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (showLabel) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
  }

  for (let index = 0; index < meshes.length; index++) {
    const mesh = meshes[index];
    const bounds = isTokyo ? convertBoundsToWGS84IfNeeded(mesh.bounds, datum) : mesh.bounds;
    const northWest = project(bounds.leftTop.lat, bounds.leftTop.lng);
    const southEast = project(bounds.rightBottom.lat, bounds.rightBottom.lng);
    const x = Math.min(northWest.x, southEast.x);
    const y = Math.min(northWest.y, southEast.y);
    const width = Math.abs(southEast.x - northWest.x);
    const height = Math.abs(southEast.y - northWest.y);

    if (x + width < minBound || y + height < minBound || x > maxX || y > maxY) {
      continue;
    }

    ctx.fillStyle = color;
    ctx.globalAlpha = MESH_FILL_OPACITY;
    ctx.fillRect(x, y, width, height);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = MESH_STROKE_WEIGHT;
    ctx.strokeRect(x, y, width, height);

    if (showLabel) {
      const scale = Math.min(width, height) / MESH_LABEL_VIEWBOX;
      const fontSize = MESH_LABEL_FONT_UNITS * scale;
      if (Math.abs(fontSize - lastFontSize) > 1e-4) {
        lastFontSize = fontSize;
        ctx.font = `${MESH_LABEL_FONT_WEIGHT} ${fontSize}px ${MESH_LABEL_FONT_FAMILY}`;
      }
      ctx.lineWidth = MESH_LABEL_STROKE_UNITS * scale;
      ctx.strokeStyle = MESH_COLORS.label.stroke;
      ctx.fillStyle = color;
      const labelX = x + width * 0.5;
      const labelY = y + height * 0.5;
      ctx.strokeText(mesh.code, labelX, labelY);
      ctx.fillText(mesh.code, labelX, labelY);
    }
    drawn += 1;
  }
  return drawn;
}

function findVisibleRange(
  edges: Float64Array,
  count: number,
  minBound: number,
  maxBound: number,
): [number, number] {
  let start = count;
  let end = -1;
  for (let i = 0; i < count; i++) {
    const a = edges[i];
    const b = edges[i + 1];
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (hi >= minBound && lo <= maxBound) {
      if (start === count) {
        start = i;
      }
      end = i;
    }
  }
  return [start, end];
}

function drawTokyoSquareMeshGrid(
  ctx: MeshGridDrawContext,
  grid: SquareMeshGrid,
  project: (lat: number, lng: number) => ProjectedPoint,
  options: MeshGridDrawOptions,
): number {
  const { count, lngEdges, latEdges } = grid;
  const { color, showLabel, viewportWidth, viewportHeight } = options;
  const minBound = -VIEWPORT_MARGIN;
  const maxX = viewportWidth + VIEWPORT_MARGIN;
  const maxY = viewportHeight + VIEWPORT_MARGIN;
  const midLat = latEdges[count >> 1];
  const midLng = lngEdges[count >> 1];

  ensureScratchCapacity(count + 1);
  for (let col = 0; col <= count; col++) {
    const converted = convertLatLngToWGS84({ lat: midLat, lng: lngEdges[col] });
    scratchScreenX[col] = project(converted.lat, converted.lng).x;
  }
  for (let row = 0; row <= count; row++) {
    const converted = convertLatLngToWGS84({ lat: latEdges[row], lng: midLng });
    scratchScreenY[row] = project(converted.lat, converted.lng).y;
  }

  const [rawColStart, rawColEnd] = findVisibleRange(scratchScreenX, count, minBound - 8, maxX + 8);
  const [rawRowStart, rawRowEnd] = findVisibleRange(scratchScreenY, count, minBound - 8, maxY + 8);

  if (rawColStart > rawColEnd || rawRowStart > rawRowEnd) {
    return 0;
  }

  const colStart = rawColStart > 0 ? rawColStart - 1 : 0;
  const colEnd = rawColEnd + 1 < count ? rawColEnd + 1 : count - 1;
  const rowStart = rawRowStart > 0 ? rawRowStart - 1 : 0;
  const rowEnd = rawRowEnd + 1 < count ? rawRowEnd + 1 : count - 1;
  const visCols = colEnd - colStart + 1;
  const visRows = rowEnd - rowStart + 1;
  const stride = visCols + 1;
  const vertexX = new Float64Array(stride * (visRows + 1));
  const vertexY = new Float64Array(stride * (visRows + 1));

  for (let r = 0; r <= visRows; r++) {
    const lat = latEdges[rowStart + r];
    const rowOffset = r * stride;
    for (let c = 0; c <= visCols; c++) {
      const lng = lngEdges[colStart + c];
      const converted = convertLatLngToWGS84({ lat, lng });
      const pt = project(converted.lat, converted.lng);
      vertexX[rowOffset + c] = pt.x;
      vertexY[rowOffset + c] = pt.y;
    }
  }

  let drawn = 0;
  let lastFontSize = -1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (showLabel) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
  }

  for (let r = 0; r < visRows; r++) {
    const bottomOffset = r * stride;
    const topOffset = (r + 1) * stride;
    for (let c = 0; c < visCols; c++) {
      const nwX = vertexX[topOffset + c];
      const nwY = vertexY[topOffset + c];
      const seX = vertexX[bottomOffset + c + 1];
      const seY = vertexY[bottomOffset + c + 1];
      const x = Math.min(nwX, seX);
      const y = Math.min(nwY, seY);
      const width = Math.abs(seX - nwX);
      const height = Math.abs(seY - nwY);
      if (x + width < minBound || y + height < minBound || x > maxX || y > maxY) {
        continue;
      }
      ctx.fillStyle = color;
      ctx.globalAlpha = MESH_FILL_OPACITY;
      ctx.fillRect(x, y, width, height);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = MESH_STROKE_WEIGHT;
      ctx.strokeRect(x, y, width, height);
      if (showLabel) {
        const scale = Math.min(width, height) / MESH_LABEL_VIEWBOX;
        const fontSize = MESH_LABEL_FONT_UNITS * scale;
        if (Math.abs(fontSize - lastFontSize) > 1e-4) {
          lastFontSize = fontSize;
          ctx.font = `${MESH_LABEL_FONT_WEIGHT} ${fontSize}px ${MESH_LABEL_FONT_FAMILY}`;
        }
        ctx.lineWidth = MESH_LABEL_STROKE_UNITS * scale;
        ctx.strokeStyle = MESH_COLORS.label.stroke;
        ctx.fillStyle = color;
        const code = formatGridCellCode(grid, colStart + c, rowStart + r);
        ctx.strokeText(code, x + width * 0.5, y + height * 0.5);
        ctx.fillText(code, x + width * 0.5, y + height * 0.5);
      }
      drawn += 1;
    }
  }
  return drawn;
}

export function drawSquareMeshGrid(
  ctx: MeshGridDrawContext,
  grid: SquareMeshGrid,
  project: (lat: number, lng: number) => ProjectedPoint,
  options: MeshGridDrawOptions,
): number {
  if (grid.fallbackMeshes !== null) {
    return drawMeshGrid(ctx, grid.fallbackMeshes, project, options);
  }
  if (options.datum === "Tokyo") {
    return drawTokyoSquareMeshGrid(ctx, grid, project, options);
  }

  const { count, lngEdges, latEdges } = grid;
  const { color, showLabel, viewportWidth, viewportHeight } = options;
  const minBound = -VIEWPORT_MARGIN;
  const maxX = viewportWidth + VIEWPORT_MARGIN;
  const maxY = viewportHeight + VIEWPORT_MARGIN;

  ensureScratchCapacity(count + 1);
  const refLat = latEdges[0];
  const refLng = lngEdges[0];

  for (let col = 0; col <= count; col++) {
    scratchScreenX[col] = project(refLat, lngEdges[col]).x;
  }
  for (let row = 0; row <= count; row++) {
    scratchScreenY[row] = project(latEdges[row], refLng).y;
  }

  const [colStart, colEnd] = findVisibleRange(scratchScreenX, count, minBound, maxX);
  if (colStart > colEnd) {
    return 0;
  }
  const [rowStart, rowEnd] = findVisibleRange(scratchScreenY, count, minBound, maxY);
  if (rowStart > rowEnd) {
    return 0;
  }

  const xStart = scratchScreenX[colStart];
  const xEnd = scratchScreenX[colEnd + 1];
  const yStart = scratchScreenY[rowStart];
  const yEnd = scratchScreenY[rowEnd + 1];
  const boxLeft = Math.min(xStart, xEnd);
  const boxRight = Math.max(xStart, xEnd);
  const boxTop = Math.min(yStart, yEnd);
  const boxBottom = Math.max(yStart, yEnd);

  ctx.fillStyle = color;
  ctx.globalAlpha = MESH_FILL_OPACITY;
  ctx.fillRect(boxLeft, boxTop, boxRight - boxLeft, boxBottom - boxTop);

  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = MESH_STROKE_WEIGHT;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (ctx.beginPath && ctx.moveTo && ctx.lineTo && ctx.stroke) {
    ctx.beginPath();
    for (let col = colStart; col <= colEnd + 1; col++) {
      const x = scratchScreenX[col];
      ctx.moveTo(x, boxTop);
      ctx.lineTo(x, boxBottom);
    }
    for (let row = rowStart; row <= rowEnd + 1; row++) {
      const y = scratchScreenY[row];
      ctx.moveTo(boxLeft, y);
      ctx.lineTo(boxRight, y);
    }
    ctx.stroke();
  } else {
    for (let col = colStart; col <= colEnd; col++) {
      const x0 = scratchScreenX[col];
      const x1 = scratchScreenX[col + 1];
      const cellX = Math.min(x0, x1);
      const cellW = Math.abs(x1 - x0);
      for (let row = rowStart; row <= rowEnd; row++) {
        const y0 = scratchScreenY[row];
        const y1 = scratchScreenY[row + 1];
        ctx.strokeRect(cellX, Math.min(y0, y1), cellW, Math.abs(y1 - y0));
      }
    }
  }

  const visibleCols = colEnd - colStart + 1;
  const visibleRows = rowEnd - rowStart + 1;

  if (showLabel) {
    for (let col = colStart; col <= colEnd; col++) {
      const x0 = scratchScreenX[col];
      const x1 = scratchScreenX[col + 1];
      scratchColCenterX[col] = (x0 + x1) * 0.5;
      scratchColWidth[col] = Math.abs(x1 - x0);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = MESH_COLORS.label.stroke;
    ctx.fillStyle = color;
    let lastScale = -1;

    for (let row = rowStart; row <= rowEnd; row++) {
      const y0 = scratchScreenY[row];
      const y1 = scratchScreenY[row + 1];
      const cellHeight = Math.abs(y1 - y0);
      const centerY = (y0 + y1) * 0.5;
      for (let col = colStart; col <= colEnd; col++) {
        const cellWidth = scratchColWidth[col];
        const scale = Math.min(cellWidth, cellHeight) / MESH_LABEL_VIEWBOX;
        if (Math.abs(scale - lastScale) > 1e-6) {
          lastScale = scale;
          ctx.font = `${MESH_LABEL_FONT_WEIGHT} ${MESH_LABEL_FONT_UNITS * scale}px ${MESH_LABEL_FONT_FAMILY}`;
          ctx.lineWidth = MESH_LABEL_STROKE_UNITS * scale;
        }
        const code = formatGridCellCode(grid, col, row);
        const centerX = scratchColCenterX[col];
        ctx.strokeText(code, centerX, centerY);
        ctx.fillText(code, centerX, centerY);
      }
    }
  }

  return visibleCols * visibleRows;
}
