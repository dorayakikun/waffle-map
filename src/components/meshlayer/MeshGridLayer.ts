import * as L from "leaflet";
import meshCalculator from "../../domain/calculateMesh";
import {
  convertBoundsToWGS84IfNeeded,
  convertLatLngToTokyoIfNeeded,
} from "../../domain/convertLatLng";
import { MESH_COLORS } from "../../theme/constants";
import {
  type CanvasLabel,
  CanvasOverlayLayer,
  drawLabels,
  type Viewport,
} from "../common/CanvasOverlayLayer";

const DOMAIN = { south: 10 / 1.5, north: 100 / 1.5, west: 110, east: 200 };
const REFERENCE_POINT = { lat: 36, lng: 140 };
const MAX_CELLS = 20000;
const MIN_LABEL_PX = 6;

export class MeshGridLayer extends CanvasOverlayLayer {
  private readonly datum: string;

  constructor(datum: string) {
    super("waffle-mesh-grid");
    this.datum = datum;
  }

  protected render(
    ctx: CanvasRenderingContext2D,
    map: L.Map,
    { topLeft, bottomRight }: Viewport,
  ): void {
    const canvas = this.canvas;
    if (!canvas) return;

    const scale = meshCalculator.scaleFrom(map.getZoom());
    const reference = meshCalculator.toBounds(
      meshCalculator.toMeshCode(REFERENCE_POINT.lat, REFERENCE_POINT.lng, scale),
    );
    const dLat = reference.leftTop.lat - reference.rightBottom.lat;
    const dLng = reference.rightBottom.lng - reference.leftTop.lng;

    const corners = [
      topLeft,
      bottomRight,
      L.point(topLeft.x, bottomRight.y),
      L.point(bottomRight.x, topLeft.y),
    ]
      .map((p) => map.containerPointToLatLng(p))
      .map((p) => convertLatLngToTokyoIfNeeded({ lat: p.lat, lng: p.lng }, this.datum));
    const south = Math.max(DOMAIN.south, Math.min(...corners.map((p) => p.lat)));
    const north = Math.min(DOMAIN.north, Math.max(...corners.map((p) => p.lat)));
    const west = Math.max(DOMAIN.west, Math.min(...corners.map((p) => p.lng)));
    const east = Math.min(DOMAIN.east, Math.max(...corners.map((p) => p.lng)));

    const i0 = Math.floor(south / dLat);
    const i1 = Math.ceil(north / dLat);
    const j0 = Math.floor(west / dLng);
    const j1 = Math.ceil(east / dLng);
    const cellCount = Math.max(0, i1 - i0) * Math.max(0, j1 - j0);
    canvas.dataset.cells = String(cellCount);
    if (cellCount === 0 || cellCount > MAX_CELLS) return;

    const labels: CanvasLabel[] = [];
    ctx.beginPath();
    for (let i = i0; i < i1; i++) {
      for (let j = j0; j < j1; j++) {
        const code = meshCalculator.toMeshCode((i + 0.5) * dLat, (j + 0.5) * dLng, scale);
        const bounds = convertBoundsToWGS84IfNeeded(meshCalculator.toBounds(code), this.datum);
        const a = map.latLngToContainerPoint(bounds.leftTop);
        const b = map.latLngToContainerPoint(bounds.rightBottom);
        const w = b.x - a.x;
        const h = b.y - a.y;
        ctx.rect(a.x, a.y, w, h);
        const labelSize = Math.min(w, h) * 0.12;
        if (labelSize >= MIN_LABEL_PX) {
          labels.push({ code, x: a.x + w / 2, y: a.y + h / 2, size: Math.round(labelSize) });
        }
      }
    }

    ctx.fillStyle = MESH_COLORS.grid;
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = MESH_COLORS.grid;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.stroke();

    drawLabels(ctx, labels, MESH_COLORS.grid, MESH_COLORS.label.stroke);
  }
}
