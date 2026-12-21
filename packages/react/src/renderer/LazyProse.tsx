import { lazy, Suspense } from "react";
const Markdown = lazy(() =>
  import("./Prose").then((m) => ({ default: m.Prose })),
);
export function Prose({ children }: { children: string }) {
  return (
    <Suspense
      fallback={
        <div className="prose" aria-busy="true">
          {children}
        </div>
      }
    >
      <Markdown>{children}</Markdown>
    </Suspense>
  );
}
