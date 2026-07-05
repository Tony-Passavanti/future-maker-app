"use client";

import { Gamepad2, UserCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppShellPrimaryNav() {
  const pathname = usePathname();
  const showMyGames = pathname !== "/my-account";

  return (
    <nav
      aria-label="Primary"
      className="ml-3 hidden items-center gap-1 md:flex"
    >
      {showMyGames ? (
        <Link
          href="/my-games"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2"
        >
          <Gamepad2 className="size-4" aria-hidden="true" />
          My Games
        </Link>
      ) : null}
      <Link
        href="/my-account"
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2"
      >
        <UserCircle className="size-4" aria-hidden="true" />
        Account
      </Link>
    </nav>
  );
}
