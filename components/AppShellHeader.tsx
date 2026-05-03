import Image from "next/image";

import { UserMenu } from "@/components/UserMenu";

export function AppShellHeader() {
  return (
    <header
      data-app-shell-header
      className="flex h-16 items-center gap-3 border-b bg-background px-4 sm:px-6"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-md border border-brand-blue/20 bg-brand-blue/10 shadow-sm">
        <Image
          src="/LOGO_ANIMATED_ROCKET.svg"
          alt=""
          width={40}
          height={40}
          priority
        />
      </span>
      <span className="font-heading text-lg font-bold tracking-normal text-brand-blue-strong sm:text-xl">
        Future Maker Studio
      </span>
      <div className="ml-auto">
        <UserMenu />
      </div>
    </header>
  );
}
