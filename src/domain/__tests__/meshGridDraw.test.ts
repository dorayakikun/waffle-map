import { MESH_COLORS } from "../../theme/constants";
import { initializationPromise, type Mesh } from "../calculateMesh";
import { convertBoundsToWGS84 } from "../convertLatLng";
import { buildSquareGridGeometry } from "../meshGrid";
import {
  drawMeshGrid,
  drawSquareMeshGrid,
  layoutMeshCell,
  MESH_FILL_OPACITY,
  MESH_LABEL_FONT_FAMILY,
  MESH_LABEL_FONT_UNITS,
  MESH_LABEL_FONT_WEIGHT,
  MESH_LABEL_STROKE_UNITS,
  MESH_LABEL_VIEWBOX,
  MESH_STROKE_WEIGHT,
  type MeshGridDrawContext,
} from "../meshGridDraw";

const cell: Mesh = {
  code: "5339",
  center: { lat: 1, lng: 3 },
  bounds: {
    leftTop: { lat: 2, lng: 1 },
    rightBottom: { lat: 0, lng: 5 },
  },
};

function projectIdentity(lat: number, lng: number) {
  return { x: lng, y: lat };
}

function recordingContext(withPath = true) {
  const calls: string[] = [];
  const ctx: MeshGridDrawContext = {
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 0,
    globalAlpha: 1,
    lineJoin: "miter",
    lineCap: "butt",
    font: "",
    textAlign: "start",
    textBaseline: "alphabetic",
    fillRect(x, y, width, height) {
      calls.push(`fill ${x},${y},${width},${height} a=${ctx.globalAlpha} style=${ctx.fillStyle}`);
    },
    strokeRect(x, y, width, height) {
      calls.push(
        `stroke ${x},${y},${width},${height} w=${ctx.lineWidth} style=${ctx.strokeStyle} join=${ctx.lineJoin}`,
      );
    },
    strokeText(text, x, y) {
      calls.push(
        `strokeText ${text} ${x},${y} w=${ctx.lineWidth} font=${ctx.font} style=${ctx.strokeStyle}`,
      );
    },
    fillText(text, x, y) {
      calls.push(
        `fillText ${text} ${x},${y} font=${ctx.font} style=${ctx.fillStyle} align=${ctx.textAlign} base=${ctx.textBaseline}`,
      );
    },
    ...(withPath
      ? {
          beginPath() {
            calls.push("beginPath");
          },
          moveTo(x: number, y: number) {
            calls.push(`moveTo ${x},${y}`);
          },
          lineTo(x: number, y: number) {
            calls.push(`lineTo ${x},${y}`);
          },
          stroke() {
            calls.push(
              `strokePath w=${ctx.lineWidth} style=${ctx.strokeStyle} join=${ctx.lineJoin}`,
            );
          },
        }
      : {}),
  };
  return { ctx, calls };
}

beforeAll(async () => {
  expect(await initializationPromise).toBe(true);
});

describe("mesh cell layout", () => {
  test("places the stroke on the projected bounds and scales the label like the SVG viewBox", () => {
    const layout = layoutMeshCell(cell.bounds, cell.code, projectIdentity, true);
    expect(layout).toEqual({
      code: "5339",
      x: 1,
      y: 0,
      width: 4,
      height: 2,
      label: {
        x: 3,
        y: 1,
        fontSize: (MESH_LABEL_FONT_UNITS * Math.min(4, 2)) / MESH_LABEL_VIEWBOX,
        strokeWidth: (MESH_LABEL_STROKE_UNITS * Math.min(4, 2)) / MESH_LABEL_VIEWBOX,
      },
    });
    expect(MESH_STROKE_WEIGHT).toBe(3);
    expect(MESH_LABEL_FONT_UNITS).toBe(12);
    expect(MESH_LABEL_VIEWBOX).toBe(100);
    expect(MESH_LABEL_STROKE_UNITS).toBe(0.5);
    expect(MESH_LABEL_FONT_WEIGHT).toBe(700);
  });

  test("omits the label when labels are hidden", () => {
    expect(layoutMeshCell(cell.bounds, cell.code, projectIdentity, false).label).toBeNull();
  });
});

describe("mesh grid drawing", () => {
  test("strokes each visible cell and paints the label stroke before the fill", () => {
    const { ctx, calls } = recordingContext();
    const drawn = drawMeshGrid(ctx, [cell], projectIdentity, {
      color: MESH_COLORS.grid,
      showLabel: true,
      datum: "WGS84",
      viewportWidth: 10,
      viewportHeight: 10,
    });
    expect(drawn).toBe(1);
    expect(calls).toEqual([
      `fill 1,0,4,2 a=${MESH_FILL_OPACITY} style=${MESH_COLORS.grid}`,
      `stroke 1,0,4,2 w=${MESH_STROKE_WEIGHT} style=${MESH_COLORS.grid} join=round`,
      `strokeText 5339 3,1 w=${(MESH_LABEL_STROKE_UNITS * 2) / MESH_LABEL_VIEWBOX} font=${MESH_LABEL_FONT_WEIGHT} ${(MESH_LABEL_FONT_UNITS * 2) / MESH_LABEL_VIEWBOX}px ${MESH_LABEL_FONT_FAMILY} style=${MESH_COLORS.label.stroke}`,
      `fillText 5339 3,1 font=${MESH_LABEL_FONT_WEIGHT} ${(MESH_LABEL_FONT_UNITS * 2) / MESH_LABEL_VIEWBOX}px ${MESH_LABEL_FONT_FAMILY} style=${MESH_COLORS.grid} align=center base=middle`,
    ]);
  });

  test("skips labels and cells outside the viewport", () => {
    const outside: Mesh = {
      ...cell,
      code: "6449",
      bounds: {
        leftTop: { lat: 40, lng: 40 },
        rightBottom: { lat: 39, lng: 41 },
      },
    };
    const { ctx, calls } = recordingContext();
    const drawn = drawMeshGrid(ctx, [cell, outside], projectIdentity, {
      color: MESH_COLORS.grid,
      showLabel: false,
      datum: "WGS84",
      viewportWidth: 10,
      viewportHeight: 10,
    });
    expect(drawn).toBe(1);
    expect(calls).toEqual([
      `fill 1,0,4,2 a=${MESH_FILL_OPACITY} style=${MESH_COLORS.grid}`,
      `stroke 1,0,4,2 w=${MESH_STROKE_WEIGHT} style=${MESH_COLORS.grid} join=round`,
    ]);
  });

  test("projects Tokyo datum bounds through the same conversion as the SVG layer", () => {
    const seen: Array<[number, number]> = [];
    const { ctx } = recordingContext();
    drawMeshGrid(
      ctx,
      [cell],
      (lat, lng) => {
        seen.push([lat, lng]);
        return { x: lng, y: lat };
      },
      {
        color: MESH_COLORS.grid,
        showLabel: false,
        datum: "Tokyo",
        viewportWidth: 1000,
        viewportHeight: 1000,
      },
    );
    const converted = convertBoundsToWGS84(cell.bounds);
    expect(seen).toEqual([
      [converted.leftTop.lat, converted.leftTop.lng],
      [converted.rightBottom.lat, converted.rightBottom.lng],
    ]);
  });

  test("batches WGS84 fills and grid lines in drawSquareMeshGrid", () => {
    const grid = buildSquareGridGeometry(35.66666666666667, 139.5, 6, 1);
    const { ctx, calls } = recordingContext(true);
    const drawn = drawSquareMeshGrid(
      ctx,
      grid,
      (lat, lng) => ({ x: (lng - 138) * 100, y: (37 - lat) * 100 }),
      {
        color: MESH_COLORS.grid,
        showLabel: true,
        datum: "WGS84",
        viewportWidth: 500,
        viewportHeight: 500,
      },
    );
    expect(drawn).toBe(9);
    expect(calls.filter((entry) => entry.startsWith("fill "))).toHaveLength(1);
    expect(calls.filter((entry) => entry.startsWith("strokePath "))).toHaveLength(1);
    expect(calls.filter((entry) => entry.startsWith("strokeText "))).toHaveLength(9);
    expect(calls.filter((entry) => entry.startsWith("fillText "))).toHaveLength(9);
    expect(calls.some((entry) => entry.startsWith("strokeText 5339 "))).toBe(true);
  });

  test("clips offscreen cells and supports Tokyo datum in drawSquareMeshGrid", () => {
    const grid = buildSquareGridGeometry(35.66666666666667, 139.5, 6, 2);
    const { ctx: wgsCtx } = recordingContext(false);
    const visible = drawSquareMeshGrid(
      wgsCtx,
      grid,
      (lat, lng) => ({ x: (lng - 139) * 100, y: (36 - lat) * 100 }),
      {
        color: MESH_COLORS.grid,
        showLabel: false,
        datum: "WGS84",
        viewportWidth: 90,
        viewportHeight: 60,
      },
    );
    expect(visible).toBeGreaterThan(0);
    expect(visible).toBeLessThan(25);

    const { ctx: tokyoCtx, calls: tokyoCalls } = recordingContext(true);
    const tokyoDrawn = drawSquareMeshGrid(
      tokyoCtx,
      grid,
      (lat, lng) => ({ x: (lng - 137) * 100, y: (38 - lat) * 100 }),
      {
        color: MESH_COLORS.grid,
        showLabel: true,
        datum: "Tokyo",
        viewportWidth: 1000,
        viewportHeight: 1000,
      },
    );
    expect(tokyoDrawn).toBe(25);
    expect(tokyoCalls.some((entry) => entry.startsWith("strokeText 5339 "))).toBe(true);
  });
});
