"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  Briefcase,
  FileText,
  LayoutDashboard,
  ListTodo,
  Settings,
  Sparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: Briefcase },
  { href: "/tasks", label: "Tasks", icon: ListTodo },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/automations", label: "Automations", icon: Workflow },
  { href: "/assistant", label: "Assistant", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavLinks({ inDialog = false }: { inDialog?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="flex flex-col gap-1">
      {LINKS.map((link) => {
        const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        const className = cn(
          "nav-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/80",
          active && "bg-white/10 text-white",
        );
        const item = (
          <Link href={link.href} className={className} aria-current={active ? "page" : undefined}>
            <link.icon size={18} aria-hidden />
            {link.label}
          </Link>
        );
        if (inDialog) {
          return (
            <Dialog.Close asChild key={link.href}>
              {item}
            </Dialog.Close>
          );
        }
        return <div key={link.href}>{item}</div>;
      })}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/" className="block rounded-xl px-2 py-1">
      <span className="flex items-center gap-2 font-display text-2xl text-white">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#c6a15a]" aria-hidden />
        ProjectHub
      </span>
      <span className="mt-1 block px-4 text-xs text-white/60">Marlow and Pine</span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <aside className="hidden bg-navy text-white md:flex md:min-h-screen md:flex-col md:px-3 md:py-5">
        <Brand />
        <div className="mt-6 flex-1">
          <NavLinks />
        </div>
        <p className="px-3 pb-2 text-xs text-white/50">Omnific Hand</p>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-line bg-surface/80 px-4 py-3 md:hidden">
          <Link href="/" className="font-display text-xl">
            ProjectHub
          </Link>
          <Dialog.Root>
            <Dialog.Trigger className="btn rounded-full border border-line bg-paper px-3 py-2 text-sm">
              Menu
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-[#1b2430]/40" />
              <Dialog.Content className="drawer-panel fixed inset-y-0 left-0 z-50 flex w-[min(100%,280px)] flex-col bg-navy p-4 text-white outline-none">
                <Dialog.Title className="sr-only">Menu</Dialog.Title>
                <Brand />
                <div className="mt-6 flex-1">
                  <NavLinks inDialog />
                </div>
                <Dialog.Close className="btn mt-4 rounded-full bg-white/10 px-3 py-2 text-sm text-white">
                  Close
                </Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </header>
        <main id="content" className="mx-auto w-full max-w-[1120px] px-4 py-5 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
