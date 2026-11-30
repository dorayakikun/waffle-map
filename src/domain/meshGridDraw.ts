import { MESH_COLORS } from "../theme/constants";
import type { Bounds, Mesh } from "./calculateMesh";
import { convertBoundsToWGS84IfNeeded } from "./convertLatLng";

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
>;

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
  options: {
    color: string;
    showLabel: boolean;
    datum: string;
    viewportWidth: number;
    viewportHeight: number;
  },
): number {
  let drawn = 0;
  for (const mesh of meshes) {
    const bounds = convertBoundsToWGS84IfNeeded(mesh.bounds, options.datum);
    const cell = layoutMeshCell(bounds, mesh.code, project, options.showLabel);
    if (!meshCellInViewport(cell, options.viewportWidth, options.viewportHeight)) {
      continue;
    }
    ctx.fillStyle = options.color;
    ctx.globalAlpha = MESH_FILL_OPACITY;
    ctx.fillRect(cell.x, cell.y, cell.width, cell.height);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = options.color;
    ctx.lineWidth = MESH_STROKE_WEIGHT;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);
    if (cell.label) {
      ctx.font = `${MESH_LABEL_FONT_WEIGHT} ${cell.label.fontSize}px ${MESH_LABEL_FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = cell.label.strokeWidth;
      ctx.strokeStyle = MESH_COLORS.label.stroke;
      ctx.fillStyle = options.color;
      ctx.strokeText(mesh.code, cell.label.x, cell.label.y);
      ctx.fillText(mesh.code, cell.label.x, cell.label.y);
    }
    drawn += 1;
  }
  return drawn;
}
