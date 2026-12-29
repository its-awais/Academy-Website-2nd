import { useRef, type ReactNode } from "react";
import { useFormEntrance } from "../hooks/useAuthAnimations";

export default function AuthCard({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useFormEntrance(ref);
  return (
    <div ref={ref} className="grid gap-5">
      <header data-enter>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
        {intro && <p className="mt-2 text-sm text-slate-600">{intro}</p>}
      </header>
      {children}
    </div>
  );
}
