// A length box in the planner's unit (metres, feet or centimetres, from the plan view). The value is always metres.
// Any written unit is understood too (20', 6 ft 6 in, 240cm), and the box shows the length in its unit again when you
// leave it. Like NumInput, it clamps only on leaving the box (or Enter), never while you type.
import { useEffect, useState, type InputHTMLAttributes } from "react";
import { lenValue, parseLen } from "../../lib/units";
import { usePlanView } from "./planView";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max" | "type"> & {
  value: number;
  min: number;
  max: number;
  onChange: (m: number) => void;
};

export default function LenInput({ value, min, max, onChange, onBlur, onKeyDown, ...rest }: Props) {
  const [{ units }] = usePlanView();
  const shown = lenValue(value, units);
  const [text, setText] = useState(shown);
  useEffect(() => {
    setText(shown);
  }, [shown]);
  const done = () => {
    const m = parseLen(text, units);
    const next = m === null ? value : Math.round(Math.max(min, Math.min(max, m)) * 1000) / 1000;
    setText(lenValue(next, units));
    if (Math.abs(next - value) > 0.0005) onChange(next);
  };
  return (
    <input
      {...rest}
      type="text"
      inputMode={units === "ft" ? "text" : "decimal"}
      title={rest.title ?? (units === "ft" ? `Feet and inches, like 12' 6"` : undefined)}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={(e) => {
        done();
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") done();
        onKeyDown?.(e);
      }}
    />
  );
}
