import { expect, test } from "../fixtures/test-fixtures";

test.describe("Mesh Grid Toggle", () => {
  test.beforeEach(async ({ waffleMap }) => {
    await waffleMap.goto();
    await waffleMap.expandAccordion("mesh");
    await waffleMap.page.waitForTimeout(500);
  });

  test("should be disabled by default", async ({ waffleMap }) => {
    await expect(waffleMap.meshGridToggle).toHaveAttribute(
      "data-state",
      "unchecked",
    );
  });

  test("should enable mesh grid on toggle", async ({ waffleMap }) => {
    await waffleMap.toggleMeshGrid();
    await expect(waffleMap.meshGridToggle).toHaveAttribute(
      "data-state",
      "checked",
    );
  });

  test("should disable mesh grid on second toggle", async ({ waffleMap }) => {
    await waffleMap.toggleMeshGrid();
    await waffleMap.toggleMeshGrid();
    await expect(waffleMap.meshGridToggle).toHaveAttribute(
      "data-state",
      "unchecked",
    );
  });

  test("should display mesh grid canvas below overlay pane when enabled", async ({
    waffleMap,
  }) => {
    await waffleMap.toggleMeshGrid();

    const canvas = waffleMap.getMeshGridCanvas();
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute("data-cell-count", "441");
    await expect(canvas).toHaveAttribute("data-show-labels", "true");

    const zOrder = await waffleMap.page.evaluate(() => {
      const gridCanvas = document.querySelector<HTMLCanvasElement>(
        "canvas.leaflet-mesh-grid-layer",
      );
      const gridPane = gridCanvas?.closest<HTMLElement>(".leaflet-pane");
      const overlayPane = document.querySelector<HTMLElement>(".leaflet-overlay-pane");
      return {
        gridZ: gridPane ? Number(getComputedStyle(gridPane).zIndex) : null,
        overlayZ: overlayPane ? Number(getComputedStyle(overlayPane).zIndex) : null,
      };
    });
    expect(zOrder.gridZ).not.toBeNull();
    expect(zOrder.overlayZ).not.toBeNull();
    expect(zOrder.gridZ as number).toBeLessThan(zOrder.overlayZ as number);
  });

  test("should fall back to SVG rectangles when localStorage flag is set to svg", async ({
    waffleMap,
  }) => {
    await waffleMap.page.evaluate(() => {
      window.localStorage.setItem("waffle-map:mesh-grid-renderer", "svg");
    });
    await waffleMap.page.reload();
    await waffleMap.mapContainer.waitFor({ state: "visible" });
    await waffleMap.expandAccordion("mesh");
    await waffleMap.toggleMeshGrid();

    await expect(waffleMap.getMeshGridCanvas()).toHaveCount(0);
    await expect(waffleMap.getMeshRectangles()).toHaveCount(441);
    await expect(waffleMap.getMeshRectangles().nth(220)).toBeVisible();
  });
});
