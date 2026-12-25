'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  useController,
  useForm,
  useFormContext,
  type FieldPath,
  type FieldValues,
  type UseFormProps,
  type UseFormReturn,
} from 'react-hook-form';
import type { z } from 'zod';

export type UseZodFormOptions<TSchema extends z.ZodType<FieldValues, z.ZodTypeDef, FieldValues>> =
  Omit<UseFormProps<z.infer<TSchema>>, 'resolver'> & {
    schema: TSchema;
  };

/**
 * Custom React Hook Form wrapper pre-configured with Zod resolver and `onTouched` validation.
 * Works cleanly with both `z.object(...)` and `.refine(...)` schemas.
 */
export function useZodForm<TSchema extends z.ZodType<FieldValues, z.ZodTypeDef, FieldValues>>({
  schema,
  mode = 'onTouched',
  ...options
}: UseZodFormOptions<TSchema>): UseFormReturn<z.infer<TSchema>> {
  return useForm<z.infer<TSchema>>({
    mode,
    ...options,
    resolver: zodResolver(schema),
  });
}

/**
 * Connects a custom UI field to the nearest `<Form>` (`FormProvider`) context.
 */
export function useFormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(name: TName) {
  const { control } = useFormContext<TFieldValues>();
  const { field, fieldState } = useController({ name, control });

  return {
    field,
    fieldState,
    error: fieldState.error?.message,
  };
}
