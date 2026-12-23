import Link from "next/link";

import type {
  BankPaymentOrigin,
} from "@/lib/bank-import/get-bank-payment-origin";

type Props = {
  origin: BankPaymentOrigin;
  german: boolean;
};

export default function BankPaymentOriginNotice({
  origin,
  german,
}: Props) {
  const t = german
    ? {
        activeTitle: "Mit Bankbewegung verknüpft",
        activeDescription:
          "Diese Zahlung wurde aus einer Bankbewegung erstellt. Zur Stornierung muss die entsprechende Zuordnung aufgehoben werden.",
        reversedTitle: "Bankzuordnung aufgehoben",
        reversedDescription:
          "Die Bankzuordnung wurde aufgehoben und die Zahlung storniert. Der Vorgang bleibt im Prüfverlauf erhalten.",
        open: "Zur Bankbewegung",
        switchRole:
          "Wechseln Sie zur Verwaltungs- oder Finanzansicht, um die Bankbewegung zu öffnen.",
        unavailableTitle: "Bankzuordnung konnte nicht geprüft werden",
        unavailableDescription:
          "Die Zahlung kann derzeit nicht sicher storniert werden. Laden Sie die Seite erneut oder wenden Sie sich an die Verwaltung.",
      }
    : {
        activeTitle: "Banka hareketi ile eşleştirildi",
        activeDescription:
          "Bu ödeme bir banka hareketinden oluşturulmuştur. İptal etmek için ilgili banka hareketinin eşleştirmesini geri almalısınız.",
        reversedTitle: "Banka eşleştirmesi geri alındı",
        reversedDescription:
          "Banka eşleştirmesi geri alındı ve ödeme iptal edildi. Kayıt denetim geçmişinde korunmaktadır.",
        open: "Banka Hareketine Git",
        switchRole:
          "Banka hareketini açmak için yönetici veya finans görünümüne geçin.",
        unavailableTitle: "Banka eşleştirmesi kontrol edilemedi",
        unavailableDescription:
          "Ödeme şu anda güvenli şekilde iptal edilemiyor. Sayfayı yenileyin veya yöneticiyle iletişime geçin.",
      };

  if (origin.kind === "none") {
    return null;
  }

  if (origin.kind === "unavailable") {
    return (
      <div
        role="alert"
        className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900"
      >
        <p className="font-bold">
          {t.unavailableTitle}
        </p>

        <p className="text-sm leading-6">
          {t.unavailableDescription}
        </p>
      </div>
    );
  }

  const active = origin.kind === "active";

  return (
    <div
      className={`space-y-3 rounded-2xl border p-5 ${
        active
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : "border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      <p className="font-bold">
        {active ? t.activeTitle : t.reversedTitle}
      </p>

      <p className="text-sm leading-6">
        {active ? t.activeDescription : t.reversedDescription}
      </p>

      {origin.canOpenBankTransaction ? (
        <div className="flex justify-end">
          <Link
            href={`/banka-hareketleri/${encodeURIComponent(origin.transactionId)}`}
            prefetch={false}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-slate-700"
          >
            {t.open}
          </Link>
        </div>
      ) : (
        <p className="text-sm font-medium">
          {t.switchRole}
        </p>
      )}
    </div>
  );
}
