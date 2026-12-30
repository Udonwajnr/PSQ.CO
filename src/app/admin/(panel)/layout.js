import { Suspense } from "react";
import Link from "next/link";
import { roleLabels } from "@/config/staff-labels";
import { getSession } from "@/server/auth/session";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminNotice } from "@/components/admin/notice";
import { PersonMenu } from "@/components/admin/person-menu";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

/**
 * The frame only. It shows each person the sections they may open, which is a convenience: a layout
 * does not run again between pages, so every page and every service checks access itself.
 */
export default function AdminPanelLayout({ children }) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <Suspense
          fallback={<div className="w-(--sidebar-width) shrink-0 border-r bg-sidebar max-md:hidden" />}
        >
          <StaffSidebar />
        </Suspense>
        <SidebarInset id="main" tabIndex={-1} className="min-w-0 outline-none">
          <div className="flex h-14 items-center gap-3 border-b px-4">
            <SidebarTrigger className="max-md:size-11" />
            <Link href="/" className="ml-auto text-sm underline-offset-4 hover:underline">
              View store
            </Link>
            <Suspense fallback={<div className="size-9 rounded-full bg-secondary" />}>
              <CurrentPerson />
            </Suspense>
          </div>
          <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">{children}</div>
        </SidebarInset>
        <AdminNotice />
      </SidebarProvider>
    </TooltipProvider>
  );
}

async function StaffSidebar() {
  const session = await getSession();
  return <AdminSidebar staff={session && { permissions: session.actor.permissions }} />;
}

async function CurrentPerson() {
  const session = await getSession();
  if (!session) return null;
  const { firstName, lastName, email } = session.profile;
  return <PersonMenu name={`${firstName} ${lastName}`} email={email} role={roleLabels[session.actor.role]} />;
}
