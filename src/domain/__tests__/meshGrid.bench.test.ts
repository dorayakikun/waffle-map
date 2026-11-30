import { MESH_COLORS } from "../../theme/constants";
import type { Mesh } from "../calculateMesh";
import { initializationPromise } from "../calculateMesh";
import { buildSquareGrid, squareGridKey } from "../meshGrid";
import { drawMeshGrid, type MeshGridDrawContext } from "../meshGridDraw";
import { buildSquareGridReference } from "../meshGridReference";

const ORIGIN = { lat: 36.01357, lng: 139.49891 };

function median(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function sample(iterations: number, run: () => void): number {
  run();
  const samples: number[] = [];
  for (let index = 0; index < iterations; index++) {
    const start = performance.now();
    run();
    samples.push(performance.now() - start);
  }
  return median(samples);
}

function project(lat: number, lng: number) {
  return { x: (lng - 129) * 40, y: (46 - lat) * 40 };
}

function noopContext(): MeshGridDrawContext {
  return {
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 0,
    globalAlpha: 1,
    lineJoin: "round",
    lineCap: "round",
    font: "",
    textAlign: "center",
    textBaseline: "middle",
    fillRect() {},
    strokeRect() {},
    strokeText() {},
    fillText() {},
  };
}

function renderDom(meshes: readonly Mesh[]): void {
  const root = document.createElement("div");
  for (const mesh of meshes) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("stroke", MESH_COLORS.grid);
    path.setAttribute("stroke-width", "3");
    path.setAttribute("fill", "none");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.textContent = mesh.code;
    svg.appendChild(text);
    root.appendChild(path);
    root.appendChild(svg);
  }
  document.body.appendChild(root);
  root.remove();
}

beforeAll(async () => {
  expect(await initializationPromise).toBe(true);
});

describe("mesh grid benchmark", () => {
  test("prints reference and optimized timings", () => {
    const fastZoom6 = buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 6, 10);
    const referenceZoom6 = buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, 6, 10);
    expect(fastZoom6).toEqual(referenceZoom6);
    expect(fastZoom6).toHaveLength(441);

    const results = {
      gridReferenceZoom6Ms: sample(12, () => {
        buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, 6, 10);
      }),
      gridFastZoom6Ms: sample(24, () => {
        buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 6, 10);
      }),
      gridReferenceZoom12Ms: sample(8, () => {
        buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, 12, 10);
      }),
      gridFastZoom12Ms: sample(16, () => {
        buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 12, 10);
      }),
      gridReferenceZoom16Ms: sample(6, () => {
        buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, 16, 10);
      }),
      gridFastZoom16Ms: sample(16, () => {
        buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 16, 10);
      }),
      panAlwaysReferenceZoom6Ms: 0,
      panIncrementalFastZoom6Ms: 0,
      panAlwaysReferenceZoom16Ms: 0,
      panIncrementalFastZoom16Ms: 0,
      renderDomMs: sample(8, () => {
        renderDom(fastZoom6);
      }),
      renderCanvasAllMs: sample(16, () => {
        drawMeshGrid(noopContext(), fastZoom6, project, {
          color: MESH_COLORS.grid,
          showLabel: true,
          datum: "WGS84",
          viewportWidth: 100000,
          viewportHeight: 100000,
        });
      }),
      renderCanvasVisibleMs: sample(16, () => {
        drawMeshGrid(noopContext(), fastZoom6, project, {
          color: MESH_COLORS.grid,
          showLabel: true,
          datum: "WGS84",
          viewportWidth: 800,
          viewportHeight: 600,
        });
      }),
    };

    const timeAlways = (zoom: number, latStep: number, steps: number, fast: boolean) => {
      let lat = ORIGIN.lat;
      const build = fast ? buildSquareGrid : buildSquareGridReference;
      const start = performance.now();
      for (let index = 0; index < steps; index++) {
        lat += latStep;
        build(lat, ORIGIN.lng, zoom, 10);
      }
      return performance.now() - start;
    };

    const timeIncremental = (zoom: number, latStep: number, steps: number) => {
      let lat = ORIGIN.lat;
      let key = "";
      const start = performance.now();
      for (let index = 0; index < steps; index++) {
        lat += latStep;
        const nextKey = squareGridKey(lat, ORIGIN.lng, zoom);
        if (nextKey !== key) {
          key = nextKey;
          buildSquareGrid(lat, ORIGIN.lng, zoom, 10);
        }
      }
      return performance.now() - start;
    };

    results.panAlwaysReferenceZoom6Ms = median([
      timeAlways(6, 0.002, 40, false),
      timeAlways(6, 0.002, 40, false),
      timeAlways(6, 0.002, 40, false),
    ]);
    results.panIncrementalFastZoom6Ms = median([
      timeIncremental(6, 0.002, 40),
      timeIncremental(6, 0.002, 40),
      timeIncremental(6, 0.002, 40),
    ]);
    results.panAlwaysReferenceZoom16Ms = median([
      timeAlways(16, 0.01, 20, false),
      timeAlways(16, 0.01, 20, false),
      timeAlways(16, 0.01, 20, false),
    ]);
    results.panIncrementalFastZoom16Ms = median([
      timeIncremental(16, 0.01, 20),
      timeIncremental(16, 0.01, 20),
      timeIncremental(16, 0.01, 20),
    ]);

    console.log(`MESH_BENCH ${JSON.stringify(results)}`);
    expect(fastZoom6).toHaveLength(441);
    expect(results.gridFastZoom16Ms).toBeGreaterThan(0);
    expect(results.renderCanvasAllMs).toBeGreaterThan(0);
  });
});
