import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function MyGamesLoadingSkeleton() {
  return (
    <main
      data-testid="my-games-loading"
      className="flex flex-1 flex-col items-center gap-6 p-6"
    >
      <div className="flex w-full max-w-3xl items-center justify-between">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-8 w-24" />
      </div>
      <ul className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <li key={item}>
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-24" />
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}

export function EditorLoadingSkeleton() {
  return (
    <main
      data-testid="editor-loading"
      className="flex flex-1 flex-col gap-4 p-6"
    >
      <div className="space-y-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-5">
        <section className="bg-muted flex min-h-[420px] rounded-lg border lg:col-span-3">
          <div className="flex h-full w-full flex-col gap-3 p-3">
            <div className="flex justify-end">
              <Skeleton className="h-8 w-20" />
            </div>
            <Skeleton className="min-h-0 flex-1" />
          </div>
        </section>
        <section className="flex min-h-[320px] flex-col gap-6 rounded-lg border p-4 lg:col-span-2">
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
