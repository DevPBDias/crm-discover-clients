import { Skeleton } from '@/components/ui/skeleton';

export default function ConversationsLoading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-10 w-80" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}
