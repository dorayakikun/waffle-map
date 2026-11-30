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

  test("should display mesh grid when enabled", async ({ waffleMap }) => {
    await waffleMap.toggleMeshGrid();
    const grid = waffleMap.getMeshGrid();
    await expect(grid).toHaveCount(1);
    expect(Number(await grid.getAttribute("data-cells"))).toBeGreaterThan(0);
  });

  test("should remove mesh grid when disabled", async ({ waffleMap }) => {
    await waffleMap.toggleMeshGrid();
    await waffleMap.toggleMeshGrid();
    await expect(waffleMap.getMeshGrid()).toHaveCount(0);
  });
});
