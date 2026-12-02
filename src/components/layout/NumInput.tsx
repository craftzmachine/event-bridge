// A number box that lets you type freely: what you type is kept as text, passed on while it's a number in range, and
// clamped only when you leave the box (or press Enter). Clamping on every keystroke turned "30" into "50" (the 3 became
// the minimum 5, then the 0 was added) and an emptied box into 1, so typing 200 gave 1200.
import { useEffect, useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max" | "type"> & {
  value: number;
  min: number;
  max: number;
  /** whole numbers only */
  whole?: boolean;
  onChange: (n: number) => void;
};

export default function NumInput({ value, min, max, whole = false, onChange, onBlur, onKeyDown, ...rest }: Props) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  // a change from elsewhere shows, unless you're typing in the box
  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);
  const fix = (t: string) => {
    const n = Number(t);
    const v = t.trim() === "" || !Number.isFinite(n) ? value : Math.max(min, Math.min(max, whole ? Math.round(n) : n));
    setText(String(v));
    if (v !== value) onChange(v);
  };
  return (
    <input
      {...rest}
      type="number"
      inputMode={whole ? "numeric" : "decimal"}
      min={min}
      max={max}
      value={text}
      onFocus={(e) => {
        setFocused(true);
        rest.onFocus?.(e);
      }}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        const n = Number(t);
        if (t.trim() !== "" && Number.isFinite(n) && n >= min && n <= max && (!whole || Number.isInteger(n))) onChange(n);
      }}
      onBlur={(e) => {
        setFocused(false);
        fix(e.target.value);
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") fix(e.currentTarget.value);
        onKeyDown?.(e);
      }}
    />
  );
}
