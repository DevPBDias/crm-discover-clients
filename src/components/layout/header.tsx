import { Bell, Search } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface HeaderUser {
  full_name: string | null;
  email: string;
}

interface HeaderProps {
  user: HeaderUser;
}

function getInitials(fullName: string | null, email: string): string {
  if (fullName) {
    return fullName
      .split(' ')
      .slice(0, 2)
      .map((n) => n[0] ?? '')
      .join('')
      .toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

export function Header({ user }: HeaderProps) {
  const initials = getInitials(user.full_name, user.email);
  const displayName = user.full_name ?? user.email;

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] pl-14 pr-4 md:px-6">
      {/* Search placeholder */}
      <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-sm text-[var(--color-text-secondary)] w-64 max-w-xs">
        <Search className="size-4 shrink-0" />
        <span>Buscar...</span>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2">
        {/* Notification bell — 0 notifications in Sprint 1 */}
        <div className="relative">
          <Bell className="size-5 text-[var(--color-text-secondary)]" />
          <Badge
            className="absolute -top-1.5 -right-1.5 h-4 w-4 items-center justify-center p-0 text-[10px]"
            variant="default"
          >
            0
          </Badge>
        </div>

        {/* User avatar + dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-muted transition-colors outline-none">
            <Avatar size="sm">
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <span className="hidden sm:block text-sm font-medium text-[var(--color-text)] max-w-32 truncate">
              {displayName}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="bottom" sideOffset={4}>
            <DropdownMenuItem>Perfil</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">Sair</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
