import { db } from "@/lib/db";
import { LandingPageContent } from "./landing-page-content";

async function getSettings(): Promise<Record<string, string>> {
  try {
    const rows = await db.setting.findMany({ where: { group: "landing_page" } });
    const result: Record<string, string> = {};
    for (const r of rows) result[r.key] = r.value;
    return result;
  } catch {
    return {};
  }
}

export default async function LandingPage() {
  const settings = await getSettings();
  return <LandingPageContent settings={settings} />;
}
