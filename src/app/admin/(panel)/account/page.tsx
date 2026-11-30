import { getStaff } from "@/lib/admin/auth";
import { redirect } from "next/navigation";
import { Card, PageHeader } from "@/components/admin/ui";
import { ChangePasswordForm } from "@/components/admin/AuthForms";
import { ROLE_LABEL } from "@/lib/admin/permissions";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  return (
    <>
      <PageHeader title="My account" description={`${staff.email} · ${staff.roles.map((r) => ROLE_LABEL[r]).join(", ")}`} />
      <Card title="Change password">
        <ChangePasswordForm />
      </Card>
    </>
  );
}
