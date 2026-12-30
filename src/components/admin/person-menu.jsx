"use client";

import Link from "next/link";
import { useState } from "react";
import { sendJson } from "@/lib/api";
import { leaveTo } from "@/lib/leave-to";
import { announce } from "@/components/admin/notice";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function PersonMenu({ name, email, role }) {
  const [leaving, setLeaving] = useState(false);
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  async function signOut() {
    if (leaving) return;
    setLeaving(true);
    try {
      await sendJson("/api/auth/logout");
      await leaveTo("/admin/login");
    } catch (error) {
      announce(error.message);
      setLeaving(false);
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Your account, ${name}`}
        className="grid size-9 place-items-center rounded-full bg-foreground text-xs font-medium text-background max-md:size-11"
      >
        {initials}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate text-sm font-medium text-foreground">{name}</span>
            <span className="block truncate font-normal">{email}</span>
            <span className="block font-normal">{role}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/account/profile" />}>Your details</DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/admin/security" />}>Security</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem closeOnClick={false} onClick={signOut}>
          {leaving ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
