import { createHash } from "node:crypto";
import { renderOgSvg } from "../../og/renderOgSvg";
import { generateMeshcodesUrl, parseMeshcodesFromUrl } from "../../utils/meshcodeUrl";
import type { Mesh } from "../calculateMesh";
import {
  convertBoundsToMillisec,
  convertBoundsToTokyo,
  convertBoundsToWGS84,
  convertBoundsToWGS84IfNeeded,
  convertLatLngToMillisec,
  convertLatLngToTokyo,
  convertLatLngToWGS84,
  createLatLng,
  safeCreateLatLng,
} from "../convertLatLng";

const sampleMeshes: Mesh[] = [
  {
    code: "5339",
    center: { lat: 35.66666666666667, lng: 139.5 },
    bounds: {
      leftTop: { lat: 36, lng: 139 },
      rightBottom: { lat: 35.333333333333336, lng: 140 },
    },
  },
  {
    code: "5340",
    center: { lat: 35.66666666666667, lng: 140.5 },
    bounds: {
      leftTop: { lat: 36, lng: 140 },
      rightBottom: { lat: 35.333333333333336, lng: 141 },
    },
  },
];

describe("geodetic and unit conversion", () => {
  test("locks degree, millisec, Tokyo, and WGS84 conversions", () => {
    expect(createLatLng("35.5,139.25", "degree")).toEqual({ lat: 35.5, lng: 139.25 });
    expect(createLatLng("0,0", "millisec")).toEqual({ lat: 0, lng: 0 });
    expect(convertLatLngToMillisec({ lat: -1.5, lng: 0.5 })).toEqual({
      lat: -5400000,
      lng: 1800000,
    });
    expect(convertLatLngToTokyo({ lat: 0, lng: 0 })).toEqual({
      lat: -0.004602017,
      lng: -0.010041046,
    });
    expect(convertLatLngToWGS84({ lat: 0, lng: 0 })).toEqual({
      lat: 0.0046017,
      lng: 0.01004,
    });
    const bounds = {
      leftTop: { lat: 36, lng: 139 },
      rightBottom: { lat: 35.333333333333336, lng: 140 },
    };
    expect(convertBoundsToWGS84IfNeeded(bounds, "WGS84")).toBe(bounds);
    expect(convertBoundsToWGS84IfNeeded(bounds, "Tokyo")).toEqual(convertBoundsToWGS84(bounds));
    expect(convertBoundsToTokyo(bounds).leftTop.lat).toBeCloseTo(35.996820666, 9);
    expect(convertBoundsToMillisec(bounds)).toEqual({
      leftTop: { lat: 129600000, lng: 500400000 },
      rightBottom: { lat: 127200000, lng: 504000000 },
    });
    expect(safeCreateLatLng("-35.5,139", "degree").isOk()).toBe(true);
    expect(safeCreateLatLng("35", "degree").isErr()).toBe(true);
  });
});

describe("mesh code URLs", () => {
  test("locks parse and generate for both separators and empty routes", () => {
    expect(parseMeshcodesFromUrl("/5339-35-97,5339-35-98/")).toEqual({
      meshcodes: ["5339-35-97", "5339-35-98"],
      separator: ",",
    });
    expect(parseMeshcodesFromUrl("/5339-35-97.5339-35-98/")).toEqual({
      meshcodes: ["5339-35-97", "5339-35-98"],
      separator: ".",
    });
    expect(parseMeshcodesFromUrl("/")).toEqual({ meshcodes: [], separator: "." });
    expect(parseMeshcodesFromUrl("/5339-35-97,,5339-35-98/")).toEqual({
      meshcodes: ["5339-35-97", "5339-35-98"],
      separator: ",",
    });
    expect(generateMeshcodesUrl(["5339-35-97", "5339-35-98"], ",")).toBe("/5339-35-97,5339-35-98/");
    expect(generateMeshcodesUrl(["5339-35-97", "5339-35-98"], ".")).toBe("/5339-35-97.5339-35-98/");
    expect(generateMeshcodesUrl([], ".")).toBe("/");
  });
});

describe("OGP output", () => {
  test("locks the SVG card for two primary meshes", () => {
    const svg = renderOgSvg({
      meshcodes: ["5339", "5340"],
      meshes: sampleMeshes,
      displayUrl: "waffle-map.netlify.app/5339.5340/",
    });
    expect(svg).toContain('width="1200" height="630"');
    expect(svg).toContain("5339");
    expect(svg).toContain("5340");
    expect(svg).toContain('fill="#4F46E5"');
    expect(svg).toContain("35.6667°N, 140°E");
    expect(createHash("sha256").update(svg).digest("hex")).toBe(
      "2a678889cefdfb0ccbb11219f3279a3069fe28d8d1d105fb569a8b6d3907e932",
    );
  });
});
