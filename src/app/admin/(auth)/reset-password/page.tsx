import { ResetForm } from "@/components/admin/AuthForms";

export const metadata = { title: "Set new password", robots: { index: false } };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="mb-6 mt-2 text-xl font-semibold">Set a new password</h1>
      <ResetForm token={typeof token === "string" ? token : ""} />
    </>
  );
}
