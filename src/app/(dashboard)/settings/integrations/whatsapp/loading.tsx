import { Skeleton } from '@/components/ui/skeleton';

export default function WhatsAppSettingsLoading() {
  return (
    <div className="max-w-2xl space-y-6">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
