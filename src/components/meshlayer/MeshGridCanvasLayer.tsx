import { createLayerComponent, type LayerProps } from "@react-leaflet/core";
import * as L from "leaflet";
import type { SquareMeshGrid } from "../../domain/meshGrid";
import { drawSquareMeshGrid } from "../../domain/meshGridDraw";

export const MESH_GRID_CANVAS_CLASS = "leaflet-mesh-grid-layer";
export const MESH_GRID_PANE = "meshGridPane";

const CANVAS_PADDING = 0.2;

export type MeshGridCanvasProps = {
  grid: SquareMeshGrid;
  datum: string;
  showLabel: boolean;
  color: string;
} & LayerProps;

type DrawInput = {
  grid: SquareMeshGrid;
  datum: string;
  showLabel: boolean;
  color: string;
};

type ZoomMap = L.Map & {
  _getNewPixelOrigin(center: L.LatLngExpression, zoom?: number): L.Point;
};

function getDevicePixelRatio(): number {
  if (typeof window !== "undefined" && typeof window.devicePixelRatio === "number") {
    return Math.min(Math.max(window.devicePixelRatio, 1), 2);
  }
  return L.Browser.retina ? 2 : 1;
}

export class MeshGridCanvasLayer extends L.Layer {
  private canvas: HTMLCanvasElement | null = null;
  private input: DrawInput;
  private animatingZoom = false;
  private drawnCenter: L.LatLng | null = null;
  private drawnZoom = 0;
  private drawnPadX = 0;
  private drawnPadY = 0;
  private drawnCanvasTopLeft: L.Point | null = null;
  private drawnCanvasWidth = 0;
  private drawnCanvasHeight = 0;
  private drawnRatio = 0;
  private drawnGrid: SquareMeshGrid | null = null;
  private drawnDatum = "";
  private drawnColor = "";
  private drawnShowLabel: boolean | null = null;

  constructor(input: DrawInput) {
    super();
    this.input = input;
  }

  setDrawInput(input: DrawInput): void {
    this.input = input;
    if (this.animatingZoom) {
      return;
    }
    this.reset(false);
  }

  override onAdd(map: L.Map): this {
    const canvas = document.createElement("canvas");
    canvas.className = `${MESH_GRID_CANVAS_CLASS} leaflet-zoom-animated`;
    canvas.style.pointerEvents = "none";
    this.canvas = canvas;
    let pane = map.getPane(MESH_GRID_PANE);
    if (!pane) {
      pane = map.createPane(MESH_GRID_PANE);
      pane.style.zIndex = "350";
      pane.style.pointerEvents = "none";
    }
    pane.appendChild(canvas);
    this.reset(true);
    return this;
  }

  override onRemove(): this {
    this.canvas?.remove();
    this.canvas = null;
    this.drawnCenter = null;
    this.drawnCanvasTopLeft = null;
    this.drawnGrid = null;
    this.drawnShowLabel = null;
    this.animatingZoom = false;
    return this;
  }

  override getEvents(): { [name: string]: L.LeafletEventHandlerFn } {
    return {
      viewreset: this.onViewReset,
      resize: this.onResize,
      move: this.onMove,
      moveend: this.onMoveEnd,
      zoomstart: this.onZoomStart,
      zoomanim: this.onAnimZoom,
      zoomend: this.onZoomEnd,
    };
  }

  private readonly onViewReset = (): void => {
    this.reset(true);
  };

  private readonly onResize = (): void => {
    this.reset(true);
  };

  private readonly onMove = (): void => {
    if (this.animatingZoom) {
      return;
    }
    const map = this._map;
    const topLeft = this.drawnCanvasTopLeft;
    if (!map || !topLeft) {
      return;
    }
    const size = map.getSize();
    const viewTopLeft = map.containerPointToLayerPoint([0, 0]);
    if (
      viewTopLeft.x < topLeft.x ||
      viewTopLeft.y < topLeft.y ||
      viewTopLeft.x + size.x > topLeft.x + this.drawnCanvasWidth ||
      viewTopLeft.y + size.y > topLeft.y + this.drawnCanvasHeight
    ) {
      this.reset(true);
    }
  };

  private readonly onMoveEnd = (): void => {
    if (this.animatingZoom) {
      return;
    }
    this.reset(false);
  };

  private readonly onZoomStart = (): void => {
    this.animatingZoom = true;
    this.reset(true);
  };

  private readonly onZoomEnd = (): void => {
    this.animatingZoom = false;
    this.reset(true);
  };

  private readonly onAnimZoom = (event: L.LeafletEvent): void => {
    const map = this._map;
    const canvas = this.canvas;
    if (!map || !canvas || !this.drawnCenter) {
      return;
    }
    const zoomEvent = event as L.ZoomAnimEvent;
    const scale = map.getZoomScale(zoomEvent.zoom, this.drawnZoom);
    const viewHalf = map.getSize().multiplyBy(0.5);
    const halfWithPad = viewHalf.add([this.drawnPadX, this.drawnPadY]);
    const projectedCenter = map.project(this.drawnCenter, zoomEvent.zoom);
    const origin = (map as ZoomMap)._getNewPixelOrigin(zoomEvent.center, zoomEvent.zoom);
    const topLeft = halfWithPad.multiplyBy(-scale).add(projectedCenter).subtract(origin);
    L.DomUtil.setTransform(canvas, topLeft, scale);
  };

  private reset(force: boolean): void {
    const map = this._map;
    const canvas = this.canvas;
    if (!map || !canvas) {
      return;
    }
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) {
      return;
    }
    const padX = Math.round(size.x * CANVAS_PADDING);
    const padY = Math.round(size.y * CANVAS_PADDING);
    const canvasWidth = size.x + padX * 2;
    const canvasHeight = size.y + padY * 2;
    const ratio = getDevicePixelRatio();
    const center = map.getCenter();
    const zoom = map.getZoom();
    const showLabel = this.input.showLabel && !this.animatingZoom;

    if (
      !force &&
      this.drawnCenter !== null &&
      this.drawnCenter.lat === center.lat &&
      this.drawnCenter.lng === center.lng &&
      this.drawnZoom === zoom &&
      this.drawnCanvasWidth === canvasWidth &&
      this.drawnCanvasHeight === canvasHeight &&
      this.drawnRatio === ratio &&
      this.drawnShowLabel === showLabel &&
      this.drawnGrid === this.input.grid &&
      this.drawnDatum === this.input.datum &&
      this.drawnColor === this.input.color
    ) {
      return;
    }

    const viewTopLeft = map.containerPointToLayerPoint([0, 0]).round();
    const canvasTopLeft = viewTopLeft.subtract([padX, padY]);
    L.DomUtil.setPosition(canvas, canvasTopLeft);

    const pixelWidth = Math.round(canvasWidth * ratio);
    const pixelHeight = Math.round(canvasHeight * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      canvas.style.width = `${canvasWidth}px`;
      canvas.style.height = `${canvasHeight}px`;
    }

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    canvas.dataset.cellCount = String(this.input.grid.cellCount);
    canvas.dataset.showLabels = showLabel ? "true" : "false";
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, canvasWidth, canvasHeight);
    drawSquareMeshGrid(
      context,
      this.input.grid,
      (lat, lng) => {
        const point = map.latLngToContainerPoint([lat, lng]);
        return { x: point.x + padX, y: point.y + padY };
      },
      {
        color: this.input.color,
        showLabel,
        datum: this.input.datum,
        viewportWidth: canvasWidth,
        viewportHeight: canvasHeight,
      },
    );

    this.drawnCenter = center;
    this.drawnZoom = zoom;
    this.drawnPadX = padX;
    this.drawnPadY = padY;
    this.drawnCanvasTopLeft = canvasTopLeft;
    this.drawnCanvasWidth = canvasWidth;
    this.drawnCanvasHeight = canvasHeight;
    this.drawnRatio = ratio;
    this.drawnGrid = this.input.grid;
    this.drawnDatum = this.input.datum;
    this.drawnColor = this.input.color;
    this.drawnShowLabel = showLabel;
  }
}

export const MeshGridCanvas = createLayerComponent<MeshGridCanvasLayer, MeshGridCanvasProps>(
  function createMeshGridCanvas(props, context) {
    const layer = new MeshGridCanvasLayer({
      grid: props.grid,
      datum: props.datum,
      showLabel: props.showLabel,
      color: props.color,
    });
    return {
      instance: layer,
      context,
    };
  },
  function updateMeshGridCanvas(layer, props, prevProps) {
    if (
      layer &&
      (props.grid !== prevProps.grid ||
        props.datum !== prevProps.datum ||
        props.showLabel !== prevProps.showLabel ||
        props.color !== prevProps.color)
    ) {
      layer.setDrawInput({
        grid: props.grid,
        datum: props.datum,
        showLabel: props.showLabel,
        color: props.color,
      });
    }
  },
);
