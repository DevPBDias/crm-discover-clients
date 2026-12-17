import { Skeleton } from '@/components/ui/skeleton';

export default function SuppressionLoading() {
  return (
    <div className="max-w-3xl space-y-6">
      <Skeleton className="h-7 w-52" />
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
