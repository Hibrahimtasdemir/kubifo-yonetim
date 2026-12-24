"use client";

import { useMemo, useState } from "react";

type RecipientSelectionItem = {
  sourceId: string;
  sourceType: "guardian" | "association_member";
  name: string;
  email: string;
  sourceLabels: string[];
};

type RecipientSelectionPanelProps = {
  recipients: RecipientSelectionItem[];
  searchLabel: string;
  searchPlaceholder: string;
  selectedLabel: string;
  visibleLabel: string;
  selectVisibleLabel: string;
  clearSelectionLabel: string;
  sourceLabel: string;
  noResultsLabel: string;
};

function normalizeSearchValue(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replaceAll("ı", "i")
    .replaceAll("İ", "i")
    .toLocaleLowerCase("tr-TR");
}

export default function RecipientSelectionPanel({
  recipients,
  searchLabel,
  searchPlaceholder,
  selectedLabel,
  visibleLabel,
  selectVisibleLabel,
  clearSelectionLabel,
  sourceLabel,
  noResultsLabel,
}: RecipientSelectionPanelProps) {
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const normalizedQuery = normalizeSearchValue(query.trim());

  const filteredRecipients = useMemo(() => {
    if (!normalizedQuery) {
      return recipients;
    }

    return recipients.filter((recipient) => {
      const searchableText = normalizeSearchValue(
        [
          recipient.name,
          recipient.email,
          ...recipient.sourceLabels,
        ].join(" "),
      );

      return searchableText.includes(normalizedQuery);
    });
  }, [normalizedQuery, recipients]);

  const selectedCount = selectedIds.size;

  function toggleRecipient(sourceId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (next.has(sourceId)) {
        next.delete(sourceId);
      } else {
        next.add(sourceId);
      }

      return next;
    });
  }

  function selectVisibleRecipients() {
    setSelectedIds((current) => {
      const next = new Set(current);

      filteredRecipients.forEach((recipient) => {
        next.add(recipient.sourceId);
      });

      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-cyan-200 bg-cyan-50/40">
      {Array.from(selectedIds).map((sourceId) => (
        <input
          key={sourceId}
          type="hidden"
          name="recipientId"
          value={sourceId}
        />
      ))}

      <div className="border-b border-cyan-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="recipient-search"
              className="mb-2 block text-sm font-black text-slate-700"
            >
              {searchLabel}
            </label>

            <input
              id="recipient-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-500 focus:border-cyan-600 focus:ring-4 focus:ring-cyan-500/10"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectVisibleRecipients}
              disabled={filteredRecipients.length === 0}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2 text-sm font-black text-cyan-800 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {selectVisibleLabel}
            </button>

            <button
              type="button"
              onClick={clearSelection}
              disabled={selectedCount === 0}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {clearSelectionLabel}
            </button>
          </div>
        </div>

        <div
          aria-live="polite"
          className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold"
        >
          <span className="rounded-full bg-[#264253] px-3 py-1.5 text-white">
            {selectedLabel.replace("{count}", selectedCount.toString())}
          </span>

          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-600">
            {visibleLabel.replace(
              "{count}",
              filteredRecipients.length.toString(),
            )}
          </span>
        </div>
      </div>

      <div className="max-h-[360px] overflow-y-auto p-3">
        {filteredRecipients.length > 0 ? (
          <div className="grid gap-2 md:grid-cols-2">
            {filteredRecipients.map((recipient) => {
              const checked = selectedIds.has(recipient.sourceId);
              const checkboxId = `recipient-${recipient.sourceType}-${recipient.sourceId}`;

              return (
                <label
                  key={`${recipient.sourceType}-${recipient.email}`}
                  htmlFor={checkboxId}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    checked
                      ? "border-cyan-500 bg-white shadow-sm"
                      : "border-slate-200 bg-white/80 hover:border-cyan-300"
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRecipient(recipient.sourceId)}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300"
                    />

                    <div className="min-w-0">
                      <p className="break-words text-sm font-black text-slate-950">
                        {recipient.name}
                      </p>

                      <p className="mt-1 break-all text-xs font-semibold text-blue-700">
                        {recipient.email}
                      </p>

                      {recipient.sourceLabels.length > 0 && (
                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">
                          <span className="font-black text-slate-600">
                            {sourceLabel}: {" "}
                          </span>
                          {recipient.sourceLabels.slice(0, 2).join(" · ")}
                          {recipient.sourceLabels.length > 2
                            ? ` +${recipient.sourceLabels.length - 2}`
                            : ""}
                        </p>
                      )}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm font-semibold text-slate-500">
            {noResultsLabel}
          </div>
        )}
      </div>
    </div>
  );
}