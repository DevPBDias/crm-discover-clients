import { Skeleton } from '@/components/ui/skeleton';

export default function ProposalDetailLoading() {
  return (
    <div className="max-w-4xl space-y-6">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}
