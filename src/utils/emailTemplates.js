const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatDate = (value) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const formatBillingMonth = (value) => {
  if (!value) return "N/A";
  const match = /^(\d{4})-(\d{2})$/.exec(String(value).trim());
  if (!match) return String(value);
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return date.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
};

const formatAmount = (value) => `PKR ${Number(value || 0).toLocaleString("en-PK")}`;

// Simple, consistent email style (used for all notifications).
const buildSimpleEmail = ({
  title,
  greeting = "Hello",
  introLines = [],
  fields = [],
  outroLines = [],
  actionLabel,
  actionUrl,
  footer = "Growmify Invoice System",
}) => {
  const safeIntro = introLines.filter(Boolean).map((l) => String(l));
  const safeOutro = outroLines.filter(Boolean).map((l) => String(l));
  const safeFields = fields
    .filter((f) => f && f.label)
    .map((f) => ({ label: String(f.label), value: String(f.value ?? "N/A") }));

  const textLines = [
    `${greeting},`,
    "",
    ...safeIntro,
    ...(safeIntro.length ? [""] : []),
    ...safeFields.map((f) => `${f.label}: ${f.value}`),
    ...(safeFields.length ? [""] : []),
    ...safeOutro,
    ...(actionLabel && actionUrl ? [`${actionLabel}: ${actionUrl}`, ""] : []),
    "Regards,",
    footer,
  ];

  const text = textLines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";

  const fieldsHtml = safeFields
    .map(
      (f) => `
        <tr>
          <td style="padding:6px 0;color:#555555;font-size:14px;vertical-align:top;width:170px;">${escapeHtml(
            f.label
          )}</td>
          <td style="padding:6px 0;color:#111111;font-size:14px;vertical-align:top;"><strong>${escapeHtml(
            f.value
          )}</strong></td>
        </tr>`
    )
    .join("");

  const introHtml = safeIntro
    .map(
      (line) =>
        `<p style="margin:0 0 10px 0;color:#222222;font-size:14px;line-height:1.6;">${escapeHtml(
          line
        )}</p>`
    )
    .join("");

  const outroHtml = safeOutro
    .map(
      (line) =>
        `<p style="margin:0 0 10px 0;color:#222222;font-size:14px;line-height:1.6;">${escapeHtml(
          line
        )}</p>`
    )
    .join("");

  const actionHtml =
    actionLabel && actionUrl
      ? `<p style="margin:16px 0 0 0;font-size:14px;line-height:1.6;">
          <a href="${escapeHtml(actionUrl)}" style="color:#1a73e8;text-decoration:underline;">${escapeHtml(
          actionLabel
        )}</a>
        </p>`
      : "";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f6f7f9;font-family:Arial,Helvetica,sans-serif;color:#111111;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f6f7f9;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e6e8eb;border-radius:8px;">
            <tr>
              <td style="padding:24px 24px 8px 24px;">
                ${title ? `<h2 style="margin:0 0 16px 0;font-size:18px;line-height:1.4;color:#111111;">${escapeHtml(title)}</h2>` : ""}
                <p style="margin:0 0 12px 0;color:#222222;font-size:14px;line-height:1.6;">${escapeHtml(greeting)},</p>
                ${introHtml}
                ${safeFields.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 12px 0;">${fieldsHtml}</table>` : ""}
                ${outroHtml}
                ${actionHtml}
                <p style="margin:20px 0 0 0;color:#222222;font-size:14px;line-height:1.6;">Regards,<br />${escapeHtml(footer)}</p>
              </td>
            </tr>
          </table>
          <div style="max-width:600px;margin:10px auto 0 auto;color:#777777;font-size:12px;line-height:1.5;text-align:center;">
            ${escapeHtml(footer)}
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { text, html };
};

const buildInvoiceEmail = ({ invoice, isNewlySent, frontendUrl }) => {
  const customerName = invoice.customer?.name?.trim() || "Customer";
  const invoiceNumber = invoice.invoiceNumber || "N/A";
  const billingMonth = formatBillingMonth(invoice.billingMonth);
  const invoiceDate = formatDate(invoice.invoiceDate);
  const dueDate = formatDate(invoice.dueDate);
  const totalAmount = formatAmount(invoice.totalAmount);
  const status = invoice.status || "Pending";

  const baseUrl = (frontendUrl || process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
  const invoiceLink = `${baseUrl}/customer/invoices`;

  const subject = isNewlySent
    ? `New Invoice ${invoiceNumber} (${billingMonth}) - Growmify`
    : `Invoice Updated ${invoiceNumber} (${billingMonth}) - Growmify`;

  const { text, html } = buildSimpleEmail({
    title: isNewlySent ? "New Invoice Issued" : "Invoice Updated",
    greeting: `Hello ${customerName}`,
    introLines: [
      isNewlySent
        ? "A new invoice has been issued to your account."
        : "Your invoice details have been updated.",
    ],
    fields: [
      { label: "Invoice Number", value: invoiceNumber },
      { label: "Billing Month", value: billingMonth },
      { label: "Invoice Date", value: invoiceDate },
      { label: "Due Date", value: dueDate },
      { label: "Total Amount", value: totalAmount },
      { label: "Status", value: status },
    ],
    outroLines: ["Please log in to your account to view the invoice details."],
    actionLabel: "View Invoice",
    actionUrl: invoiceLink,
  });

  return { subject, text, html };
};

module.exports = {
  buildInvoiceEmail,
  buildSimpleEmail,
  formatDate,
  formatBillingMonth,
  formatAmount,
};
