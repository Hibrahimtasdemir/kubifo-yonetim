import "server-only";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function textToParagraphs(value: string) {
  return value
    .trim()
    .split(/\n{2,}/)
    .map((paragraph) =>
      `<p style="margin:0 0 16px;line-height:1.65">${escapeHtml(paragraph).replaceAll("\n", "<br>")}</p>`,
    )
    .join("");
}

export function renderCampaignEmail({
  subject,
  bodyText,
}: {
  subject: string;
  bodyText: string;
}) {
  const safeSubject = escapeHtml(subject.trim());
  const safeBody = textToParagraphs(bodyText);

  return {
    text: bodyText.trim(),
    html: `<!doctype html>
<html lang="tr">
  <body style="margin:0;background:#f1f5f9;color:#0f172a;font-family:Arial,sans-serif">
    <div style="max-width:680px;margin:0 auto;padding:32px 16px">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:18px;overflow:hidden">
        <div style="background:#264253;color:#ffffff;padding:22px 28px">
          <div style="font-size:12px;font-weight:700;letter-spacing:.14em">KUBIFO</div>
          <h1 style="margin:8px 0 0;font-size:22px;line-height:1.35">${safeSubject}</h1>
        </div>
        <div style="padding:28px;font-size:16px">${safeBody}</div>
        <div style="border-top:1px solid #e2e8f0;padding:18px 28px;color:#64748b;font-size:12px">
          KUBIFO · info@kubifo.de
        </div>
      </div>
    </div>
  </body>
</html>`,
  };
}
