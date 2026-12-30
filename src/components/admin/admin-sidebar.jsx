"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNav } from "@/config/admin-navigation";
import { siteConfig } from "@/config/site";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

/** `staff` is null when the session has just ended; the page is already redirecting then. */
export function AdminSidebar({ staff }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const groups = adminNav
    .map((group) => ({
      ...group,
      items: group.items.filter(
        ({ permission }) => staff && (!permission || staff.permissions.includes(permission)),
      ),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-4 group-data-[collapsible=icon]:hidden">
        <span className="truncate font-semibold" translate="no">
          {siteConfig.name}
        </span>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Admin">
          {groups.map((group) => (
            <SidebarGroup key={group.title}>
              <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <NavButton
                        item={item}
                        active={
                          pathname === item.href ||
                          (item.href !== "/admin" && pathname.startsWith(`${item.href}/`))
                        }
                        onNavigate={() => setOpenMobile(false)}
                      />
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}

function NavButton({ item, active, onNavigate }) {
  const Icon = item.icon;
  const content = (
    <>
      <Icon aria-hidden="true" />
      <span>{item.label}</span>
    </>
  );

  if (!item.ready) {
    return (
      <SidebarMenuButton disabled title={`${item.label} is not built yet`}>
        {content}
      </SidebarMenuButton>
    );
  }
  return (
    <SidebarMenuButton
      isActive={active}
      tooltip={item.label}
      render={<Link href={item.href} aria-current={active ? "page" : undefined} onClick={onNavigate} />}
    >
      {content}
    </SidebarMenuButton>
  );
}
