import { Card, Skeleton } from '@/components/ui';

export default function AuthLoading() {
  return (
    <Card className="w-full max-w-md space-y-4 rounded-2xl p-8">
      <Skeleton className="mx-auto h-11 w-11 rounded-2xl" />
      <Skeleton className="mx-auto h-6 w-48" />
      <Skeleton className="h-10 w-full rounded-xl" />
      <Skeleton className="h-10 w-full rounded-xl" />
      <Skeleton className="h-11 w-full rounded-full" />
    </Card>
  );
}
