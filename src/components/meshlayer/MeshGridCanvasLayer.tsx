import { createLayerComponent, type LayerProps } from "@react-leaflet/core";
import * as L from "leaflet";
import type { Mesh } from "../../domain/calculateMesh";
import { drawMeshGrid } from "../../domain/meshGridDraw";

export const MESH_GRID_CANVAS_CLASS = "leaflet-mesh-grid-layer";

export type MeshGridCanvasProps = {
  meshes: Mesh[];
  datum: string;
  showLabel: boolean;
  color: string;
} & LayerProps;

type DrawInput = {
  meshes: Mesh[];
  datum: string;
  showLabel: boolean;
  color: string;
};

type ZoomMap = L.Map & {
  _getNewPixelOrigin(center: L.LatLngExpression, zoom?: number): L.Point;
};

export class MeshGridCanvasLayer extends L.Layer {
  private canvas: HTMLCanvasElement | null = null;
  private input: DrawInput;
  private zooming = false;
  private drawnCenter: L.LatLng | null = null;
  private drawnZoom = 0;

  constructor(input: DrawInput) {
    super();
    this.input = input;
  }

  setDrawInput(input: DrawInput): void {
    this.input = input;
    if (input.showLabel) {
      this.zooming = false;
    }
    if (this.zooming) {
      return;
    }
    this.reset();
  }

  override onAdd(map: L.Map): this {
    const canvas = document.createElement("canvas");
    canvas.className = `${MESH_GRID_CANVAS_CLASS} leaflet-zoom-animated`;
    canvas.style.pointerEvents = "none";
    this.canvas = canvas;
    map.getPane("overlayPane")?.appendChild(canvas);
    this.reset();
    return this;
  }

  override onRemove(): this {
    this.canvas?.remove();
    this.canvas = null;
    this.drawnCenter = null;
    return this;
  }

  override getEvents(): { [name: string]: L.LeafletEventHandlerFn } {
    return {
      viewreset: this.reset,
      resize: this.reset,
      moveend: this.reset,
      zoomstart: this.onZoomStart,
      zoomanim: this.onAnimZoom,
      zoom: this.reset,
      zoomend: this.reset,
    };
  }

  private readonly onZoomStart = (): void => {
    this.zooming = true;
    this.reset();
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
    const projectedCenter = map.project(this.drawnCenter, zoomEvent.zoom);
    const origin = (map as ZoomMap)._getNewPixelOrigin(zoomEvent.center, zoomEvent.zoom);
    const topLeft = viewHalf.multiplyBy(-scale).add(projectedCenter).subtract(origin);
    L.DomUtil.setTransform(canvas, topLeft, scale);
  };

  private readonly reset = (): void => {
    const map = this._map;
    const canvas = this.canvas;
    if (!map || !canvas) {
      return;
    }
    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) {
      return;
    }
    const topLeft = map.containerPointToLayerPoint([0, 0]).round();
    L.DomUtil.setPosition(canvas, topLeft);
    const ratio = L.Browser.retina ? 2 : 1;
    const pixelWidth = Math.round(size.x * ratio);
    const pixelHeight = Math.round(size.y * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      canvas.style.width = `${size.x}px`;
      canvas.style.height = `${size.y}px`;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    const showLabel = this.input.showLabel && !this.zooming;
    canvas.dataset.cellCount = String(this.input.meshes.length);
    canvas.dataset.showLabels = showLabel ? "true" : "false";
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, size.x, size.y);
    drawMeshGrid(
      context,
      this.input.meshes,
      (lat, lng) => {
        const point = map.latLngToContainerPoint([lat, lng]);
        return { x: point.x, y: point.y };
      },
      {
        color: this.input.color,
        showLabel,
        datum: this.input.datum,
        viewportWidth: size.x,
        viewportHeight: size.y,
      },
    );
    this.drawnCenter = map.getCenter();
    this.drawnZoom = map.getZoom();
  };
}

export const MeshGridCanvas = createLayerComponent<MeshGridCanvasLayer, MeshGridCanvasProps>(
  function createMeshGridCanvas(props, context) {
    const layer = new MeshGridCanvasLayer({
      meshes: props.meshes,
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
      (props.meshes !== prevProps.meshes ||
        props.datum !== prevProps.datum ||
        props.showLabel !== prevProps.showLabel ||
        props.color !== prevProps.color)
    ) {
      layer.setDrawInput({
        meshes: props.meshes,
        datum: props.datum,
        showLabel: props.showLabel,
        color: props.color,
      });
    }
  },
);
