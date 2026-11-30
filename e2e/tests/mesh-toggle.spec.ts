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

  test("should display mesh rectangles when enabled", async ({ waffleMap }) => {
    await waffleMap.toggleMeshGrid();
    await waffleMap.page.waitForTimeout(500);

    const canvas = waffleMap.getMeshGridCanvas();
    if ((await canvas.count()) > 0) {
      await expect(canvas).toHaveAttribute("data-cell-count", "441");
      await expect(canvas).toHaveAttribute("data-show-labels", "true");
      return;
    }

    const meshes = waffleMap.getMeshRectangles();
    expect(await meshes.count()).toBeGreaterThan(0);
  });
});
