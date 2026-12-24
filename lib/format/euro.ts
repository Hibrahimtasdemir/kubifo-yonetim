const euroFormatter = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
});

/**
 * Tutarları her iki dilde de aynı biçimde gösterir: 1.234,56 €
 */
export function formatEuro(amount: number) {
  return euroFormatter.format(amount);
}
