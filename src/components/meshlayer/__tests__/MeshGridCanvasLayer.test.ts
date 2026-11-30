import * as L from "leaflet";
import { initializationPromise } from "../../../domain/calculateMesh";
import { buildSquareGridGeometry } from "../../../domain/meshGrid";
import { MESH_COLORS } from "../../../theme/constants";
import {
  MESH_GRID_CANVAS_CLASS,
  MESH_GRID_PANE,
  MeshGridCanvasLayer,
} from "../MeshGridCanvasLayer";

function createMockContext() {
  let fillRectCount = 0;
  let clearRectCount = 0;
  const ctx = {
    strokeStyle: "",
    fillStyle: "",
    lineWidth: 0,
    globalAlpha: 1,
    lineJoin: "round",
    lineCap: "round",
    font: "",
    textAlign: "center",
    textBaseline: "middle",
    setTransform: vi.fn(),
    clearRect: vi.fn(() => {
      clearRectCount += 1;
    }),
    fillRect: vi.fn(() => {
      fillRectCount += 1;
    }),
    strokeRect: vi.fn(),
    strokeText: vi.fn(),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  };
  return {
    ctx,
    getFillRectCount: () => fillRectCount,
    getClearRectCount: () => clearRectCount,
  };
}

function createFakeMap() {
  const panes = new Map<string, HTMLElement>();
  const overlayPane = document.createElement("div");
  overlayPane.style.zIndex = "400";
  panes.set("overlayPane", overlayPane);

  let center = L.latLng(36, 139.5);
  let zoom = 6;
  let layerOffset = L.point(0, 0);
  const size = L.point(800, 600);
  const listeners = new Map<string, Set<L.LeafletEventHandlerFn>>();

  const map = {
    getPane: (name: string) => panes.get(name),
    createPane: (name: string) => {
      const el = document.createElement("div");
      el.className = `leaflet-pane leaflet-${name}`;
      panes.set(name, el);
      return el;
    },
    getSize: () => size.clone(),
    getCenter: () => center,
    getZoom: () => zoom,
    getZoomScale: (toZoom: number, fromZoom: number) => 2 ** (toZoom - fromZoom),
    project: (latlng: L.LatLngExpression, z: number) => {
      const ll = L.latLng(latlng);
      const scale = 2 ** z;
      return L.point(ll.lng * scale, -ll.lat * scale);
    },
    _getNewPixelOrigin: () => L.point(0, 0),
    containerPointToLayerPoint: (pt: L.PointExpression) => {
      const p = L.point(pt);
      return p.add(layerOffset);
    },
    latLngToContainerPoint: (latlng: L.LatLngExpression) => {
      const ll = L.latLng(latlng);
      return L.point((ll.lng - center.lng) * 100 + 400, (center.lat - ll.lat) * 100 + 300);
    },
    on(events: Record<string, L.LeafletEventHandlerFn>) {
      for (const [name, fn] of Object.entries(events)) {
        const set = listeners.get(name) ?? new Set();
        set.add(fn);
        listeners.set(name, set);
      }
      return this;
    },
    off(events: Record<string, L.LeafletEventHandlerFn>) {
      for (const [name, fn] of Object.entries(events)) {
        listeners.get(name)?.delete(fn);
      }
      return this;
    },
    addLayer(layer: L.Layer) {
      (layer as unknown as { _map: L.Map })._map = map;
      layer.onAdd(map);
      if (layer.getEvents) {
        map.on(layer.getEvents());
      }
      return map;
    },
    removeLayer(layer: L.Layer) {
      if (layer.getEvents) {
        map.off(layer.getEvents());
      }
      layer.onRemove(map);
      (layer as unknown as { _map: L.Map | null })._map = null;
      return map;
    },
  } as unknown as L.Map;

  const fire = (name: string, payload?: Partial<L.ZoomAnimEvent>) => {
    for (const fn of listeners.get(name) ?? []) {
      fn({ type: name, target: map, ...payload } as L.LeafletEvent);
    }
  };

  return {
    map,
    panes,
    fire,
    setView(nextCenter: L.LatLng, nextZoom: number) {
      center = nextCenter;
      zoom = nextZoom;
    },
    setLayerOffset(nextOffset: L.Point) {
      layerOffset = nextOffset;
    },
  };
}

beforeAll(async () => {
  expect(await initializationPromise).toBe(true);
});

describe("MeshGridCanvasLayer", () => {
  let mockContext: ReturnType<typeof createMockContext>;

  beforeEach(() => {
    mockContext = createMockContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      mockContext.ctx as unknown as CanvasRenderingContext2D,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("mounts canvas into meshGridPane below overlayPane with overscan padding", () => {
    const { map, panes } = createFakeMap();
    const grid = buildSquareGridGeometry(36.01357, 139.49891, 6, 10);
    const layer = new MeshGridCanvasLayer({
      grid,
      datum: "WGS84",
      showLabel: true,
      color: MESH_COLORS.grid,
    });

    layer.addTo(map);

    const meshPane = panes.get(MESH_GRID_PANE);
    const overlayPane = panes.get("overlayPane");
    expect(meshPane).toBeDefined();
    expect(Number(meshPane?.style.zIndex)).toBeLessThan(Number(overlayPane?.style.zIndex));

    const canvas = meshPane?.querySelector(`canvas.${MESH_GRID_CANVAS_CLASS}`) as HTMLCanvasElement;
    expect(canvas).not.toBeNull();
    expect(canvas.dataset.cellCount).toBe("441");
    expect(canvas.dataset.showLabels).toBe("true");
    expect(Number.parseInt(canvas.style.width, 10)).toBeGreaterThan(800);
    expect(Number.parseInt(canvas.style.height, 10)).toBeGreaterThan(600);

    layer.remove();
    expect(meshPane?.querySelector(`canvas.${MESH_GRID_CANVAS_CLASS}`)).toBeNull();
  });

  test("avoids redraw during small drag inside overscan and redraws when edge reaches viewport", () => {
    const { map, fire, setLayerOffset } = createFakeMap();
    const grid = buildSquareGridGeometry(36.01357, 139.49891, 6, 10);
    const layer = new MeshGridCanvasLayer({
      grid,
      datum: "WGS84",
      showLabel: true,
      color: MESH_COLORS.grid,
    });
    layer.addTo(map);
    const initialDraws = mockContext.getClearRectCount();

    setLayerOffset(L.point(50, 40));
    fire("move");
    expect(mockContext.getClearRectCount()).toBe(initialDraws);

    setLayerOffset(L.point(250, 40));
    fire("move");
    expect(mockContext.getClearRectCount()).toBe(initialDraws + 1);
  });

  test("clears animatingZoom on zoomend so datum updates with showLabel=false are not dropped, and deduplicates moveend", () => {
    const { map, panes, fire, setView } = createFakeMap();
    const grid = buildSquareGridGeometry(36.01357, 139.49891, 6, 10);
    const layer = new MeshGridCanvasLayer({
      grid,
      datum: "WGS84",
      showLabel: true,
      color: MESH_COLORS.grid,
    });
    layer.addTo(map);
    const canvas = panes
      .get(MESH_GRID_PANE)
      ?.querySelector(`canvas.${MESH_GRID_CANVAS_CLASS}`) as HTMLCanvasElement;

    fire("zoomstart");
    expect(canvas.dataset.showLabels).toBe("false");
    const drawsAfterZoomStart = mockContext.getClearRectCount();

    layer.setDrawInput({
      grid,
      datum: "WGS84",
      showLabel: false,
      color: MESH_COLORS.grid,
    });
    expect(mockContext.getClearRectCount()).toBe(drawsAfterZoomStart);

    setView(L.latLng(36, 139.5), 7);
    fire("zoomend");
    const drawsAfterZoomEnd = mockContext.getClearRectCount();
    expect(drawsAfterZoomEnd).toBe(drawsAfterZoomStart + 1);

    fire("moveend");
    expect(mockContext.getClearRectCount()).toBe(drawsAfterZoomEnd);

    layer.setDrawInput({
      grid,
      datum: "Tokyo",
      showLabel: false,
      color: MESH_COLORS.grid,
    });
    expect(mockContext.getClearRectCount()).toBe(drawsAfterZoomEnd + 1);
  });
});
