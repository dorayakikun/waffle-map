import type * as L from "leaflet";
import type { Bounds } from "../../domain/calculateMesh";
import { MESH_COLORS } from "../../theme/constants";
import {
  type CanvasLabel,
  CanvasOverlayLayer,
  drawLabels,
  type Viewport,
} from "../common/CanvasOverlayLayer";

export type LabeledBounds = { code: string; bounds: Bounds };

export class MeshLabelLayer extends CanvasOverlayLayer {
  private meshes: LabeledBounds[] = [];

  constructor() {
    super("waffle-mesh-labels", { name: "meshLabelPane", zIndex: 450 });
  }

  setMeshes(meshes: LabeledBounds[]): this {
    this.meshes = meshes;
    return this.redraw();
  }

  protected render(
    ctx: CanvasRenderingContext2D,
    map: L.Map,
    { topLeft, bottomRight }: Viewport,
  ): void {
    const labels: CanvasLabel[] = [];
    for (const { code, bounds } of this.meshes) {
      const a = map.latLngToContainerPoint(bounds.leftTop);
      const b = map.latLngToContainerPoint(bounds.rightBottom);
      if (b.x < topLeft.x || a.x > bottomRight.x || b.y < topLeft.y || a.y > bottomRight.y)
        continue;
      const size = Math.min(b.x - a.x, b.y - a.y) * 0.12;
      if (size < 1) continue;
      labels.push({ code, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.round(size) });
    }
    labels.sort((p, q) => p.size - q.size);
    drawLabels(ctx, labels, MESH_COLORS.userInput, MESH_COLORS.label.stroke);
  }
}
