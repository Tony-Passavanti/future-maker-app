"use client";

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
        render={<Button variant="outline" size="sm" aria-label="Account menu" />}
      >
        Account
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <form ref={formRef} action={signOut}>
          <DropdownMenuItem
            onClick={() => formRef.current?.requestSubmit()}
          >
            Sign out
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
