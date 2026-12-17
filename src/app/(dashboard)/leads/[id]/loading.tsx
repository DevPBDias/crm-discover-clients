import { Skeleton } from '@/components/ui/skeleton';

export default function LeadDetailLoading() {
  return (
    <div className="max-w-3xl space-y-6">
      <Skeleton className="h-7 w-64" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}
