import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import {
  isMembershipFeePeriod,
  isMembershipSupportLevel,
  type MembershipFeePeriod,
  type MembershipSupportLevel,
} from "@/lib/membership/support-levels";
import { supabaseAdmin } from "@/lib/supabase/admin";
import MembershipSupportSelector from "@/components/members/MembershipSupportSelector";
import { updateAssociationMemberFeePlan } from "./actions";

type EditMemberFeePlanPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type MemberFeePlan = {
  id: string;
  first_name: string;
  last_name: string;
  status: "active" | "inactive";
  membership_support_level: string;
  membership_fee_amount: number | string;
  membership_fee_period: string;
};

export default async function EditMemberFeePlanPage({
  params,
  searchParams,
}: EditMemberFeePlanPageProps) {
  await requirePermission("association.members.manage");

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("association_members")
    .select(
      "id, first_name, last_name, status, membership_support_level, membership_fee_amount, membership_fee_period"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const member = data as MemberFeePlan;

  if (member.status !== "active") {
    notFound();
  }

  const defaultLevel: MembershipSupportLevel =
    isMembershipSupportLevel(member.membership_support_level)
      ? member.membership_support_level
      : "custom";

  const defaultPeriod: MembershipFeePeriod =
    isMembershipFeePeriod(member.membership_fee_period)
      ? member.membership_fee_period
      : "monthly";

  const defaultAmount = Number(member.membership_fee_amount);

  const fullName =
    `${member.first_name} ${member.last_name}`.trim();

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href={`/uyeler/${member.id}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Üye detayına dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
            ÜYELİK AİDATI
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Aidat Planını Düzenle
          </h1>

          <p className="mt-2 text-slate-500">
            {fullName} için üyelik aidatı ve gönüllü destek seviyesini
            güncelliyorsun.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Aidat planı güncellenemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={updateAssociationMemberFeePlan}
          className="rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <input
            type="hidden"
            name="memberId"
            value={member.id}
          />

          <MembershipSupportSelector
            defaultLevel={defaultLevel}
            defaultPeriod={defaultPeriod}
            defaultAmount={
              Number.isFinite(defaultAmount)
                ? defaultAmount
                : undefined
            }
          />

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href={`/uyeler/${member.id}`}
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 hover:bg-slate-50"
            >
              Vazgeç
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-[#264253] px-5 py-3 font-bold text-white hover:bg-[#1b3140]"
            >
              Aidat Planını Kaydet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}