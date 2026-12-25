'use client';

import { useFormContext } from 'react-hook-form';
import { Button, type ButtonProps } from '@/components/ui/Button';

export function FormSubmitButton({ loading, ...props }: Omit<ButtonProps, 'type'>) {
  const { formState } = useFormContext();
  return <Button type="submit" loading={loading || formState.isSubmitting} {...props} />;
}
