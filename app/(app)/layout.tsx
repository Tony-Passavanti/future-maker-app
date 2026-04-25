import { AppShellHeader } from "@/components/AppShellHeader";

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <AppShellHeader />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
