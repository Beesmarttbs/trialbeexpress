import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/dashboard/page-header";
import { UserDetail } from "@/components/users/user-detail";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/users");
  if (!can(session.user.role, "users.manage")) redirect("/dashboard");

  const { id } = await params;

  return (
    <>
      <PageHeader
        title="Detail Pengguna"
        breadcrumbs={[
          { label: "Pengguna", href: "/users" },
          { label: "Detail" },
        ]}
      />
      <UserDetail id={id} />
    </>
  );
}
