import type { LatLngBoundsExpression } from "leaflet";
import * as React from "react";
import { Rectangle, useMap } from "react-leaflet";
import type { Bounds } from "../../domain/calculateMesh";
import { convertBoundsToWGS84IfNeeded } from "../../domain/convertLatLng";
import { useGeodeticInputStore } from "../../stores/useGeodeticInputStore";
import { useMeshcodesInputStore } from "../../stores/useMeshcodesInputStore";
import { MESH_COLORS } from "../../theme/constants";
import { type LabeledBounds, MeshLabelLayer } from "./MeshLabelLayer";

const MeshRectangle = React.memo(function MeshRectangle({ bounds }: { bounds: Bounds }) {
  const leafletBounds: LatLngBoundsExpression = [
    [bounds.leftTop.lat, bounds.leftTop.lng],
    [bounds.rightBottom.lat, bounds.rightBottom.lng],
  ];
  return <Rectangle bounds={leafletBounds} color={MESH_COLORS.userInput} />;
});

export const UserInputMeshLayerContainer = () => {
  const map = useMap();
  const datum = useGeodeticInputStore((state) => state.datum);
  const meshcodes = useMeshcodesInputStore((state) => state.meshcodes);
  const userInputMeshes = useMeshcodesInputStore((state) => state.userInputMeshes);
  const layerRef = React.useRef<MeshLabelLayer | null>(null);

  const meshes = React.useMemo(() => {
    const result: LabeledBounds[] = [];
    const seen = new Set<string>();
    for (const meshcode of meshcodes) {
      const mesh = userInputMeshes[meshcode];
      if (!mesh || seen.has(mesh.code)) continue;
      seen.add(mesh.code);
      result.push({ code: mesh.code, bounds: convertBoundsToWGS84IfNeeded(mesh.bounds, datum) });
    }
    return result;
  }, [meshcodes, userInputMeshes, datum]);

  React.useEffect(() => {
    const layer = new MeshLabelLayer().addTo(map);
    layerRef.current = layer;
    return () => {
      layer.remove();
      layerRef.current = null;
    };
  }, [map]);

  React.useEffect(() => {
    layerRef.current?.setMeshes(meshes);
  }, [meshes]);

  return (
    <>
      {meshes.map((mesh) => (
        <MeshRectangle key={`user_input_mesh_${mesh.code}`} bounds={mesh.bounds} />
      ))}
    </>
  );
};
