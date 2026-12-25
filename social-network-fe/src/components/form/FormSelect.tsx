'use client';

import { Select, type SelectOption } from '@/components/ui/Select';
import { useFormField } from '@/hooks/useZodForm';

export interface FormSelectProps<T extends string = string> {
  name: string;
  label?: string;
  options: SelectOption<T>[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function FormSelect<T extends string = string>({
  name,
  label,
  options,
  placeholder,
  disabled,
  className,
}: FormSelectProps<T>) {
  const { field, error } = useFormField(name);

  return (
    <div className="space-y-1.5">
      <Select<T>
        label={label}
        value={field.value as T}
        onChange={field.onChange}
        options={options}
        placeholder={placeholder}
        disabled={disabled}
        className={className}
      />
      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
    </div>
  );
}
