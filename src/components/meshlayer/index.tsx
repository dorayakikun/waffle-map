import * as React from "react";
import { useMap } from "react-leaflet";
import { useGeodeticInputStore } from "../../stores/useGeodeticInputStore";
import { useMeshToggleStore } from "../../stores/useMeshToggleStore";
import { MeshGridLayer } from "./MeshGridLayer";

export function MeshLayerContainer() {
  const map = useMap();
  const datum = useGeodeticInputStore((state) => state.datum);
  const enableMeshGrid = useMeshToggleStore((state) => state.enableMeshGrid);

  React.useEffect(() => {
    if (!enableMeshGrid) return;
    const layer = new MeshGridLayer(datum).addTo(map);
    return () => {
      layer.remove();
    };
  }, [map, datum, enableMeshGrid]);

  return null;
}
