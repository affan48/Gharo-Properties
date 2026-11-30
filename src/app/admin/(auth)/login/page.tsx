import { LoginForm } from "@/components/admin/AuthForms";

export const metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  return (
    <>
      <h1 className="mb-6 mt-2 text-xl font-semibold">Admin sign in</h1>
      <LoginForm next={next} notice={reset ? "Password updated. Sign in with your new password." : undefined} />
    </>
  );
}
