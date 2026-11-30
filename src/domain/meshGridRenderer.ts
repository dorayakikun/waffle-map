export const MESH_GRID_RENDERER_STORAGE_KEY = "waffle-map:mesh-grid-renderer";

export type MeshGridRenderer = "canvas" | "svg";

export function readMeshGridRenderer(): MeshGridRenderer {
  if (typeof window === "undefined") {
    return "canvas";
  }
  try {
    return window.localStorage.getItem(MESH_GRID_RENDERER_STORAGE_KEY) === "svg" ? "svg" : "canvas";
  } catch {
    return "canvas";
  }
}
