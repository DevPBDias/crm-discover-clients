'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Search,
  Users,
  Kanban,
  MessageCircle,
  FileText,
  Briefcase,
  Settings,
  BarChart3,
  Target,
  LogOut,
  Menu,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

interface SidebarUser {
  full_name: string | null;
  email: string;
}

interface SidebarProps {
  user: SidebarUser;
}

const NAV_LINKS = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Prospecção', href: '/prospecting', icon: Search },
  { label: 'Leads', href: '/leads', icon: Users },
  { label: 'CRM', href: '/crm', icon: Kanban },
  { label: 'Conversas', href: '/conversations', icon: MessageCircle },
  { label: 'Propostas', href: '/proposals', icon: FileText },
  { label: 'Indicadores', href: '/analytics', icon: BarChart3 },
  { label: 'Serviços', href: '/services', icon: Briefcase },
  { label: 'Configurações', href: '/settings', icon: Settings },
] as const;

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

function NavLinks({ pathname }: { pathname: string }) {
  return (
    <nav className="flex flex-col gap-1 px-2">
      {NAV_LINKS.map(({ label, href, icon: Icon }) => {
        const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            className={[
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
              isActive
                ? 'bg-[color-mix(in_srgb,var(--color-primary)_10%,transparent)] text-[var(--color-primary)] font-medium'
                : 'text-[var(--color-text-secondary)] hover:bg-muted hover:text-[var(--color-text)]',
            ].join(' ')}
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

interface SidebarContentProps {
  user: SidebarUser;
  pathname: string;
  onLogout: () => void;
}

function SidebarContent({ user, pathname, onLogout }: SidebarContentProps) {
  const initials = getInitials(user.full_name, user.email);
  const displayName = user.full_name ?? user.email;

  return (
    <div className="flex h-full flex-col bg-[var(--color-surface)] border-r border-[var(--color-border)]">
      {/* Logo */}
      <div className="flex items-center gap-2 px-5 py-4 border-b border-[var(--color-border)]">
        <Target className="size-6 text-[var(--color-primary)]" />
        <span className="text-base font-semibold text-[var(--color-text)] tracking-tight">
          LeadHunter AI
        </span>
      </div>

      {/* Nav */}
      <div className="flex-1 overflow-y-auto py-3">
        <NavLinks pathname={pathname} />
      </div>

      {/* Footer */}
      <div className="border-t border-[var(--color-border)] px-3 py-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <Avatar size="sm">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-1 flex-col min-w-0">
            <span className="text-sm font-medium text-[var(--color-text)] truncate">{displayName}</span>
            <span className="text-xs text-[var(--color-text-secondary)] truncate">{user.email}</span>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onLogout}
            aria-label="Sair"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col h-screen sticky top-0">
        <SidebarContent user={user} pathname={pathname} onLogout={handleLogout} />
      </aside>

      {/* Mobile trigger + drawer */}
      <div className="md:hidden fixed top-3 left-3 z-40">
        <Sheet>
          <SheetTrigger
            render={
              <Button variant="outline" size="icon-sm" aria-label="Abrir menu" />
            }
          >
            <Menu className="size-4" />
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">
            <SheetHeader className="sr-only">
              <SheetTitle>Menu de navegação</SheetTitle>
            </SheetHeader>
            <div className="h-full">
              <SidebarContent user={user} pathname={pathname} onLogout={handleLogout} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
