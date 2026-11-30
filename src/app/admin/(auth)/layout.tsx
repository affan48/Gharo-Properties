import { isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-7 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">Gharo Properties</p>
        {isDatabaseConfigured() ? children : <p className="mt-4 text-sm text-slate-600">The admin panel is unavailable: the server has no database connection configured.</p>}
      </div>
    </div>
  );
}
