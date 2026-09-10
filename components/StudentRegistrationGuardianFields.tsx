"use client";

import { useState } from "react";
import SectionCard from "@/components/ui/SectionCard";

type GuardianSource = "" | "new" | "sibling";

type SiblingStudentOption = {
  id: string;
  name: string;
};

type GuardianLabels = {
  sectionEyebrow: string;
  sectionTitle: string;
  sourceLegend: string;
  newTitle: string;
  newDescription: string;
  siblingTitle: string;
  siblingDescription: string;
  siblingLabel: string;
  siblingPlaceholder: string;
  siblingEmpty: string;
  firstNameLabel: string;
  firstNamePlaceholder: string;
  lastNameLabel: string;
  lastNamePlaceholder: string;
  streetAddressLabel: string;
  streetAddressPlaceholder: string;
  postalCodeLabel: string;
  postalCodePlaceholder: string;
  cityLabel: string;
  cityPlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
};

type StudentRegistrationGuardianFieldsProps = {
  siblingStudents: SiblingStudentOption[];
  labels: GuardianLabels;
};

const labelClassName = "mb-2 block text-sm font-bold text-slate-800";

const controlClassName =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

export default function StudentRegistrationGuardianFields({
  siblingStudents,
  labels,
}: StudentRegistrationGuardianFieldsProps) {
  const [guardianSource, setGuardianSource] = useState<GuardianSource>("");
  const siblingAvailable = siblingStudents.length > 0;

  const optionClassName = (
    value: Exclude<GuardianSource, "">,
    disabled = false
  ) => {
    const selected = guardianSource === value;

    return [
      "relative flex min-h-28 items-start gap-3 rounded-2xl border p-4 shadow-sm transition duration-200 sm:p-5",
      selected
        ? "border-[#264253]/40 bg-[#edf4f7] ring-1 ring-[#264253]/10"
        : "border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50",
      disabled
        ? "cursor-not-allowed bg-slate-50 opacity-60 hover:border-slate-300 hover:bg-slate-50"
        : "cursor-pointer",
    ]
      .filter(Boolean)
      .join(" ");
  };

  return (
    <SectionCard eyebrow={labels.sectionEyebrow} title={labels.sectionTitle}>
      <fieldset>
        <legend className="sr-only">{labels.sourceLegend}</legend>

        <div className="grid gap-3 md:grid-cols-2">
          <label className={optionClassName("new")}>
            <input
              type="radio"
              name="guardianSource"
              value="new"
              required
              checked={guardianSource === "new"}
              onChange={() => setGuardianSource("new")}
              className="mt-1 h-4 w-4 shrink-0 accent-[#264253]"
            />

            <span className="min-w-0">
              <span className="block font-black text-slate-950">
                {labels.newTitle}
              </span>

              <span className="mt-1 block text-sm leading-6 text-slate-600">
                {labels.newDescription}
              </span>
            </span>
          </label>

          <label className={optionClassName("sibling", !siblingAvailable)}>
            <input
              type="radio"
              name="guardianSource"
              value="sibling"
              required
              disabled={!siblingAvailable}
              checked={guardianSource === "sibling"}
              onChange={() => setGuardianSource("sibling")}
              className="mt-1 h-4 w-4 shrink-0 accent-[#264253]"
            />

            <span className="min-w-0">
              <span className="block font-black text-slate-950">
                {labels.siblingTitle}
              </span>

              <span className="mt-1 block text-sm leading-6 text-slate-600">
                {siblingAvailable
                  ? labels.siblingDescription
                  : labels.siblingEmpty}
              </span>
            </span>
          </label>
        </div>
      </fieldset>

      {guardianSource === "sibling" && (
        <div className="mt-5 rounded-2xl border border-[#264253]/30 bg-[#edf4f7] p-4 shadow-sm sm:p-5">
          <label htmlFor="siblingStudentId" className={labelClassName}>
            {labels.siblingLabel} *
          </label>

          <select
            id="siblingStudentId"
            name="siblingStudentId"
            required
            defaultValue=""
            className={controlClassName}
          >
            <option value="" disabled>
              {labels.siblingPlaceholder}
            </option>

            {siblingStudents.map((student) => (
              <option key={student.id} value={student.id}>
                {student.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {guardianSource === "new" && (
        <div className="mt-5 grid min-w-0 gap-5 md:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="guardianFirstName" className={labelClassName}>
              {labels.firstNameLabel} *
            </label>

            <input
              id="guardianFirstName"
              name="guardianFirstName"
              required
              maxLength={100}
              autoComplete="given-name"
              placeholder={labels.firstNamePlaceholder}
              className={controlClassName}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="guardianLastName" className={labelClassName}>
              {labels.lastNameLabel} *
            </label>

            <input
              id="guardianLastName"
              name="guardianLastName"
              required
              maxLength={100}
              autoComplete="family-name"
              placeholder={labels.lastNamePlaceholder}
              className={controlClassName}
            />
          </div>

          <div className="min-w-0 md:col-span-2">
            <label htmlFor="guardianStreetAddress" className={labelClassName}>
              {labels.streetAddressLabel} *
            </label>

            <input
              id="guardianStreetAddress"
              name="guardianStreetAddress"
              required
              maxLength={250}
              autoComplete="street-address"
              placeholder={labels.streetAddressPlaceholder}
              className={controlClassName}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="guardianPostalCode" className={labelClassName}>
              {labels.postalCodeLabel} *
            </label>

            <input
              id="guardianPostalCode"
              name="guardianPostalCode"
              required
              maxLength={20}
              autoComplete="postal-code"
              placeholder={labels.postalCodePlaceholder}
              className={controlClassName}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="guardianCity" className={labelClassName}>
              {labels.cityLabel} *
            </label>

            <input
              id="guardianCity"
              name="guardianCity"
              required
              maxLength={100}
              autoComplete="address-level2"
              placeholder={labels.cityPlaceholder}
              className={controlClassName}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="guardianPhone" className={labelClassName}>
              {labels.phoneLabel} *
            </label>

            <input
              id="guardianPhone"
              name="guardianPhone"
              type="tel"
              required
              maxLength={50}
              autoComplete="tel"
              placeholder={labels.phonePlaceholder}
              className={controlClassName}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="guardianEmail" className={labelClassName}>
              {labels.emailLabel}
            </label>

            <input
              id="guardianEmail"
              name="guardianEmail"
              type="email"
              maxLength={250}
              autoComplete="email"
              placeholder={labels.emailPlaceholder}
              className={controlClassName}
            />
          </div>
        </div>
      )}
    </SectionCard>
  );
}
