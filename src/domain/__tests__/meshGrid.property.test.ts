import * as fc from "fast-check";
import { initializationPromise } from "../calculateMesh";
import { buildSquareGrid } from "../meshGrid";
import { buildSquareGridReference } from "../meshGridReference";

beforeAll(async () => {
  expect(await initializationPromise).toBe(true);
});

describe("fast square grid matches the reference calculator", () => {
  test("radius 10 grids are identical at every scale", () => {
    const samples = [
      { lat: 36.01357, lng: 139.49891 },
      { lat: 35.6625, lng: 139.71875 },
      { lat: 43.06, lng: 141.35 },
      { lat: 26.21, lng: 127.68 },
      { lat: 31.6, lng: 130.55 },
    ];
    for (const zoom of [6, 12, 16]) {
      for (const sample of samples) {
        expect(buildSquareGrid(sample.lat, sample.lng, zoom, 10)).toEqual(
          buildSquareGridReference(sample.lat, sample.lng, zoom, 10),
        );
      }
    }
  });

  test("random views inside Japan stay identical", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 26, max: 45, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 128, max: 146, noNaN: true, noDefaultInfinity: true }),
        fc.integer({ min: 5, max: 18 }),
        fc.integer({ min: 0, max: 3 }),
        (lat, lng, zoom, radius) => {
          expect(buildSquareGrid(lat, lng, zoom, radius)).toEqual(
            buildSquareGridReference(lat, lng, zoom, radius),
          );
        },
      ),
      { numRuns: 40 },
    );
  });

  test("invalid coordinates fail the same way as the reference", () => {
    expect(() => buildSquareGridReference(0, 0, 6, 0)).toThrow(/Invalid mesh code found/);
    expect(() => buildSquareGrid(0, 0, 6, 0)).toThrow(/Invalid mesh code found/);
  });
});
