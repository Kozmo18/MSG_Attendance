import { getT } from "@/lib/i18n-server";
import { requireUser } from "@/lib/auth";
import { PageTitle } from "@/components/page-title";
import { Denied } from "@/components/ui";
import { ScanStation } from "./station";

export default async function ScanPage() {
  const { role } = await requireUser();
  if (!["system_admin", "gatekeeper"].includes(role)) return <Denied what="the scan station" />;
  const t = await getT();
  return (
    <>
      <PageTitle title={t("Scan station")} description={t("Scan a card or type its code and press Enter. The system decides IN or OUT from the card's last record.")} />
      <ScanStation canClose={role === "system_admin"} />
    </>
  );
}
