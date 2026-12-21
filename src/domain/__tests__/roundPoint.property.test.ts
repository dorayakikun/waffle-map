import * as fc from "fast-check";
import { round } from "../roundPoint";

describe("round property-based tests", () => {
  const validPlace = fc.integer({ min: 1, max: 6 });

  const finiteNumber = fc.double({
    noNaN: true,
    noDefaultInfinity: true,
    min: -1e6,
    max: 1e6,
  });

  describe("Monotonicity", () => {
    test("preserves ordering: a <= b => round(a, p) <= round(b, p)", async () => {
      await fc.assert(
        fc.property(finiteNumber, finiteNumber, validPlace, (a, b, place) => {
          const [min, max] = a <= b ? [a, b] : [b, a];
          return round(min, place) <= round(max, place);
        }),
        { numRuns: 2000 },
      );
    });
  });

  describe("Ceiling behavior", () => {
    test("result is always >= input (ceiling rounds up)", async () => {
      await fc.assert(
        fc.property(finiteNumber, validPlace, (n, place) => {
          return round(n, place) >= n;
        }),
        { numRuns: 2000 },
      );
    });
  });

  describe("Idempotency", () => {
    test("round(round(n, p), p) approximately equals round(n, p)", async () => {
      await fc.assert(
        fc.property(finiteNumber, validPlace, (n, place) => {
          const once = round(n, place);
          const twice = round(once, place);

          const epsilon = 2 / 10 ** place;
          return Math.abs(once - twice) < epsilon;
        }),
        { numRuns: 2000 },
      );
    });
  });

  describe("Precision bound", () => {
    test("result has at most 'place' decimal digits", async () => {
      await fc.assert(
        fc.property(finiteNumber, validPlace, (n, place) => {
          const result = round(n, place);
          const ep = 10 ** place;
          const scaled = result * ep;

          const tolerance = Math.max(1e-9, Math.abs(scaled) * Number.EPSILON * 10);
          return Math.abs(scaled - Math.round(scaled)) < tolerance;
        }),
        { numRuns: 1000 },
      );
    });
  });

  describe("Error handling", () => {
    test("throws for place < 1", async () => {
      await fc.assert(
        fc.property(finiteNumber, fc.integer({ min: -100, max: 0 }), (n, invalidPlace) => {
          try {
            round(n, invalidPlace);
            return false;
          } catch (e) {
            return e instanceof Error;
          }
        }),
      );
    });
  });
});
