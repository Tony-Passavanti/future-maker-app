import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function MyGamesLoadingSkeleton() {
  return (
    <main
      data-testid="my-games-loading"
      className="bg-muted/20 flex flex-1 flex-col items-center p-4 sm:p-6"
    >
      <div className="flex w-full max-w-6xl flex-col gap-6">
        <section className="border-border/70 bg-card rounded-lg border p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <Skeleton className="h-9 w-48" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-14 w-24" />
              <Skeleton className="h-8 w-28" />
            </div>
          </div>
        </section>
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <li key={item}>
              <Card className="border-border/70 h-full rounded-lg border shadow-sm">
                <CardHeader>
                  <Skeleton className="h-6 w-36" />
                  <Skeleton className="h-4 w-28" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-8 w-full" />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export function EditorLoadingSkeleton() {
  return (
    <main
      data-testid="editor-loading"
      className="bg-muted/20 flex flex-1 flex-col gap-5 p-4 sm:p-6"
    >
      <div className="space-y-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-5">
        <section className="border-border/70 bg-card flex min-h-[420px] rounded-lg border shadow-sm lg:col-span-3">
          <div className="flex h-full w-full flex-col gap-3 p-3 sm:p-4">
            <div className="flex justify-end">
              <Skeleton className="h-8 w-20" />
            </div>
            <Skeleton className="min-h-0 flex-1" />
          </div>
        </section>
        <section className="border-border/70 bg-card flex min-h-[320px] flex-col gap-6 rounded-lg border p-4 shadow-sm lg:col-span-2">
          <div className="space-y-2">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-4 w-full" />
          </div>
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-24 w-full" />
        </section>
      </div>
    </main>
  );
}
