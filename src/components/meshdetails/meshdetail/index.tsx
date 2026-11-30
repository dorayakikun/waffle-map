import { IconButton } from "@astryxdesign/core/IconButton";
import { Check, ClipboardCopy } from "lucide-react";
import * as React from "react";
import type { LatLng } from "../../../domain/calculateMesh";
import { round } from "../../../domain/roundPoint";

export type Props = {
  code: string;
  rows: { latLng: LatLng; title: string }[];
};

export function MeshDetail(props: Props): React.ReactElement<Props> {
  const [copied, setCopied] = React.useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(props.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error("Failed to copy mesh code:", error);
    }
  };

  return (
    <article className="wm-mesh-detail">
      <header className="wm-mesh-detail-header">
        <span className="wm-row-1-5">
          <span className="wm-dot" />
          <span className="wm-mesh-detail-code wm-mono">{props.code}</span>
        </span>
        <IconButton
          label={`Copy mesh code ${props.code}`}
          size="sm"
          variant="ghost"
          icon={copied ? <Check size={12} className="wm-success" /> : <ClipboardCopy size={12} />}
          onClick={handleCopyCode}
        />
      </header>

      <table className="wm-detail-table">
        <tbody>
          <tr>
            <th scope="row">mesh code</th>
            <td className="wm-mono wm-tabular">{props.code}</td>
          </tr>
          {props.rows.map((row) => (
            <tr key={`${props.code}-${row.title}`}>
              <th scope="row">{row.title}</th>
              <td className="wm-mono wm-tabular wm-latlng">
                {round(row.latLng.lat, 5)}
                <br />
                {round(row.latLng.lng, 5)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
