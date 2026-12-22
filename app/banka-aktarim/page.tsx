import Link from "next/link";
import { getLocale } from "next-intl/server";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";

import PageHeader from "@/components/ui/PageHeader";
import BankCsvPreview from "./BankCsvPreview";

const navigationButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-100";

export default async function BankImportPage() {

  await requireBankAccess();

  const locale = await getLocale();

  const german = locale === "de";

  return (
    <main>

      <PageHeader
        eyebrow="BANK-01"
        title={
          german
            ? "Bankauszug importieren"
            : "Banka Dökümü Aktarımı"
        }
        description={
          german
            ? "Sparkasse-CSV prüfen, bevor Buchungen zugeordnet werden."
            : "Sparkasse CSV dosyasını ödeme eşleştirmesinden önce kontrol edin."
        }
        actions={
          <>

            <Link
              href="/banka-hareketleri"
              prefetch={false}
              className={navigationButtonClass}
            >
              {german
                ? "Bankbewegungen"
                : "Banka Hareketleri"}
            </Link>

            <Link
              href="/banka-hareketleri/aktarim-gecmisi"
              prefetch={false}
              className={navigationButtonClass}
            >
              {german
                ? "Importverlauf"
                : "Aktarım Geçmişi"}
            </Link>

          </>
        }
      />

      <BankCsvPreview german={german} />

    </main>
  );
}