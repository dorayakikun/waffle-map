import meshCalculator, { type Mesh } from "./calculateMesh";

export function buildSquareGridReference(
  lat: number,
  lng: number,
  zoom: number,
  radius: number,
): Mesh[] {
  const scale = meshCalculator.scaleFrom(zoom);
  const centerMeshCode = meshCalculator.toMeshCode(lat, lng, scale);
  const meshCodes: string[] = [];
  for (let offsetX = -radius; offsetX <= radius; offsetX++) {
    for (let offsetY = -radius; offsetY <= radius; offsetY++) {
      meshCodes.push(meshCalculator.offset(centerMeshCode, offsetX, offsetY));
    }
  }
  return meshCodes.map((code) => ({
    bounds: meshCalculator.toBounds(code),
    center: meshCalculator.toCenterLatLng(code),
    code,
  }));
}
