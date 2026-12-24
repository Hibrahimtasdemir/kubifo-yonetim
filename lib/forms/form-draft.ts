export type FormDraftValue = string | boolean | string[];
export type FormDraft = Map<string, FormDraftValue>;

const SKIPPED_INPUT_TYPES = new Set([
  "hidden",
  "password",
  "file",
  "submit",
  "button",
  "reset",
  "image",
]);

type DraftField =
  | HTMLInputElement
  | HTMLSelectElement
  | HTMLTextAreaElement;

function isToggle(field: DraftField): field is HTMLInputElement {
  return field.type === "checkbox" || field.type === "radio";
}

function getDraftFields(form: HTMLFormElement) {
  const occurrences = new Map<string, number>();
  const fields: { key: string; field: DraftField }[] = [];

  for (const element of Array.from(form.elements)) {
    const isField =
      element instanceof HTMLInputElement ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLTextAreaElement;

    if (!isField || SKIPPED_INPUT_TYPES.has(element.type)) continue;

    const name = element.name || (element.id ? `#${element.id}` : "");

    if (!name) continue;

    const baseKey = isToggle(element) ? `${name}=${element.value}` : name;
    const index = occurrences.get(baseKey) ?? 0;

    occurrences.set(baseKey, index + 1);
    fields.push({ key: `${baseKey}:${index}`, field: element });
  }

  return fields;
}

function readField(field: DraftField): FormDraftValue {
  if (isToggle(field)) return field.checked;

  if (field instanceof HTMLSelectElement && field.multiple) {
    return Array.from(field.selectedOptions, (option) => option.value);
  }

  return field.value;
}

function writeField(field: DraftField, value: FormDraftValue) {
  if (isToggle(field)) {
    if (field.checked === value) return;
    // Radyo düğmesinin seçimi, grubun seçili üyesi geri yüklenince değişir.
    if (field.type === "radio" && value === false) return;

    field.click();
    return;
  }

  if (Array.isArray(value)) {
    if (!(field instanceof HTMLSelectElement)) return;

    for (const option of Array.from(field.options)) {
      option.selected = value.includes(option.value);
    }
  } else {
    if (typeof value !== "string" || field.value === value) return;

    // React'in kontrollü alanları da değişikliği görsün diye değer,
    // tarayıcının kendi ayarlayıcısıyla yazılır.
    const prototype =
      field instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : field instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;

    Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(
      field,
      value,
    );
  }

  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

export function captureFormDraft(form: HTMLFormElement): FormDraft {
  return new Map(
    getDraftFields(form).map(({ key, field }) => [key, readField(field)]),
  );
}

/** Her alanı yalnızca bir kez yazar; sonradan yapılan düzeltmeleri ezmez. */
export function restoreFormDraft(
  form: HTMLFormElement,
  draft: FormDraft,
  restoredKeys: Set<string>,
) {
  for (const { key, field } of getDraftFields(form)) {
    const value = draft.get(key);

    if (value === undefined || restoredKeys.has(key)) continue;

    restoredKeys.add(key);
    writeField(field, value);
  }
}
