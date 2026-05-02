import Image from "next/image";

import { UserMenu } from "@/components/UserMenu";

export function AppShellHeader() {
  return (
    <header
      data-app-shell-header
      className="flex h-14 items-center gap-3 border-b px-6"
    >
      <Image
        src="/LOGO_ANIMATED_ROCKET.svg"
        alt="Future Maker Studio"
        width={40}
        height={40}
        priority
      />
      <span className="text-lg font-semibold tracking-tight">
        Future Maker Studio
      </span>
      <div className="ml-auto">
        <UserMenu />
      </div>
    </header>
  );
}
