import { Gamepad2, UserCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { UserMenu } from "@/components/UserMenu";

export function AppShellHeader() {
  return (
    <header
      data-app-shell-header
      className="bg-background/95 supports-[backdrop-filter]:bg-background/85 sticky top-0 z-40 border-b backdrop-blur"
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link
          href="/my-games"
          className="focus-visible:ring-ring/50 flex min-w-0 items-center gap-3 focus:outline-none focus-visible:ring-2"
        >
          <span className="border-brand-blue/20 bg-brand-blue/10 flex size-11 shrink-0 items-center justify-center rounded-lg border shadow-sm">
            <Image
              src="/LOGO_ANIMATED_ROCKET.svg"
              alt=""
              width={40}
              height={40}
              priority
            />
          </span>
          <span className="font-heading text-brand-blue-strong truncate text-lg font-bold tracking-normal sm:text-xl">
            Future Maker Studio
          </span>
        </Link>
        <nav
          aria-label="Primary"
          className="ml-3 hidden items-center gap-1 md:flex"
        >
          <Link
            href="/my-games"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2"
          >
            <Gamepad2 className="size-4" aria-hidden="true" />
            My Games
          </Link>
          <Link
            href="/my-account"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2"
          >
            <UserCircle className="size-4" aria-hidden="true" />
            Account
          </Link>
        </nav>
        <div className="ml-auto">
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
