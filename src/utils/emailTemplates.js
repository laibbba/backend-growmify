
// ==========================================
// SHARED EMAIL HELPERS
// ==========================================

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

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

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

  if (!match) {
    return String(value);
  }

  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)
  );

  return date.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
};

const formatAmount = (value) =>
  `PKR ${Number(value || 0).toLocaleString("en-PK")}`;

const getStatusStyle = (status) => {
  switch (status) {
    case "Paid":
      return { background: "#e3f3e6", color: "#2f6b3d" };

    case "Partially Paid":
      return { background: "#e6f0fb", color: "#2b5f9e" };

    case "Pending":
    default:
      return { background: "#fff4d6", color: "#8a6100" };
  }
};

// ==========================================
// INVOICE EMAIL
// ==========================================

const buildInvoiceEmail = ({
  invoice,
  isNewlySent,
  frontendUrl,
}) => {
  const customerName =
    invoice.customer?.name?.trim() || "there";

  const invoiceNumber = invoice.invoiceNumber || "N/A";
  const billingMonth = formatBillingMonth(invoice.billingMonth);
  const invoiceDate = formatDate(invoice.invoiceDate);
  const dueDate = formatDate(invoice.dueDate);
  const totalAmount = formatAmount(invoice.totalAmount);
  const rentAmount = formatAmount(invoice.rentAmount);
  const status = invoice.status || "Pending";

  const baseUrl = (
    frontendUrl ||
    process.env.FRONTEND_URL ||
    "http://localhost:5173"
  ).replace(/\/+$/, "");

  const invoiceLink = `${baseUrl}/customer/invoices`;

  const subject = isNewlySent
    ? `Invoice ${invoiceNumber} for ${billingMonth} - ${totalAmount} due ${dueDate}`
    : `Invoice ${invoiceNumber} updated - ${totalAmount} due ${dueDate}`;

  const heading = isNewlySent
    ? "New invoice available"
    : "Invoice updated";

  const lead = isNewlySent
    ? "A new invoice has been issued to your account."
    : "Your invoice has been updated with new details.";

  // Only show a separate rent line when it differs from the total.
  const showRentRow =
    Number(invoice.rentAmount || 0) !==
    Number(invoice.totalAmount || 0);

  const statusStyle = getStatusStyle(status);

  const summaryRows = [
    ["Invoice number", invoiceNumber],
    ["Billing month", billingMonth],
    ["Invoice date", invoiceDate],
    ["Due date", dueDate],
  ];

  if (showRentRow) {
    summaryRows.push(["Rent amount", rentAmount]);
  }

  // ---------- PLAIN TEXT ----------

  const textLines = [
    `Hi ${customerName},`,
    "",
    lead,
    "",
    ...summaryRows.map(
      ([label, value]) =>
        `${label.padEnd(14, " ")}: ${value}`
    ),
    `Status        : ${status}`,
    `Total amount  : ${totalAmount}`,
    "",
    `View your invoice: ${invoiceLink}`,
    "",
    "If you have any questions, just reply to this email.",
    "",
    "Growmify Invoice System",
  ];

  const text = textLines.join("\n");

  // ---------- HTML ----------

  const rowsHtml = summaryRows
    .map(
      ([label, value], index) => `
              <tr>
                <td style="padding:11px 14px;border-bottom:1px solid #edf2ec;color:#6b7a70;font-size:14px;width:45%;">${escapeHtml(
                  label
                )}</td>
                <td align="right" style="padding:11px 14px;border-bottom:1px solid #edf2ec;color:#253328;font-size:14px;font-weight:600;">${escapeHtml(
                  value
                )}</td>
              </tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#eef2ec;">
    <div style="margin:0;padding:32px 16px;background:#eef2ec;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#253328;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
        <tr>
          <td align="center">
            <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:collapse;">
              <tr>
                <td style="background:#526D58;padding:22px 30px;border-radius:14px 14px 0 0;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td style="width:36px;height:36px;background:#ffffff;border-radius:10px;text-align:center;vertical-align:middle;font-weight:800;font-size:19px;color:#526D58;">G</td>
                      <td style="padding-left:12px;color:#ffffff;">
                        <div style="font-size:17px;font-weight:700;letter-spacing:0.2px;">Growmify</div>
                        <div style="font-size:11.5px;opacity:0.78;margin-top:1px;">Invoice System</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <tr>
                <td style="background:#ffffff;padding:32px 30px 10px;border-left:1px solid #dde5dc;border-right:1px solid #dde5dc;">
                  <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#253328;">${escapeHtml(
                    heading
                  )}</h1>

                  <p style="margin:0 0 24px;font-size:14.5px;line-height:1.65;color:#4b5c50;">
                    Hi ${escapeHtml(customerName)},<br />
                    ${escapeHtml(lead)}
                  </p>

                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;border:1px solid #e2e9e1;border-radius:10px;overflow:hidden;">
                    ${rowsHtml}

                    <tr>
                      <td style="padding:11px 14px;border-bottom:1px solid #edf2ec;color:#6b7a70;font-size:14px;width:45%;">Status</td>
                      <td align="right" style="padding:11px 14px;border-bottom:1px solid #edf2ec;">
                        <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${statusStyle.background};color:${statusStyle.color};font-size:12px;font-weight:700;">${escapeHtml(
                          status
                        )}</span>
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:12px 14px;background:#f4f8f3;color:#35483a;font-size:14px;font-weight:700;">Total amount</td>
                      <td align="right" style="padding:12px 14px;background:#f4f8f3;color:#35483a;font-size:16px;font-weight:800;">${escapeHtml(
                        totalAmount
                      )}</td>
                    </tr>
                  </table>
                </td>
              </tr>

              <tr>
                <td style="background:#ffffff;padding:26px 30px 10px;text-align:center;border-left:1px solid #dde5dc;border-right:1px solid #dde5dc;">
                  <a href="${escapeHtml(
                    invoiceLink
                  )}" style="display:inline-block;background:#526D58;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:14px 34px;border-radius:9px;">View Invoice</a>

                  <p style="margin:14px 0 0;font-size:12.5px;line-height:1.6;color:#8a978e;">
                    Sign in to your Growmify account to view and download your invoice.
                  </p>
                </td>
              </tr>

              <tr>
                <td style="background:#ffffff;padding:20px 30px 24px;border-top:1px solid #edf2ec;border-left:1px solid #dde5dc;border-right:1px solid #dde5dc;border-radius:0 0 14px 14px;text-align:center;font-size:12px;line-height:1.7;color:#8a978e;">
                  Questions? Just reply to this email.<br />
                  <strong style="color:#526D58;">Growmify Invoice System</strong>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>
  </body>
</html>`;

  return { subject, text, html };
};

module.exports = {
  buildInvoiceEmail,
  formatDate,
  formatBillingMonth,
  formatAmount,
};
