import * as L from "leaflet";
import meshCalculator from "../../domain/calculateMesh";
import {
  convertBoundsToWGS84IfNeeded,
  convertLatLngToTokyoIfNeeded,
} from "../../domain/convertLatLng";
import { MESH_COLORS } from "../../theme/constants";

const DOMAIN = { south: 10 / 1.5, north: 100 / 1.5, west: 110, east: 200 };
const REFERENCE_POINT = { lat: 36, lng: 140 };
const MAX_CELLS = 20000;
const PADDING = 0.5;
const MIN_LABEL_PX = 6;
const FONT_FAMILY = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

type Label = { code: string; x: number; y: number; size: number };

export class MeshGridLayer extends L.Layer {
  private readonly datum: string;
  private canvas: HTMLCanvasElement | undefined;
  private origin: { topLeft: L.LatLng; zoom: number } | undefined;

  constructor(datum: string) {
    super();
    this.datum = datum;
  }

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
    const canvas = L.DomUtil.create("canvas", "leaflet-zoom-animated waffle-mesh-grid");
    canvas.style.pointerEvents = "none";
    map.getPanes().overlayPane.appendChild(canvas);
    this.canvas = canvas;
    this.draw();
    return this;
  }

  override onRemove(): this {
    this.canvas?.remove();
    this.canvas = undefined;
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

    const scale = meshCalculator.scaleFrom(map.getZoom());
    const reference = meshCalculator.toBounds(
      meshCalculator.toMeshCode(REFERENCE_POINT.lat, REFERENCE_POINT.lng, scale),
    );
    const dLat = reference.leftTop.lat - reference.rightBottom.lat;
    const dLng = reference.rightBottom.lng - reference.leftTop.lng;

    const corners = [
      topLeft,
      bottomRight,
      L.point(topLeft.x, bottomRight.y),
      L.point(bottomRight.x, topLeft.y),
    ]
      .map((p) => map.containerPointToLatLng(p))
      .map((p) => convertLatLngToTokyoIfNeeded({ lat: p.lat, lng: p.lng }, this.datum));
    const south = Math.max(DOMAIN.south, Math.min(...corners.map((p) => p.lat)));
    const north = Math.min(DOMAIN.north, Math.max(...corners.map((p) => p.lat)));
    const west = Math.max(DOMAIN.west, Math.min(...corners.map((p) => p.lng)));
    const east = Math.min(DOMAIN.east, Math.max(...corners.map((p) => p.lng)));

    const i0 = Math.floor(south / dLat);
    const i1 = Math.ceil(north / dLat);
    const j0 = Math.floor(west / dLng);
    const j1 = Math.ceil(east / dLng);
    const cellCount = Math.max(0, i1 - i0) * Math.max(0, j1 - j0);
    canvas.dataset.cells = String(cellCount);
    if (cellCount === 0 || cellCount > MAX_CELLS) return;

    const labels: Label[] = [];
    ctx.beginPath();
    for (let i = i0; i < i1; i++) {
      for (let j = j0; j < j1; j++) {
        const code = meshCalculator.toMeshCode((i + 0.5) * dLat, (j + 0.5) * dLng, scale);
        const bounds = convertBoundsToWGS84IfNeeded(meshCalculator.toBounds(code), this.datum);
        const a = map.latLngToContainerPoint(bounds.leftTop);
        const b = map.latLngToContainerPoint(bounds.rightBottom);
        const w = b.x - a.x;
        const h = b.y - a.y;
        ctx.rect(a.x, a.y, w, h);
        const labelSize = Math.min(w, h) * 0.12;
        if (labelSize >= MIN_LABEL_PX) {
          labels.push({ code, x: a.x + w / 2, y: a.y + h / 2, size: Math.round(labelSize) });
        }
      }
    }

    ctx.fillStyle = MESH_COLORS.grid;
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = MESH_COLORS.grid;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = MESH_COLORS.label.stroke;
    let font = 0;
    for (const label of labels) {
      if (label.size !== font) {
        font = label.size;
        ctx.font = `700 ${font}px ${FONT_FAMILY}`;
        ctx.lineWidth = font / 24;
      }
      ctx.strokeText(label.code, label.x, label.y);
      ctx.fillText(label.code, label.x, label.y);
    }
  }
}
