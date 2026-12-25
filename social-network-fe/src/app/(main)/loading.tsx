import { Card, Skeleton } from '@/components/ui';

export default function MainLoading() {
  return (
    <div className="space-y-4">
      <Card className="space-y-3 rounded-2xl p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </Card>
      <Card className="space-y-3 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-16 w-full rounded-xl" />
      </Card>
    </div>
  );
}
