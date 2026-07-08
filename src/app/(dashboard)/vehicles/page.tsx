import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { VehiclesList } from "./vehicles-list";

export default async function VehiclesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  return <VehiclesList />;
}
