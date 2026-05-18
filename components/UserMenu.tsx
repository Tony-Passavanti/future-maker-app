"use client";

import { LogOut, UserCircle } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";

import { signOut } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu() {
  // Server action runs via form submission (preserves progressive enhancement
  // and Next's revalidation hooks). Base UI's menu item swallows the nested
  // submit button's default action, so we trigger form submission from the
  // item's onClick — this fires for both mouse and keyboard activation.
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" aria-label="Account menu" />
        }
      >
        <UserCircle data-icon="inline-start" />
        Account
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem render={<Link href="/my-account" />}>
          <UserCircle className="size-4" aria-hidden="true" />
          My Account
        </DropdownMenuItem>
        <form ref={formRef} action={signOut}>
          <DropdownMenuItem onClick={() => formRef.current?.requestSubmit()}>
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
