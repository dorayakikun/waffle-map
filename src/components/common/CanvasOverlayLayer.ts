import * as L from "leaflet";

const PADDING = 0.5;
const LABEL_FONT_FAMILY =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export type Viewport = {
  topLeft: L.Point;
  bottomRight: L.Point;
};

export type CanvasLabel = { code: string; x: number; y: number; size: number };

export function drawLabels(
  ctx: CanvasRenderingContext2D,
  labels: CanvasLabel[],
  fill: string,
  stroke: string,
): void {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  let font = 0;
  for (const label of labels) {
    if (label.size !== font) {
      font = label.size;
      ctx.font = `700 ${font}px ${LABEL_FONT_FAMILY}`;
      ctx.lineWidth = font / 24;
    }
    ctx.strokeText(label.code, label.x, label.y);
    ctx.fillText(label.code, label.x, label.y);
  }
}

export abstract class CanvasOverlayLayer extends L.Layer {
  protected canvas: HTMLCanvasElement | undefined;
  private readonly className: string;
  private readonly paneName: string | undefined;
  private readonly paneZIndex: number | undefined;
  private origin: { topLeft: L.LatLng; zoom: number } | undefined;

  constructor(className: string, pane?: { name: string; zIndex: number }) {
    super();
    this.className = className;
    this.paneName = pane?.name;
    this.paneZIndex = pane?.zIndex;
  }

  private getTargetPane(map: L.Map): HTMLElement {
    if (!this.paneName) return map.getPanes().overlayPane;
    const existing = map.getPane(this.paneName);
    if (existing) return existing;
    const pane = map.createPane(this.paneName);
    pane.style.zIndex = String(this.paneZIndex ?? 450);
    pane.style.pointerEvents = "none";
    return pane;
  }

  protected abstract render(ctx: CanvasRenderingContext2D, map: L.Map, viewport: Viewport): void;

  override getEvents() {
    return {
      moveend: this.draw,
      resize: this.draw,
      viewreset: this.draw,
      zoom: this.onZoom,
      zoomanim: this.onZoomAnim,
    };
  }

  override onAdd(map: L.Map): this {
    const canvas = L.DomUtil.create("canvas", `leaflet-zoom-animated ${this.className}`);
    canvas.style.pointerEvents = "none";
    this.getTargetPane(map).appendChild(canvas);
    this.canvas = canvas;
    this.draw();
    return this;
  }

  override onRemove(): this {
    this.canvas?.remove();
    this.canvas = undefined;
    return this;
  }

  redraw(): this {
    this.draw();
    return this;
  }

  private onZoom(): void {
    this.transform(this._map.getCenter(), this._map.getZoom());
  }

  private onZoomAnim(event: L.LeafletEvent): void {
    const { center, zoom } = event as L.ZoomAnimEvent;
    this.transform(center, zoom);
  }

  private transform(center: L.LatLng, zoom: number): void {
    if (!this.canvas || !this.origin) return;
    const map = this._map;
    const pixelOrigin = map
      .project(center, zoom)
      .subtract(map.getSize().divideBy(2))
      .add(L.DomUtil.getPosition(map.getPanes().mapPane))
      .round();
    L.DomUtil.setTransform(
      this.canvas,
      map.project(this.origin.topLeft, zoom).subtract(pixelOrigin),
      map.getZoomScale(zoom, this.origin.zoom),
    );
  }

  private draw(): void {
    const canvas = this.canvas;
    const map = this._map;
    if (!canvas || !map) return;

    const view = map.getSize();
    const pad = view.multiplyBy(PADDING).round();
    const width = view.x + pad.x * 2;
    const height = view.y + pad.y * 2;
    const dpr = window.devicePixelRatio || 1;
    const topLeft = L.point(-pad.x, -pad.y);
    const bottomRight = L.point(view.x + pad.x, view.y + pad.y);
    L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint(topLeft));
    this.origin = { topLeft: map.containerPointToLatLng(topLeft), zoom: map.getZoom() };
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, pad.x * dpr, pad.y * dpr);
    ctx.clearRect(-pad.x, -pad.y, width, height);
    this.render(ctx, map, { topLeft, bottomRight });
  }
}
