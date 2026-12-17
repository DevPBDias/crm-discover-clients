import { Skeleton } from '@/components/ui/skeleton';

export default function DuplicatesLoading() {
  return (
    <div className="max-w-4xl space-y-6">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}
