'use client';

import * as React from 'react';
import { useAppDispatch } from '@/store/hooks';
import { dismissToast, pushToast, type ToastVariant } from '@/store/slices/ui.slice';

export function useToast() {
  const dispatch = useAppDispatch();

  const notify = React.useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      dispatch(pushToast({ id, title, description, variant }));
      setTimeout(() => {
        dispatch(dismissToast(id));
      }, 4200);
    },
    [dispatch]
  );

  return React.useMemo(
    () => ({
      success: (title: string, description?: string) => notify('success', title, description),
      error: (title: string, description?: string) => notify('error', title, description),
      info: (title: string, description?: string) => notify('info', title, description),
      warning: (title: string, description?: string) => notify('warning', title, description),
    }),
    [notify]
  );
}
