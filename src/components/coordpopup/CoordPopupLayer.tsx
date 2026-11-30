import { Badge } from "@astryxdesign/core/Badge";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Check, ClipboardCopy, Crosshair } from "lucide-react";
import * as React from "react";
import { Popup } from "react-leaflet";
import meshCalculator, { type LatLng } from "../../domain/calculateMesh";
import { convertLatLngToTokyoIfNeeded } from "../../domain/convertLatLng";

function CopyableListItem({ text, copyValue }: { text: string; copyValue: string }) {
  const [copied, setCopied] = React.useState(false);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);

      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        setCopied(false);
        timeoutRef.current = null;
      }, 2000);
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);
    }
  };

  return (
    <li className="wm-copy-item">
      <span className="wm-mono wm-tabular">{text}</span>
      <IconButton
        label="Copy to clipboard"
        size="sm"
        variant="ghost"
        icon={copied ? <Check size={13} className="wm-success" /> : <ClipboardCopy size={13} />}
        onClick={handleCopy}
      />
    </li>
  );
}

function getMeshCode(scale: number, datum: string, latLng: LatLng): string {
  const { lat, lng } = convertLatLngToTokyoIfNeeded(latLng, datum);
  return meshCalculator.toMeshCode(lat, lng, scale);
}

function createScaleCardContents(datum: string, latLng?: LatLng): React.ReactElement[] {
  if (latLng == null) {
    throw new Error("Unexpected exception occurred. Missing latLng.");
  }
  return meshCalculator.SCALES.map((scale) => {
    const meshCode = getMeshCode(scale, datum, latLng);
    return (
      <CopyableListItem
        key={`coord_popup_item_scale_${scale}`}
        text={`scale${scale}: ${meshCode}`}
        copyValue={meshCode}
      />
    );
  });
}

type Props = {
  position: LatLng;
  datum: string;
  unit: string;
  positionDescription: string;
};

export function CoordPopupLayer(props: Props) {
  return (
    <Popup position={props.position}>
      <div className="wm-popup">
        <header className="wm-popup-header">
          <span className="wm-row-1-5">
            <Crosshair size={14} className="wm-brand-fg" aria-hidden="true" />
            <span className="wm-popup-title">Scales</span>
          </span>
          <Badge variant="blue" label={`${props.datum} · ${props.unit}`} />
        </header>
        <ul className="wm-popup-list">
          <CopyableListItem
            text={props.positionDescription}
            copyValue={`${props.position.lat},${props.position.lng}`}
          />
          {createScaleCardContents(props.datum, props.position)}
        </ul>
      </div>
    </Popup>
  );
}
