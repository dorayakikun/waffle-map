import { Compass } from "lucide-react";
import type * as React from "react";
import { NativeSelect } from "../common/NativeSelect";

export type Props = {
  unit: string;
  datum: string;
  onUnitChanged: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onDatumChanged: (event: React.ChangeEvent<HTMLSelectElement>) => void;
};

const UNIT_OPTIONS = [
  { value: "millisec", label: "millisec" },
  { value: "degree", label: "degree" },
];

const DATUM_OPTIONS = [
  { value: "Tokyo", label: "Tokyo" },
  { value: "WGS84", label: "WGS84" },
];

export function GeodeticInput(props: Props): React.ReactElement<Props> {
  return (
    <section className="wm-card wm-geodetic">
      <h2 className="wm-eyebrow">
        <Compass size={13} aria-hidden="true" />
        Coordinate System
      </h2>
      <div className="wm-grid-2">
        <NativeSelect
          label="Unit"
          aria-label="Coordinate unit"
          options={UNIT_OPTIONS}
          onChange={props.onUnitChanged}
          value={props.unit}
        />
        <NativeSelect
          label="Datum"
          aria-label="Geodetic datum"
          options={DATUM_OPTIONS}
          onChange={props.onDatumChanged}
          value={props.datum}
        />
      </div>
    </section>
  );
}
