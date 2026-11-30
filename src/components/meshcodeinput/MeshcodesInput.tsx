import { TextInput } from "@astryxdesign/core/TextInput";
import type * as React from "react";
import { NativeSelect } from "../common/NativeSelect";

export type Props = {
  errorMessage: string;
  id: string;
  meshCodes: string;
  separator: string;
  onMeshecodesStringChanged: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSeparatorChanged: (e: React.ChangeEvent<HTMLSelectElement>) => void;
};

const SEPARATOR_OPTIONS = [
  { value: ",", label: "commas (,)" },
  { value: ".", label: "dots (.)" },
];

export function MeshcodesInput(props: Props): React.ReactElement<Props> {
  const placeholder = ["5339-35-97", "5339-35-98", "5339-35-99"].join(props.separator);

  return (
    <div className="wm-stack-2">
      <TextInput
        id={props.id}
        label="Mesh codes"
        isLabelHidden
        size="sm"
        controlClassName="wm-mono-input"
        placeholder={placeholder}
        onChange={(_, e) => props.onMeshecodesStringChanged(e)}
        value={props.meshCodes}
        status={
          props.errorMessage !== "" ? { type: "error", message: props.errorMessage } : undefined
        }
        statusVariant="detached"
        width="100%"
      />
      <NativeSelect
        label="Separator"
        id="meshCodeSeparator"
        options={SEPARATOR_OPTIONS}
        onChange={props.onSeparatorChanged}
        value={props.separator}
      />
    </div>
  );
}
