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

test("Should return a format error when the coordinate string is invalid", () => {
  const testcases = [
    { latLng: "1", field: "latLng", value: "1", expectedFormat: "lat,lng" },
    { latLng: "a,135", field: "lat", value: "a", expectedFormat: "number" },
    { latLng: "35,b", field: "lng", value: "b", expectedFormat: "number" },
  ];

  for (const testcase of testcases) {
    const result = safeCreateLatLng(testcase.latLng, "degree");
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error).toEqual({
        code: "LATLNG_FORMAT_ERROR",
        field: testcase.field,
        value: testcase.value,
        expectedFormat: testcase.expectedFormat,
      });
    }
  }
});

const latLngStringDegree = "35,139";
const latLngStringMellisec = "126000000,500400000";
test("Should return degree LatLng", () => {
  const result = safeCreateLatLng(latLngStringDegree, "degree");
  expect(result.isOk()).toBe(true);
  if (result.isOk()) {
    expect(result.value).toEqual({ lat: 35, lng: 139 });
  }
});

test("Should convert to degree LatLng", () => {
  const result = safeCreateLatLng(latLngStringMellisec, "millisec");
  expect(result.isOk()).toBe(true);
  if (result.isOk()) {
    expect(result.value).toEqual({ lat: 35, lng: 139 });
  }
});

const latLngDgree = { lat: 35, lng: 139 };
test("Should convert to WGS84 LatLng", () => {
  expect(convertLatLngToWGS84(latLngDgree)).toEqual({
    lat: 35.003285946000005,
    lng: 138.996885693,
  });
});
test("Should convert to Tokyo LatLng", () => {
  expect(convertLatLngToTokyo(latLngDgree)).toEqual({
    lat: 34.996713705,
    lng: 139.00311441,
  });
});

const boundsDegree = {
  leftTop: { lat: 36, lng: 139 },
  rightBottom: { lat: 35, lng: 140 },
};
test("Should convert to WGS84 Bounds", () => {
  expect(convertBoundsToWGS84(boundsDegree)).toEqual({
    leftTop: { lat: 36.003178996, lng: 138.996839655 },
    rightBottom: { lat: 35.00330341, lng: 139.99680265 },
  });
});

test("Should convert to Tokyo Bounds", () => {
  expect(convertBoundsToTokyo(boundsDegree)).toEqual({
    leftTop: { lat: 35.996820666, lng: 139.003160457 },
    rightBottom: { lat: 34.996696238, lng: 140.00319745899998 },
  });
});

test("Should convert LatLng to millisec", () => {
  expect(convertLatLngToMillisec({ lat: 35, lng: 139 })).toEqual({
    lat: 126000000,
    lng: 500400000,
  });
});

test("Should convert bounds to millisec", () => {
  expect(convertBoundsToMillisec(boundsDegree)).toEqual({
    leftTop: { lat: 129600000, lng: 500400000 },
    rightBottom: { lat: 126000000, lng: 504000000 },
  });
});

test("Should convert bounds to WGS84 if needed", () => {
  expect(convertBoundsToWGS84IfNeeded(boundsDegree, "Tokyo")).toEqual(
    convertBoundsToWGS84(boundsDegree),
  );
  expect(convertBoundsToWGS84IfNeeded(boundsDegree, "WGS84")).toEqual(boundsDegree);
});

test("Should convert bounds to Tokyo if needed", () => {
  expect(convertBoundsToTokyoIfNeeded(boundsDegree, "Tokyo")).toEqual(
    convertBoundsToTokyo(boundsDegree),
  );
  expect(convertBoundsToTokyoIfNeeded(boundsDegree, "WGS84")).toEqual(boundsDegree);
});

const latLng = { lat: 35, lng: 139 };

test("Should convert LatLng to Tokyo if needed", () => {
  expect(convertLatLngToTokyoIfNeeded(latLng, "Tokyo")).toEqual(convertLatLngToTokyo(latLng));

  expect(convertLatLngToTokyoIfNeeded(latLng, "WGS84")).toEqual(latLng);
});

test("Should convert LatLng to WGS84 if needed", () => {
  expect(convertLatLngToWGS84IfNeeded(latLng, "Tokyo")).toEqual(convertLatLngToWGS84(latLng));

  expect(convertLatLngToWGS84IfNeeded(latLng, "WGS84")).toEqual(latLng);
});

test("Should convert LatLng to millisec if needed", () => {
  expect(convertLatLngToMillisecIfNeeded(latLng, "millisec")).toEqual(
    convertLatLngToMillisec(latLng),
  );

  expect(convertLatLngToMillisecIfNeeded(latLng, "degree")).toEqual(latLng);
});

test("Should convert bounds to millisec if needed", () => {
  expect(convertBoundsToMillisecIfNeeded(boundsDegree, "millisec")).toEqual(
    convertBoundsToMillisec(boundsDegree),
  );

  expect(convertBoundsToMillisecIfNeeded(boundsDegree, "degree")).toEqual(boundsDegree);
});

test("Should parse negative latitude (southern hemisphere)", () => {
  const result = safeCreateLatLng("-33.8688,151.2093", "degree");
  expect(result.isOk()).toBe(true);
  if (result.isOk()) {
    expect(result.value).toEqual({ lat: -33.8688, lng: 151.2093 });
  }
});

test("Should parse negative longitude (western hemisphere)", () => {
  const result = safeCreateLatLng("40.7128,-74.006", "degree");
  expect(result.isOk()).toBe(true);
  if (result.isOk()) {
    expect(result.value).toEqual({ lat: 40.7128, lng: -74.006 });
  }
});

test("Should parse both negative coordinates", () => {
  const result = safeCreateLatLng("-23.5505,-46.6333", "degree");
  expect(result.isOk()).toBe(true);
  if (result.isOk()) {
    expect(result.value).toEqual({ lat: -23.5505, lng: -46.6333 });
  }
});

test("Should parse zero and decimal coordinates with whitespace", () => {
  const zero = safeCreateLatLng(" 0 , 0.5 ", "degree");
  expect(zero.isOk()).toBe(true);
  if (zero.isOk()) expect(zero.value).toEqual({ lat: 0, lng: 0.5 });
  const decimal = safeCreateLatLng("-0.25,10.05", "degree");
  expect(decimal.isOk()).toBe(true);
  if (decimal.isOk()) expect(decimal.value).toEqual({ lat: -0.25, lng: 10.05 });
});

test("Should reject invalid number patterns", () => {
  const cases: Array<[string, string, string, string]> = [
    ["01,139", "lat", "01", "number"],
    ["35,01", "lng", "01", "number"],
    ["35.,139", "lat", "35.", "number"],
    ["35,139.", "lng", "139.", "number"],
    ["35abc,139", "lat", "35abc", "number"],
    ["abc35,139", "lat", "abc35", "number"],
    ["35,139,1", "latLng", "35,139,1", "lat,lng"],
  ];
  for (const [input, field, value, expectedFormat] of cases) {
    const result = safeCreateLatLng(input, "degree");
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error).toEqual({
        code: "LATLNG_FORMAT_ERROR",
        field,
        value,
        expectedFormat,
      });
    }
  }
});

describe("safeCreateLatLng", () => {
  test("returns ok with degree LatLng", () => {
    const res = safeCreateLatLng(" 35.6762 , 139.6503 ", "degree");
    expect(res.isOk()).toBe(true);
    if (res.isOk()) {
      expect(res.value).toEqual({ lat: 35.6762, lng: 139.6503 });
    }
  });

  test("returns ok with millisec LatLng", () => {
    const res = safeCreateLatLng("126000000,500400000", "millisec");
    expect(res.isOk()).toBe(true);
    if (res.isOk()) {
      expect(res.value).toEqual({ lat: 35, lng: 139 });
    }
  });

  test("returns LATLNG_FORMAT_ERROR when comma count is invalid", () => {
    const res1 = safeCreateLatLng("35.6762", "degree");
    expect(res1.isErr()).toBe(true);
    if (res1.isErr()) {
      expect(res1.error).toEqual({
        code: "LATLNG_FORMAT_ERROR",
        field: "latLng",
        value: "35.6762",
        expectedFormat: "lat,lng",
      });
    }

    const res2 = safeCreateLatLng("35,139,0", "degree");
    expect(res2.isErr()).toBe(true);
    if (res2.isErr()) {
      expect(res2.error).toEqual({
        code: "LATLNG_FORMAT_ERROR",
        field: "latLng",
        value: "35,139,0",
        expectedFormat: "lat,lng",
      });
    }
  });

  test("returns LATLNG_FORMAT_ERROR for non-numeric lat", () => {
    const res = safeCreateLatLng(" abc , 139 ", "degree");
    expect(res.isErr()).toBe(true);
    if (res.isErr()) {
      expect(res.error).toEqual({
        code: "LATLNG_FORMAT_ERROR",
        field: "lat",
        value: "abc",
        expectedFormat: "number",
      });
    }
  });

  test("returns LATLNG_FORMAT_ERROR for non-numeric lng", () => {
    const res = safeCreateLatLng(" 35 , xyz ", "degree");
    expect(res.isErr()).toBe(true);
    if (res.isErr()) {
      expect(res.error).toEqual({
        code: "LATLNG_FORMAT_ERROR",
        field: "lng",
        value: "xyz",
        expectedFormat: "number",
      });
    }
  });
});
