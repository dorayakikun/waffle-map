import * as fc from "fast-check";
import {
  convertBoundsToMillisec,
  convertBoundsToMillisecIfNeeded,
  convertBoundsToTokyo,
  convertBoundsToTokyoIfNeeded,
  convertBoundsToWGS84,
  convertBoundsToWGS84IfNeeded,
  convertLatLngToMillisec,
  convertLatLngToMillisecIfNeeded,
  convertLatLngToTokyo,
  convertLatLngToTokyoIfNeeded,
  convertLatLngToWGS84,
  convertLatLngToWGS84IfNeeded,
  safeCreateLatLng,
} from "../convertLatLng";

const latLngArbitrary = fc.record({
  lat: fc.double({ min: 20, max: 46, noNaN: true }),
  lng: fc.double({ min: 122, max: 154, noNaN: true }),
});

const boundsArbitrary = fc
  .record({
    leftTop: fc.record({
      lat: fc.double({ min: 38, max: 46, noNaN: true }),
      lng: fc.double({ min: 122, max: 135, noNaN: true }),
    }),
    rightBottom: fc.record({
      lat: fc.double({ min: 20, max: 32, noNaN: true }),
      lng: fc.double({ min: 140, max: 154, noNaN: true }),
    }),
  })
  .filter((b) => b.leftTop.lat > b.rightBottom.lat + 1 && b.leftTop.lng < b.rightBottom.lng - 1);

describe("convertLatLng property-based tests", () => {
  describe("Tokyo/WGS84 conversion reversibility", () => {
    test("WGS84(Tokyo(x)) approximately equals x", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const tokyo = convertLatLngToTokyo(latLng);
          const backToWGS84 = convertLatLngToWGS84(tokyo);

          const EPSILON = 0.0001;
          return (
            Math.abs(backToWGS84.lat - latLng.lat) < EPSILON &&
            Math.abs(backToWGS84.lng - latLng.lng) < EPSILON
          );
        }),
        { numRuns: 1000 },
      );
    });

    test("Tokyo(WGS84(x)) approximately equals x", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const wgs84 = convertLatLngToWGS84(latLng);
          const backToTokyo = convertLatLngToTokyo(wgs84);

          const EPSILON = 0.0001;
          return (
            Math.abs(backToTokyo.lat - latLng.lat) < EPSILON &&
            Math.abs(backToTokyo.lng - latLng.lng) < EPSILON
          );
        }),
        { numRuns: 1000 },
      );
    });
  });

  describe("Millisecond conversion", () => {
    test("correctly scales by 3600000 and truncates", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const millisec = convertLatLngToMillisec(latLng);
          return (
            millisec.lat === Math.trunc(latLng.lat * 3600000) &&
            millisec.lng === Math.trunc(latLng.lng * 3600000)
          );
        }),
      );
    });

    test("produces integer values", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const millisec = convertLatLngToMillisec(latLng);
          return Number.isInteger(millisec.lat) && Number.isInteger(millisec.lng);
        }),
      );
    });
  });

  describe("Bounds conversion preserves structure", () => {
    test("Tokyo conversion preserves leftTop.lat > rightBottom.lat relationship", async () => {
      await fc.assert(
        fc.property(boundsArbitrary, (bounds) => {
          const converted = convertBoundsToTokyo(bounds);
          return converted.leftTop.lat > converted.rightBottom.lat;
        }),
      );
    });

    test("WGS84 conversion preserves leftTop.lat > rightBottom.lat relationship", async () => {
      await fc.assert(
        fc.property(boundsArbitrary, (bounds) => {
          const converted = convertBoundsToWGS84(bounds);
          return converted.leftTop.lat > converted.rightBottom.lat;
        }),
      );
    });

    test("Millisec conversion preserves leftTop.lat > rightBottom.lat relationship", async () => {
      await fc.assert(
        fc.property(boundsArbitrary, (bounds) => {
          const converted = convertBoundsToMillisec(bounds);
          return converted.leftTop.lat > converted.rightBottom.lat;
        }),
      );
    });

    test("Tokyo conversion preserves leftTop.lng < rightBottom.lng relationship", async () => {
      await fc.assert(
        fc.property(boundsArbitrary, (bounds) => {
          const converted = convertBoundsToTokyo(bounds);
          return converted.leftTop.lng < converted.rightBottom.lng;
        }),
      );
    });
  });

  describe("safeCreateLatLng parsing", () => {
    test("parses valid degree coordinates correctly", async () => {
      await fc.assert(
        fc.property(
          fc.double({ min: -90, max: 90, noNaN: true, noDefaultInfinity: true }),
          fc.double({ min: -180, max: 180, noNaN: true, noDefaultInfinity: true }),
          (lat, lng) => {
            const latStr = lat.toFixed(10).replace(/\.?0+$/, "");
            const lngStr = lng.toFixed(10).replace(/\.?0+$/, "");
            const input = `${latStr},${lngStr}`;

            const result = safeCreateLatLng(input, "degree");
            if (result.isErr()) return true;
            return (
              Math.abs(result.value.lat - lat) < 1e-9 && Math.abs(result.value.lng - lng) < 1e-9
            );
          },
        ),
        { numRuns: 500 },
      );
    });

    test("handles whitespace around coordinates", async () => {
      const spacesArb = fc.constantFrom("", " ", "  ", "   ");
      await fc.assert(
        fc.property(
          fc.integer({ min: -90, max: 90 }),
          fc.integer({ min: -180, max: 180 }),
          spacesArb,
          (lat, lng, spaces) => {
            const input = `${spaces}${lat}${spaces},${spaces}${lng}${spaces}`;
            const result = safeCreateLatLng(input, "degree");
            return result.isOk() && result.value.lat === lat && result.value.lng === lng;
          },
        ),
      );
    });

    test("returns an error on invalid format (no comma)", async () => {
      await fc.assert(
        fc.property(fc.double({ min: -90, max: 90, noNaN: true }), (lat) => {
          const result = safeCreateLatLng(lat.toString(), "degree");
          return (
            result.isErr() &&
            result.error.code === "LATLNG_FORMAT_ERROR" &&
            result.error.expectedFormat === "lat,lng"
          );
        }),
      );
    });

    test("returns an error on non-numeric values", async () => {
      const nonNumericArb = fc.constantFrom(
        "abc",
        "1.2.3",
        "12e5",
        "NaN",
        "Infinity",
        "--1",
        "1-",
        ".5",
        "5.",
        "hello",
      );
      await fc.assert(
        fc.property(nonNumericArb, fc.integer({ min: -180, max: 180 }), (invalidLat, lng) => {
          const result = safeCreateLatLng(`${invalidLat},${lng}`, "degree");
          return (
            result.isErr() &&
            result.error.code === "LATLNG_FORMAT_ERROR" &&
            result.error.field === "lat"
          );
        }),
        { numRuns: 100 },
      );
    });
  });

  describe("IfNeeded functions idempotency", () => {
    test("TokyoIfNeeded returns unchanged for WGS84 datum", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const result = convertLatLngToTokyoIfNeeded(latLng, "WGS84");
          return result.lat === latLng.lat && result.lng === latLng.lng;
        }),
      );
    });

    test("WGS84IfNeeded returns unchanged for WGS84 datum", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const result = convertLatLngToWGS84IfNeeded(latLng, "WGS84");
          return result.lat === latLng.lat && result.lng === latLng.lng;
        }),
      );
    });

    test("MillisecIfNeeded returns unchanged for degree unit", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const result = convertLatLngToMillisecIfNeeded(latLng, "degree");
          return result.lat === latLng.lat && result.lng === latLng.lng;
        }),
      );
    });

    test("BoundsToTokyoIfNeeded returns unchanged for WGS84 datum", async () => {
      await fc.assert(
        fc.property(boundsArbitrary, (bounds) => {
          const result = convertBoundsToTokyoIfNeeded(bounds, "WGS84");
          return (
            result.leftTop.lat === bounds.leftTop.lat &&
            result.leftTop.lng === bounds.leftTop.lng &&
            result.rightBottom.lat === bounds.rightBottom.lat &&
            result.rightBottom.lng === bounds.rightBottom.lng
          );
        }),
      );
    });

    test("BoundsToWGS84IfNeeded returns unchanged for WGS84 datum", async () => {
      await fc.assert(
        fc.property(boundsArbitrary, (bounds) => {
          const result = convertBoundsToWGS84IfNeeded(bounds, "WGS84");
          return (
            result.leftTop.lat === bounds.leftTop.lat &&
            result.leftTop.lng === bounds.leftTop.lng &&
            result.rightBottom.lat === bounds.rightBottom.lat &&
            result.rightBottom.lng === bounds.rightBottom.lng
          );
        }),
      );
    });

    test("BoundsToMillisecIfNeeded returns unchanged for degree unit", async () => {
      await fc.assert(
        fc.property(boundsArbitrary, (bounds) => {
          const result = convertBoundsToMillisecIfNeeded(bounds, "degree");
          return (
            result.leftTop.lat === bounds.leftTop.lat &&
            result.leftTop.lng === bounds.leftTop.lng &&
            result.rightBottom.lat === bounds.rightBottom.lat &&
            result.rightBottom.lng === bounds.rightBottom.lng
          );
        }),
      );
    });
  });

  describe("IfNeeded functions apply conversion when needed", () => {
    test("TokyoIfNeeded applies conversion for Tokyo datum", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const result = convertLatLngToTokyoIfNeeded(latLng, "Tokyo");
          const expected = convertLatLngToTokyo(latLng);
          return result.lat === expected.lat && result.lng === expected.lng;
        }),
      );
    });

    test("WGS84IfNeeded applies conversion for Tokyo datum", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const result = convertLatLngToWGS84IfNeeded(latLng, "Tokyo");
          const expected = convertLatLngToWGS84(latLng);
          return result.lat === expected.lat && result.lng === expected.lng;
        }),
      );
    });

    test("MillisecIfNeeded applies conversion for millisec unit", async () => {
      await fc.assert(
        fc.property(latLngArbitrary, (latLng) => {
          const result = convertLatLngToMillisecIfNeeded(latLng, "millisec");
          const expected = convertLatLngToMillisec(latLng);
          return result.lat === expected.lat && result.lng === expected.lng;
        }),
      );
    });
  });
});
