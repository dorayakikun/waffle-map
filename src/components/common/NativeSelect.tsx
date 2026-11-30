import { ChevronDown } from "lucide-react";
import type * as React from "react";

type Props = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: { value: string; label: string }[];
};

export function NativeSelect({ label, options, ...rest }: Props) {
  return (
    <label className="wm-select-field">
      <span className="wm-field-label">{label}</span>
      <span className="wm-select">
        <select {...rest}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={14} aria-hidden="true" />
      </span>
    </label>
  );
}
