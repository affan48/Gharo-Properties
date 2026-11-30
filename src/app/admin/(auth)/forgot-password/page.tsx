import { ForgotForm } from "@/components/admin/AuthForms";

export const metadata = { title: "Reset password" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="mb-2 mt-2 text-xl font-semibold">Reset your password</h1>
      <p className="mb-6 text-sm text-slate-500">We will email a secure reset link.</p>
      <ForgotForm />
    </>
  );
}
