import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { UsersList, NewUserButton } from "@/components/users/users-list";

export default async function UsersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/users");
  if (!can(session.user.role, "users.manage")) redirect("/dashboard");

  return (
    <>
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola akun dan role pengguna sistem"
        breadcrumbs={[{ label: "Pengguna" }]}
        actions={<NewUserButton />}
      />
      <UsersList />
    </>
  );
}
