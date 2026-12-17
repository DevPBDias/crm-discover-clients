import type { LucideIcon } from 'lucide-react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: { value: number; label: string };
  loading?: boolean;
}

export function MetricCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  loading = false,
}: MetricCardProps) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-24" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-16" />
          {description && <Skeleton className="mt-2 h-3 w-32" />}
        </CardContent>
      </Card>
    );
  }

  const isEmpty = value === 0 || value === '0';
  const TrendIcon = trend && trend.value >= 0 ? TrendingUp : TrendingDown;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {title}
          </CardTitle>
          <Icon className="size-4 text-muted-foreground/60 shrink-0" />
        </div>
      </CardHeader>
      <CardContent>
        <p
          className={[
            'text-2xl font-bold',
            isEmpty ? 'text-muted-foreground/60' : 'text-[var(--color-text)]',
          ].join(' ')}
        >
          {value}
        </p>
        {description && (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        )}
        {trend && !isEmpty && (
          <div
            className={[
              'mt-2 flex items-center gap-1 text-xs',
              trend.value >= 0 ? 'text-green-600' : 'text-red-500',
            ].join(' ')}
          >
            <TrendIcon className="size-3" />
            <span>{trend.label}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
