import type { Metadata } from "next";
import { ToastProvider } from "@/components/admin/ui";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin — Gharo Properties" },
  robots: { index: false, follow: false, nocache: true },
};

/** Separate, minimal SaaS-style shell — none of the public site's cinematic layers load here. */
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin min-h-[100dvh] bg-slate-50 font-sans text-slate-900 antialiased [color-scheme:light]">
      <ToastProvider>{children}</ToastProvider>
    </div>
  );
}
