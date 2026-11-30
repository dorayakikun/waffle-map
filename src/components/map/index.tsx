import * as React from "react";
import { MapView } from "./Map";

export const MapContainer = React.memo(function MapContainer() {
  return <MapView />;
});
