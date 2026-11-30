import * as L from "leaflet";
import { describe, expect, it, vi } from "vitest";
import { MESH_COLORS } from "../../../theme/constants";
import { MeshLabelLayer } from "../MeshLabelLayer";

type Renderable = {
  render: (ctx: CanvasRenderingContext2D, map: L.Map, viewport: unknown) => void;
};

function createContext() {
  return {
    fillText: vi.fn(),
    strokeText: vi.fn(),
    textAlign: "",
    textBaseline: "",
    lineJoin: "",
    fillStyle: "",
    strokeStyle: "",
    font: "",
    lineWidth: 0,
  };
}

const map = {
  latLngToContainerPoint: (latLng: { lat: number; lng: number }) =>
    L.point(latLng.lng * 100, -latLng.lat * 100),
} as unknown as L.Map;

const viewport = { topLeft: L.point(-100, -10000), bottomRight: L.point(20000, 100) };

function render(layer: MeshLabelLayer) {
  const ctx = createContext();
  (layer as unknown as Renderable).render(
    ctx as unknown as CanvasRenderingContext2D,
    map,
    viewport,
  );
  return ctx;
}

describe("MeshLabelLayer", () => {
  it("draws a centered label sized to 12% of the shorter side", () => {
    const layer = new MeshLabelLayer();
    layer.setMeshes([
      {
        code: "5339-35-97",
        bounds: { leftTop: { lat: 36, lng: 139 }, rightBottom: { lat: 35, lng: 141 } },
      },
    ]);
    const ctx = render(layer);

    expect(ctx.fillText).toHaveBeenCalledWith("5339-35-97", 14000, -3550);
    expect(ctx.strokeText).toHaveBeenCalledWith("5339-35-97", 14000, -3550);
    expect(ctx.font).toBe(
      `700 12px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`,
    );
    expect(ctx.lineWidth).toBe(0.5);
    expect(ctx.fillStyle).toBe(MESH_COLORS.userInput);
    expect(ctx.strokeStyle).toBe(MESH_COLORS.label.stroke);
  });

  it("skips meshes outside the viewport and labels smaller than 1px", () => {
    const layer = new MeshLabelLayer();
    layer.setMeshes([
      {
        code: "outside",
        bounds: { leftTop: { lat: 36, lng: 300 }, rightBottom: { lat: 35, lng: 301 } },
      },
      {
        code: "tiny",
        bounds: { leftTop: { lat: 36, lng: 139 }, rightBottom: { lat: 35.999, lng: 139.001 } },
      },
    ]);
    const ctx = render(layer);

    expect(ctx.fillText).not.toHaveBeenCalled();
  });
});
