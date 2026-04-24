// Placeholder landing after onboarding. Slice D3 replaces this with the
// authenticated app shell + games list.
export default function MyGamesPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">My Games</h1>
      <p className="text-muted-foreground text-sm">
        Your games will appear here. The app shell lands in Slice D3.
      </p>
    </main>
  );
}
