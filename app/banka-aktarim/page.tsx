import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import BankCsvPreview from "./BankCsvPreview";

export default async function BankImportPage() {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const german = locale === "de";

  return (
    <main>
      <PageHeader
        eyebrow="BANK-01"
        title={german ? "Bankauszug importieren" : "Banka Dökümü Aktarımı"}
        description={
          german
            ? "Sparkasse-CSV prüfen, bevor Buchungen zugeordnet werden."
            : "Sparkasse CSV dosyasını ödeme eşleştirmesinden önce kontrol edin."
        }
      />
      <BankCsvPreview german={german} />
    </main>
  );
}