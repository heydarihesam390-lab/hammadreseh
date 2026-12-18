import { Dropdown, Option } from '@fluentui/react-components';

/**
 * Windows 11 desktop choice control: a Fluent ComboBox (Dropdown) instead of touch-style segmented
 * buttons. Used for the app mode, the design language and the text size.
 */
export function WinSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const current = options.find((o) => o.value === value);
  return (
    <Dropdown
      aria-label={label}
      className="win-select"
      value={current?.label ?? ''}
      selectedOptions={[value]}
      onOptionSelect={(_, d) => {
        if (d.optionValue) onChange(d.optionValue as T);
      }}
    >
      {options.map((o) => (
        <Option key={o.value} value={o.value} text={o.label}>
          {o.label}
        </Option>
      ))}
    </Dropdown>
  );
}
