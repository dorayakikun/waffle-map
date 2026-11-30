import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Plus, Trash2, X } from "lucide-react";
import type * as React from "react";
import type { LatLng } from "../../domain/calculateMesh";
import { round } from "../../domain/roundPoint";

export type Props = {
  errorMessage: string;
  latLngString: string;
  id: string;
  positions?: LatLng[];
  handleLatLangStringChanged: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPutMarkerClicked: () => void;
  onRemoveAllMarkersClicked: () => void;
  onRemoveMarkerClicked?: (index: number) => void;
};

function createRowKeys(positions: LatLng[]): string[] {
  const seen = new Map<string, number>();
  return positions.map((pos) => {
    const baseKey = `${pos.lat}-${pos.lng}`;
    const occurrence = seen.get(baseKey) ?? 0;
    seen.set(baseKey, occurrence + 1);
    return `${baseKey}-${occurrence}`;
  });
}

export function MarkerInput(props: Props) {
  const positions = props.positions ?? [];
  const keys = createRowKeys(positions);

  return (
    <div className="wm-stack-2-5">
      <div className="wm-stack-2">
        <TextInput
          id={props.id}
          label="Marker coordinates"
          isLabelHidden
          size="sm"
          controlClassName="wm-mono-input"
          onChange={(_, e) => props.handleLatLangStringChanged(e)}
          onEnter={props.onPutMarkerClicked}
          placeholder="lat,lng"
          value={props.latLngString}
          status={
            props.errorMessage !== "" ? { type: "error", message: props.errorMessage } : undefined
          }
          statusVariant="detached"
          width="100%"
        />
        <div className="wm-row-2">
          <Button
            label="Put"
            size="sm"
            variant="primary"
            icon={<Plus size={14} />}
            width="100%"
            onClick={props.onPutMarkerClicked}
          />
          <Button
            label="Remove"
            size="sm"
            variant="secondary"
            icon={<Trash2 size={14} />}
            width="100%"
            onClick={props.onRemoveAllMarkersClicked}
          />
        </div>
      </div>

      {positions.length > 0 && (
        <ul className="wm-marker-list">
          {positions.map((pos, idx) => (
            <li key={keys[idx]} className="wm-marker-item">
              <span className="wm-mono wm-tabular">
                {round(pos.lat, 5)}, {round(pos.lng, 5)}
              </span>
              {props.onRemoveMarkerClicked && (
                <IconButton
                  label="Delete marker"
                  size="sm"
                  variant="ghost"
                  icon={<X size={12} />}
                  onClick={() => props.onRemoveMarkerClicked?.(idx)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
