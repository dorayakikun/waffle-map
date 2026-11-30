import { MESH_COLORS } from "../../theme/constants";
import type { Mesh } from "../calculateMesh";
import { initializationPromise } from "../calculateMesh";
import { buildSquareGrid, buildSquareGridGeometry, squareGridKey } from "../meshGrid";
import { drawSquareMeshGrid, type MeshGridDrawContext } from "../meshGridDraw";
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

function sampleBatched(iterations: number, batchSize: number, run: () => void): number {
  for (let w = 0; w < 4; w++) {
    run();
  }
  const samples: number[] = [];
  for (let index = 0; index < iterations; index++) {
    const start = performance.now();
    for (let batch = 0; batch < batchSize; batch++) {
      run();
    }
    samples.push((performance.now() - start) / batchSize);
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
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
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
    const geometryZoom6 = buildSquareGridGeometry(ORIGIN.lat, ORIGIN.lng, 6, 10);
    expect(fastZoom6).toEqual(referenceZoom6);
    expect(fastZoom6).toHaveLength(441);
    expect(geometryZoom6.cellCount).toBe(441);

    const ctx = noopContext();

    const results = {
      gridReferenceZoom6Ms: sample(12, () => {
        buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, 6, 10);
      }),
      gridFastZoom6Ms: sampleBatched(12, 100, () => {
        buildSquareGridGeometry(ORIGIN.lat, ORIGIN.lng, 6, 10);
      }),
      gridReferenceZoom12Ms: sample(8, () => {
        buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, 12, 10);
      }),
      gridFastZoom12Ms: sampleBatched(12, 100, () => {
        buildSquareGridGeometry(ORIGIN.lat, ORIGIN.lng, 12, 10);
      }),
      gridReferenceZoom16Ms: sample(6, () => {
        buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, 16, 10);
      }),
      gridFastZoom16Ms: sampleBatched(12, 100, () => {
        buildSquareGridGeometry(ORIGIN.lat, ORIGIN.lng, 16, 10);
      }),
      panAlwaysReferenceZoom6Ms: 0,
      panIncrementalFastZoom6Ms: 0,
      panAlwaysReferenceZoom16Ms: 0,
      panIncrementalFastZoom16Ms: 0,
      renderDomMs: sample(8, () => {
        renderDom(fastZoom6);
      }),
      renderCanvasAllMs: sampleBatched(12, 50, () => {
        drawSquareMeshGrid(ctx, geometryZoom6, project, {
          color: MESH_COLORS.grid,
          showLabel: true,
          datum: "WGS84",
          viewportWidth: 100000,
          viewportHeight: 100000,
        });
      }),
      renderCanvasVisibleMs: sampleBatched(12, 50, () => {
        drawSquareMeshGrid(ctx, geometryZoom6, project, {
          color: MESH_COLORS.grid,
          showLabel: true,
          datum: "WGS84",
          viewportWidth: 800,
          viewportHeight: 600,
        });
      }),
    };

    const timeAlways = (zoom: number, latStep: number, steps: number) => {
      let lat = ORIGIN.lat;
      const start = performance.now();
      for (let index = 0; index < steps; index++) {
        lat += latStep;
        buildSquareGridReference(lat, ORIGIN.lng, zoom, 10);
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
          buildSquareGridGeometry(lat, ORIGIN.lng, zoom, 10);
        }
      }
      return performance.now() - start;
    };

    results.panAlwaysReferenceZoom6Ms = median([
      timeAlways(6, 0.002, 40),
      timeAlways(6, 0.002, 40),
      timeAlways(6, 0.002, 40),
    ]);
    results.panIncrementalFastZoom6Ms = median([
      timeIncremental(6, 0.002, 40),
      timeIncremental(6, 0.002, 40),
      timeIncremental(6, 0.002, 40),
    ]);
    results.panAlwaysReferenceZoom16Ms = median([
      timeAlways(16, 0.01, 20),
      timeAlways(16, 0.01, 20),
      timeAlways(16, 0.01, 20),
    ]);
    results.panIncrementalFastZoom16Ms = median([
      timeIncremental(16, 0.01, 20),
      timeIncremental(16, 0.01, 20),
      timeIncremental(16, 0.01, 20),
    ]);

    const ratios = {
      gridZoom6: results.gridReferenceZoom6Ms / results.gridFastZoom6Ms,
      gridZoom12: results.gridReferenceZoom12Ms / results.gridFastZoom12Ms,
      gridZoom16: results.gridReferenceZoom16Ms / results.gridFastZoom16Ms,
      panZoom6: results.panAlwaysReferenceZoom6Ms / results.panIncrementalFastZoom6Ms,
      panZoom16: results.panAlwaysReferenceZoom16Ms / results.panIncrementalFastZoom16Ms,
      renderAll: results.renderDomMs / results.renderCanvasAllMs,
      renderVisible: results.renderDomMs / results.renderCanvasVisibleMs,
    };

    console.log(`MESH_BENCH ${JSON.stringify({ ...results, ratios })}`);
    expect(fastZoom6).toHaveLength(441);
    expect(results.gridFastZoom16Ms).toBeGreaterThanOrEqual(0);
    expect(results.renderCanvasAllMs).toBeGreaterThanOrEqual(0);
  });
});
