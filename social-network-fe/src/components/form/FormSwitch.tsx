'use client';

import { Switch } from '@/components/ui/Switch';
import { useFormField } from '@/hooks/useZodForm';

export interface FormSwitchProps {
  name: string;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function FormSwitch({
  name,
  label,
  description,
  disabled,
  className,
}: FormSwitchProps) {
  const { field, error } = useFormField(name);

  return (
    <div className="space-y-1">
      <Switch
        checked={Boolean(field.value)}
        onChange={field.onChange}
        label={label}
        description={description}
        disabled={disabled}
        className={className}
      />
      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
    </div>
  );
}
