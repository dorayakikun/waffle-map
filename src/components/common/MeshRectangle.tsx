import type { LatLngBoundsExpression } from "leaflet";
import type * as React from "react";
import { Rectangle, SVGOverlay } from "react-leaflet";
import type { Bounds } from "../../domain/calculateMesh";
import {
  MESH_FILL_OPACITY,
  MESH_LABEL_FONT_FAMILY,
  MESH_LABEL_FONT_UNITS,
  MESH_LABEL_FONT_WEIGHT,
  MESH_LABEL_STROKE_UNITS,
  MESH_LABEL_VIEWBOX,
  MESH_STROKE_WEIGHT,
} from "../../domain/meshGridDraw";
import { MESH_COLORS } from "../../theme/constants";

type Props = {
  bounds: Bounds;
  index: number;
  meshCode: string;
  color: string;
  showLabel?: boolean;
};

export function MeshRectangle(props: Props): React.ReactElement {
  const leafletBounds: LatLngBoundsExpression = [
    [props.bounds.leftTop.lat, props.bounds.leftTop.lng],
    [props.bounds.rightBottom.lat, props.bounds.rightBottom.lng],
  ];

  return (
    <>
      <Rectangle
        bounds={leafletBounds}
        key={props.index}
        color={props.color}
        weight={MESH_STROKE_WEIGHT}
        fill={true}
        fillColor={props.color}
        fillOpacity={MESH_FILL_OPACITY}
      />
      {props.showLabel !== false && (
        <SVGOverlay bounds={leafletBounds}>
          <svg
            viewBox={`0 0 ${MESH_LABEL_VIEWBOX} ${MESH_LABEL_VIEWBOX}`}
            width="100%"
            height="100%"
            aria-hidden="true"
          >
            <text
              x="50"
              y="50"
              dominantBaseline="middle"
              textAnchor="middle"
              style={{
                fontSize: MESH_LABEL_FONT_UNITS,
                fontFamily: MESH_LABEL_FONT_FAMILY,
                fontWeight: MESH_LABEL_FONT_WEIGHT,
                fill: props.color,
                stroke: MESH_COLORS.label.stroke,
                strokeWidth: MESH_LABEL_STROKE_UNITS,
                paintOrder: "stroke fill",
              }}
            >
              {props.meshCode}
            </text>
          </svg>
        </SVGOverlay>
      )}
    </>
  );
}
