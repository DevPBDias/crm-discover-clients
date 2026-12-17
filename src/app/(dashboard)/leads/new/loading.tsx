import { Skeleton } from '@/components/ui/skeleton';

export default function NewLeadLoading() {
  return (
    <div className="max-w-3xl space-y-6">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-[520px] w-full rounded-xl" />
    </div>
  );
}
