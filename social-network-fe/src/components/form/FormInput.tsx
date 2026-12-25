'use client';

import * as React from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui/Input';

export interface FormInputProps
  extends Omit<InputProps, 'name' | 'value' | 'onChange' | 'onBlur' | 'error'> {
  name: string;
  togglePassword?: boolean;
}

export function FormInput({
  name,
  type = 'text',
  togglePassword = true,
  ...props
}: FormInputProps) {
  const { control } = useFormContext();
  const [showPassword, setShowPassword] = React.useState(false);

  const isPassword = type === 'password';
  const resolvedType = isPassword && showPassword ? 'text' : type;

  const passwordToggle =
    isPassword && togglePassword ? (
      <button
        type="button"
        onClick={() => setShowPassword((prev) => !prev)}
        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        tabIndex={-1}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
      >
        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    ) : undefined;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { ref, name: fieldName, value, onBlur, onChange }, fieldState }) => (
        <Input
          {...props}
          ref={ref}
          name={fieldName}
          type={resolvedType}
          value={value ?? ''}
          onBlur={onBlur}
          onChange={(e) => {
            if (type === 'number') {
              const raw = e.target.value;
              onChange(raw === '' ? '' : Number(raw));
              return;
            }
            onChange(e);
          }}
          error={fieldState.error?.message}
          rightSlot={passwordToggle ?? props.rightSlot}
        />
      )}
    />
  );
}
