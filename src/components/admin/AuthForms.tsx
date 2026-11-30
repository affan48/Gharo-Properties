"use client";
import Link from "next/link";
import { useActionState } from "react";
import { changePassword, requestReset, resetPassword, signIn } from "@/app/admin/actions/auth";

const input = "w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";
const btn = "h-11 w-full rounded-md bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60";

function Msg({ s }: { s: { ok: boolean; message: string; email?: string } | null }) {
  if (!s) return null;
  return (
    <p role="alert" className={`rounded-md px-3 py-2 text-sm ${s.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
      {s.message}
    </p>
  );
}

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <label htmlFor="email" className="text-xs font-medium text-slate-700">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className={input} defaultValue={state?.email ?? ""} />
      </div>
      <div>
        <label htmlFor="password" className="text-xs font-medium text-slate-700">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
      </div>
      {!state && notice && <Msg s={{ ok: true, message: notice }} />}
      <Msg s={state} />
      <button className={btn} disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <p className="text-center text-xs">
        <Link href="/admin/forgot-password" className="text-slate-600 hover:text-slate-900 hover:underline">Forgot password?</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="email" className="text-xs font-medium text-slate-700">Staff email</label>
        <input id="email" name="email" type="email" required className={input} />
      </div>
      <Msg s={state} />
      <button className={btn} disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
      <p className="text-center text-xs">
        <Link href="/admin/login" className="text-slate-600 hover:underline">Back to sign in</Link>
      </p>
    </form>
  );
}

const PW_HINT = "At least 12 characters. Avoid repeated characters and your email name.";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, null);
  if (!token) return <Msg s={{ ok: false, message: "This reset link is incomplete. Request a new one." }} />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className="text-xs font-medium text-slate-700">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={200} className={input} />
        <p className="mt-1 text-[11px] text-slate-500">{PW_HINT}</p>
      </div>
      <div>
        <label htmlFor="confirm" className="text-xs font-medium text-slate-700">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={input} />
      </div>
      <Msg s={state} />
      <button className={btn} disabled={pending}>{pending ? "Saving…" : "Set password"}</button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, null);
  return (
    <form action={action} className="max-w-sm space-y-4">
      <div>
        <label htmlFor="current" className="text-xs font-medium text-slate-700">Current password</label>
        <input id="current" name="current" type="password" autoComplete="current-password" required className={input} />
      </div>
      <div>
        <label htmlFor="password" className="text-xs font-medium text-slate-700">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={200} className={input} />
        <p className="mt-1 text-[11px] text-slate-500">{PW_HINT}</p>
      </div>
      <div>
        <label htmlFor="confirm" className="text-xs font-medium text-slate-700">Confirm new password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={input} />
      </div>
      <Msg s={state} />
      <button className={btn} disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}
