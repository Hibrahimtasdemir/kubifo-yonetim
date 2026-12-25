/**
 * Yayındaki kampanya elle tamamlanana kadar "published" kalır. Bitiş tarihi
 * geçtiyse ekranda artık aktif gösterilmez; veritabanı durumu değişmez.
 */
export function isCampaignExpired(
  campaign: { status: string; endsOn: string },
  today: string,
) {
  return campaign.status === "published" && campaign.endsOn < today;
}
