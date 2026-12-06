import { formatLatLngError, formatMeshcodeError } from "../messages";

describe("error messages", () => {
  describe("formatMeshcodeError", () => {
    test("formats MESHCODE_INVALID", () => {
      expect(
        formatMeshcodeError({
          code: "MESHCODE_INVALID",
          meshcode: "invalid",
          reason: "wrong length",
        }),
      ).toBe('Invalid mesh code "invalid": wrong length');
    });

    test("formats MESHCODE_PARSE_FAILED", () => {
      expect(
        formatMeshcodeError({
          code: "MESHCODE_PARSE_FAILED",
          input: "abc,def",
          separator: ",",
        }),
      ).toBe('Could not parse "abc,def" using separator ","');
    });
  });

  describe("formatLatLngError", () => {
    test("formats LATLNG_INVALID for lat", () => {
      expect(
        formatLatLngError({
          code: "LATLNG_INVALID",
          field: "lat",
          value: 95,
          reason: "out of bounds",
        }),
      ).toBe("Invalid latitude: 95 is out of range");
    });

    test("formats LATLNG_INVALID for lng", () => {
      expect(
        formatLatLngError({
          code: "LATLNG_INVALID",
          field: "lng",
          value: 200,
          reason: "out of bounds",
        }),
      ).toBe("Invalid longitude: 200 is out of range");
    });

    test("formats LATLNG_PARSE_FAILED", () => {
      expect(
        formatLatLngError({
          code: "LATLNG_PARSE_FAILED",
          input: "",
          reason: "Empty input",
        }),
      ).toBe("Could not parse coordinates: Empty input");
    });

    test("formats LATLNG_FORMAT_ERROR", () => {
      expect(
        formatLatLngError({
          code: "LATLNG_FORMAT_ERROR",
          field: "lat",
          value: "abc",
          expectedFormat: "number",
        }),
      ).toBe('Invalid format for lat: expected number, got "abc"');
    });
  });
});
