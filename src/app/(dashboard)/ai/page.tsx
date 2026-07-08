import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { AiInsights } from "@/components/ai/ai-insights";

export default async function AiPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/ai");
  if (!can(session.user.role, "ai.view")) redirect("/dashboard");

  return <AiInsights />;
}
