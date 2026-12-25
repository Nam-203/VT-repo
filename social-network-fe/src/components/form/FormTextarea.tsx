'use client';

import { Controller, useFormContext } from 'react-hook-form';
import { Textarea, type TextareaProps } from '@/components/ui/Textarea';

export interface FormTextareaProps
  extends Omit<TextareaProps, 'name' | 'value' | 'onChange' | 'onBlur' | 'error'> {
  name: string;
  showCount?: boolean;
}

export function FormTextarea({
  name,
  showCount = false,
  maxLength,
  hint,
  ...props
}: FormTextareaProps) {
  const { control } = useFormContext();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { ref, name: fieldName, value, onBlur, onChange }, fieldState }) => {
        const currentLength = String(value ?? '').length;
        const counterHint = showCount && maxLength ? `${currentLength}/${maxLength}` : undefined;
        const mergedHint =
          hint && counterHint ? `${hint} (${counterHint})` : counterHint ?? hint;

        return (
          <Textarea
            {...props}
            ref={ref}
            name={fieldName}
            maxLength={maxLength}
            value={value ?? ''}
            onBlur={onBlur}
            onChange={onChange}
            error={fieldState.error?.message}
            hint={mergedHint}
          />
        );
      }}
    />
  );
}
