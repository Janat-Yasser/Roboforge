// Copyright (c) 2026 Janat Yasser. All rights reserved.
/** Opening of an index page: a statement on the left, what it means on the right. */
export function PageHead({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="site grid gap-6 pb-12 pt-14 sm:pt-20 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
      <h1 className="display text-[clamp(40px,6.2vw,88px)]">{title}</h1>
      <div className="max-w-[52ch] self-end text-[17px] leading-relaxed text-muted">{children}</div>
    </div>
  );
}
