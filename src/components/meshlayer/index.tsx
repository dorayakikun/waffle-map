import type { Map as LeafletMap } from "leaflet";
import * as React from "react";
import { useMapEvents } from "react-leaflet";
import type { LatLng } from "../../domain/calculateMesh";
import { convertBoundsToWGS84IfNeeded } from "../../domain/convertLatLng";
import {
  buildSquareGridGeometry,
  MESH_GRID_RADIUS,
  materializeSquareGrid,
  type SquareMeshGrid,
  squareGridKey,
} from "../../domain/meshGrid";
import { readMeshGridRenderer } from "../../domain/meshGridRenderer";
import { useGeodeticInputStore } from "../../stores/useGeodeticInputStore";
import { useMeshToggleStore } from "../../stores/useMeshToggleStore";
import { MESH_COLORS } from "../../theme/constants";
import { MeshRectangle } from "../common/MeshRectangle";
import { MeshGridCanvas } from "./MeshGridCanvasLayer";

const MAP_EVENT_DEBOUNCE_MS = 200;

const MemoizedMeshRectangle = React.memo(MeshRectangle);

function MeshSvgGrid(props: { grid: SquareMeshGrid; datum: string; showLabel: boolean }) {
  const meshes = React.useMemo(() => materializeSquareGrid(props.grid), [props.grid]);
  return (
    <>
      {meshes.map((mesh, index) => (
        <MemoizedMeshRectangle
          key={`mesh_layer_${mesh.code}`}
          bounds={convertBoundsToWGS84IfNeeded(mesh.bounds, props.datum)}
          index={index}
          meshCode={mesh.code}
          color={MESH_COLORS.grid}
          showLabel={props.showLabel}
        />
      ))}
    </>
  );
}

export const MeshLayerContainer = React.memo(function MeshLayerContainer() {
  const [renderer] = React.useState(readMeshGridRenderer);
  const [latlng, setLatlng] = React.useState<LatLng>({ lat: 36.01357, lng: 139.49891 });
  const [zoom, setZoom] = React.useState(6);
  const [isZooming, setIsZooming] = React.useState(false);
  const datum = useGeodeticInputStore((state) => state.datum);
  const enableMeshGrid = useMeshToggleStore((state) => state.enableMeshGrid);
  const enableMeshGridRef = React.useRef(enableMeshGrid);
  enableMeshGridRef.current = enableMeshGrid;
  const updateTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gridKeyRef = React.useRef("");
  const isZoomingRef = React.useRef(false);

  const debouncedUpdate = React.useCallback((map: LeafletMap) => {
    if (!enableMeshGridRef.current) {
      return;
    }
    if (updateTimeoutRef.current) {
      clearTimeout(updateTimeoutRef.current);
    }
    updateTimeoutRef.current = setTimeout(() => {
      if (!enableMeshGridRef.current) {
        return;
      }
      const center = map.getCenter();
      const nextZoom = map.getZoom();
      const key = squareGridKey(center.lat, center.lng, nextZoom);
      if (key !== gridKeyRef.current) {
        gridKeyRef.current = key;
        setLatlng({ lat: center.lat, lng: center.lng });
        setZoom(nextZoom);
      }
      if (isZoomingRef.current) {
        isZoomingRef.current = false;
        setIsZooming(false);
      }
    }, MAP_EVENT_DEBOUNCE_MS);
  }, []);

  const map = useMapEvents({
    zoomstart() {
      if (!enableMeshGridRef.current) {
        return;
      }
      isZoomingRef.current = true;
      setIsZooming(true);
    },
    zoomend() {
      debouncedUpdate(map);
    },
    zoomlevelschange() {
      debouncedUpdate(map);
    },
    moveend() {
      debouncedUpdate(map);
    },
  });

  React.useLayoutEffect(() => {
    if (!enableMeshGrid) {
      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
        updateTimeoutRef.current = undefined;
      }
      if (isZoomingRef.current) {
        isZoomingRef.current = false;
        setIsZooming(false);
      }
      return;
    }
    const center = map.getCenter();
    const nextZoom = map.getZoom();
    const key = squareGridKey(center.lat, center.lng, nextZoom);
    if (key !== gridKeyRef.current) {
      gridKeyRef.current = key;
      setLatlng({ lat: center.lat, lng: center.lng });
      setZoom(nextZoom);
    }
  }, [enableMeshGrid, map]);

  React.useEffect(() => {
    return () => {
      if (updateTimeoutRef.current) {
        clearTimeout(updateTimeoutRef.current);
      }
    };
  }, []);

  const grid = React.useMemo(() => {
    if (!enableMeshGrid) {
      return null;
    }
    return buildSquareGridGeometry(latlng.lat, latlng.lng, zoom, MESH_GRID_RADIUS);
  }, [enableMeshGrid, latlng.lat, latlng.lng, zoom]);

  if (!enableMeshGrid || !grid) {
    return null;
  }

  if (renderer === "svg") {
    return <MeshSvgGrid grid={grid} datum={datum} showLabel={!isZooming} />;
  }

  return (
    <MeshGridCanvas grid={grid} datum={datum} showLabel={!isZooming} color={MESH_COLORS.grid} />
  );
});
