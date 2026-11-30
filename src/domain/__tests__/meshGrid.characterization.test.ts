import { initializationPromise } from "../calculateMesh";
import { buildSquareGrid, MESH_GRID_RADIUS, squareGridKey } from "../meshGrid";
import { buildSquareGridReference } from "../meshGridReference";
import { MESH_GRID_RENDERER_STORAGE_KEY, readMeshGridRenderer } from "../meshGridRenderer";

const ORIGIN = { lat: 36.01357, lng: 139.49891 };

const lockedCells = {
  6: {
    0: {
      code: "4429",
      center: { lat: 29.666666666666664, lng: 129.5 },
      bounds: {
        leftTop: { lat: 30, lng: 129 },
        rightBottom: { lat: 29.333333333333332, lng: 130 },
      },
    },
    220: {
      code: "5439",
      center: { lat: 36.333333333333336, lng: 139.5 },
      bounds: {
        leftTop: { lat: 36.666666666666664, lng: 139 },
        rightBottom: { lat: 36, lng: 140 },
      },
    },
    440: {
      code: "6449",
      center: { lat: 43, lng: 149.5 },
      bounds: {
        leftTop: { lat: 43.33333333333333, lng: 149 },
        rightBottom: { lat: 42.666666666666664, lng: 150 },
      },
    },
  },
  12: {
    0: {
      code: "523861",
      center: { lat: 35.20833333333333, lng: 138.1875 },
      bounds: {
        leftTop: { lat: 35.25, lng: 138.125 },
        rightBottom: { lat: 35.166666666666664, lng: 138.25 },
      },
    },
    220: {
      code: "543903",
      center: { lat: 36.041666666666664, lng: 139.4375 },
      bounds: {
        leftTop: { lat: 36.083333333333336, lng: 139.375 },
        rightBottom: { lat: 36, lng: 139.5 },
      },
    },
    440: {
      code: "554025",
      center: { lat: 36.875, lng: 140.6875 },
      bounds: {
        leftTop: { lat: 36.91666666666667, lng: 140.625 },
        rightBottom: { lat: 36.833333333333336, lng: 140.75 },
      },
    },
  },
  16: {
    0: {
      code: "53397219",
      center: { lat: 35.929166666666674, lng: 139.36875 },
      bounds: {
        leftTop: { lat: 35.93333333333334, lng: 139.3625 },
        rightBottom: { lat: 35.925000000000004, lng: 139.375 },
      },
    },
    220: {
      code: "54390319",
      center: { lat: 36.0125, lng: 139.49375 },
      bounds: {
        leftTop: { lat: 36.016666666666666, lng: 139.4875 },
        rightBottom: { lat: 36.00833333333333, lng: 139.5 },
      },
    },
    440: {
      code: "54391419",
      center: { lat: 36.09583333333334, lng: 139.61875 },
      bounds: {
        leftTop: { lat: 36.1, lng: 139.6125 },
        rightBottom: { lat: 36.09166666666667, lng: 139.625 },
      },
    },
  },
} as const;

beforeAll(async () => {
  expect(await initializationPromise).toBe(true);
});

describe("mesh code geometry", () => {
  test("locks primary, second, and third mesh bounds and centers", () => {
    const grid = buildSquareGridReference(35.6625, 139.71875, 18, 0);
    expect(grid).toEqual([
      {
        code: "53393597",
        center: { lat: 35.6625, lng: 139.71875 },
        bounds: {
          leftTop: { lat: 35.666666666666664, lng: 139.7125 },
          rightBottom: { lat: 35.65833333333333, lng: 139.725 },
        },
      },
    ]);

    expect(buildSquareGridReference(35.625, 139.6875, 12, 0)).toEqual([
      {
        code: "533935",
        center: { lat: 35.625, lng: 139.6875 },
        bounds: {
          leftTop: { lat: 35.66666666666667, lng: 139.625 },
          rightBottom: { lat: 35.583333333333336, lng: 139.75 },
        },
      },
    ]);

    expect(buildSquareGridReference(35.66666666666667, 139.5, 6, 0)).toEqual([
      {
        code: "5339",
        center: { lat: 35.66666666666667, lng: 139.5 },
        bounds: {
          leftTop: { lat: 36, lng: 139 },
          rightBottom: { lat: 35.333333333333336, lng: 140 },
        },
      },
    ]);
  });
});

describe("square grid generation", () => {
  test.each([6, 12, 16])("locks the radius-10 grid at zoom %i", (zoom) => {
    const grid = buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, zoom, MESH_GRID_RADIUS);
    expect(grid).toHaveLength(441);
    const locked = lockedCells[zoom as 6 | 12 | 16];
    expect(grid[0]).toEqual(locked[0]);
    expect(grid[220]).toEqual(locked[220]);
    expect(grid[440]).toEqual(locked[440]);
    expect(buildSquareGrid(ORIGIN.lat, ORIGIN.lng, zoom, MESH_GRID_RADIUS)).toEqual(grid);
  });

  test("uses the same cells for every zoom inside one scale", () => {
    expect(buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 6)).toEqual(
      buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 10),
    );
    expect(buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 11)).toEqual(
      buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 13),
    );
    expect(buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 14)).toEqual(
      buildSquareGrid(ORIGIN.lat, ORIGIN.lng, 18),
    );
    expect(squareGridKey(ORIGIN.lat, ORIGIN.lng, 6)).toBe(
      squareGridKey(ORIGIN.lat, ORIGIN.lng, 10),
    );
    expect(squareGridKey(ORIGIN.lat, ORIGIN.lng, 6)).not.toBe(
      squareGridKey(ORIGIN.lat, ORIGIN.lng, 11),
    );
  });

  test("keeps the grid when panning inside the same cell and changes it on the boundary", () => {
    expect(squareGridKey(36.01, 139.49, 6)).toBe(squareGridKey(36.2, 139.6, 6));
    expect(buildSquareGrid(36.01, 139.49, 6)).toEqual(buildSquareGrid(36.2, 139.6, 6));
    expect(squareGridKey(36.01, 139.49, 6)).not.toBe(squareGridKey(35.9, 139.49, 6));
  });

  test("matches the reference grid at each scale boundary", () => {
    for (const zoom of [5, 10, 11, 13, 14, 18]) {
      expect(buildSquareGrid(ORIGIN.lat, ORIGIN.lng, zoom, 4)).toEqual(
        buildSquareGridReference(ORIGIN.lat, ORIGIN.lng, zoom, 4),
      );
    }
  });
});

describe("mesh grid renderer flag", () => {
  afterEach(() => {
    window.localStorage.removeItem(MESH_GRID_RENDERER_STORAGE_KEY);
  });

  test("defaults to canvas and falls back to svg when requested", () => {
    expect(readMeshGridRenderer()).toBe("canvas");
    window.localStorage.setItem(MESH_GRID_RENDERER_STORAGE_KEY, "svg");
    expect(readMeshGridRenderer()).toBe("svg");
    window.localStorage.setItem(MESH_GRID_RENDERER_STORAGE_KEY, "canvas");
    expect(readMeshGridRenderer()).toBe("canvas");
  });
});
