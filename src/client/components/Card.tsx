import type { ReactNode } from "react";

/** Cartão base das seções do painel. */
export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4">
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-neutral-300 uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}
