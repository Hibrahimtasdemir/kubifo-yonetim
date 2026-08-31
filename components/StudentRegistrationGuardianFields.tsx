"use client";

import { useState } from "react";
import SectionCard from "@/components/ui/SectionCard";

type GuardianSource =
  | ""
  | "new"
  | "sibling";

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

export default function StudentRegistrationGuardianFields({
  siblingStudents,
  labels,
}: StudentRegistrationGuardianFieldsProps) {
  const [
    guardianSource,
    setGuardianSource,
  ] = useState<GuardianSource>("");

  const siblingAvailable =
    siblingStudents.length > 0;

  const optionClassName = (
    value: Exclude<
      GuardianSource,
      ""
    >,
    disabled = false,
  ) => {
    const selected =
      guardianSource === value;

    return [
      "relative flex min-h-28 cursor-pointer items-start gap-3 rounded-2xl border p-4 transition sm:p-5",
      selected
        ? "border-blue-400 bg-blue-50 ring-4 ring-blue-500/10"
        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
      disabled
        ? "cursor-not-allowed opacity-60 hover:border-slate-200 hover:bg-white"
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  };

  return (
    <SectionCard
      eyebrow={labels.sectionEyebrow}
      title={labels.sectionTitle}
    >
      <fieldset>
        <legend className="sr-only">
          {labels.sourceLegend}
        </legend>

        <div className="grid gap-3 md:grid-cols-2">
          <label
            className={optionClassName(
              "new",
            )}
          >
            <input
              type="radio"
              name="guardianSource"
              value="new"
              required
              checked={
                guardianSource ===
                "new"
              }
              onChange={() =>
                setGuardianSource(
                  "new",
                )
              }
              className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
            />

            <span className="min-w-0">
              <span className="block font-black text-slate-950">
                {labels.newTitle}
              </span>

              <span className="mt-1 block text-sm leading-6 text-slate-600">
                {
                  labels.newDescription
                }
              </span>
            </span>
          </label>

          <label
            className={optionClassName(
              "sibling",
              !siblingAvailable,
            )}
          >
            <input
              type="radio"
              name="guardianSource"
              value="sibling"
              required
              disabled={
                !siblingAvailable
              }
              checked={
                guardianSource ===
                  "sibling"
              }
              onChange={() =>
                setGuardianSource(
                  "sibling",
                )
              }
              className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
            />

            <span className="min-w-0">
              <span className="block font-black text-slate-950">
                {
                  labels.siblingTitle
                }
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

      {guardianSource ===
        "sibling" && (
        <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5">
          <label
            htmlFor="siblingStudentId"
            className="mb-2 block text-sm font-bold text-slate-800"
          >
            {labels.siblingLabel} *
          </label>

          <select
            id="siblingStudentId"
            name="siblingStudentId"
            required
            defaultValue=""
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
          >
            <option
              value=""
              disabled
            >
              {
                labels.siblingPlaceholder
              }
            </option>

            {siblingStudents.map(
              (student) => (
                <option
                  key={student.id}
                  value={student.id}
                >
                  {student.name}
                </option>
              ),
            )}
          </select>
        </div>
      )}

      {guardianSource === "new" && (
        <div className="mt-5 grid min-w-0 gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <label
              htmlFor="guardianFirstName"
              className="mb-2 block text-sm font-semibold"
            >
              {
                labels.firstNameLabel
              }{" "}
              *
            </label>

            <input
              id="guardianFirstName"
              name="guardianFirstName"
              required
              maxLength={100}
              placeholder={
                labels.firstNamePlaceholder
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="guardianLastName"
              className="mb-2 block text-sm font-semibold"
            >
              {
                labels.lastNameLabel
              }{" "}
              *
            </label>

            <input
              id="guardianLastName"
              name="guardianLastName"
              required
              maxLength={100}
              placeholder={
                labels.lastNamePlaceholder
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="min-w-0 md:col-span-2">
            <label
              htmlFor="guardianStreetAddress"
              className="mb-2 block text-sm font-semibold"
            >
              {
                labels.streetAddressLabel
              }{" "}
              *
            </label>

            <input
              id="guardianStreetAddress"
              name="guardianStreetAddress"
              required
              maxLength={250}
              placeholder={
                labels.streetAddressPlaceholder
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="guardianPostalCode"
              className="mb-2 block text-sm font-semibold"
            >
              {
                labels.postalCodeLabel
              }{" "}
              *
            </label>

            <input
              id="guardianPostalCode"
              name="guardianPostalCode"
              required
              maxLength={20}
              autoComplete="postal-code"
              placeholder={
                labels.postalCodePlaceholder
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="guardianCity"
              className="mb-2 block text-sm font-semibold"
            >
              {labels.cityLabel} *
            </label>

            <input
              id="guardianCity"
              name="guardianCity"
              required
              maxLength={100}
              autoComplete="address-level2"
              placeholder={
                labels.cityPlaceholder
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="guardianPhone"
              className="mb-2 block text-sm font-semibold"
            >
              {labels.phoneLabel} *
            </label>

            <input
              id="guardianPhone"
              name="guardianPhone"
              type="tel"
              required
              maxLength={50}
              autoComplete="tel"
              placeholder={
                labels.phonePlaceholder
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="guardianEmail"
              className="mb-2 block text-sm font-semibold"
            >
              {labels.emailLabel}
            </label>

            <input
              id="guardianEmail"
              name="guardianEmail"
              type="email"
              maxLength={250}
              autoComplete="email"
              placeholder={
                labels.emailPlaceholder
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>
        </div>
      )}
    </SectionCard>
  );
}
