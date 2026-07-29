function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

export function isValid24HourTime(value: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function get24HourTimeFromForm(
  formData: FormData,
  fieldName: string
) {
  const directValue = getTextValue(formData, fieldName).slice(0, 5);

  if (isValid24HourTime(directValue)) {
    return directValue;
  }

  const hour = getTextValue(formData, `${fieldName}Hour`);
  const minute = getTextValue(formData, `${fieldName}Minute`);
  const combinedValue = `${hour}:${minute}`;

  return isValid24HourTime(combinedValue) ? combinedValue : "";
}