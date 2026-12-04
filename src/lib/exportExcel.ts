// Client-side Excel export for any list already loaded in the browser.
// exceljs is loaded on demand so it doesn't weigh down the initial page bundle.
//
// Privacy rule: exports must never include personal contact data (email, phone, IP).
// Pick columns accordingly — sections that are mostly personal data have no export.

export interface ExportColumn<T> {
  header: string;
  value: (row: T) => string | number | boolean | null | undefined;
  width?: number;
}

export function fmtDateTime(v: string | Date | null | undefined): string {
  if (!v) return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  return d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fmtDate(v: string | Date | null | undefined): string {
  if (!v) return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtSize(bytes: number | null | undefined): string {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** e.g. exportFilename("Manage Clients") → "Manage_Clients_2026-12-04.xlsx" */
export function exportFilename(section: string): string {
  return `${section.trim().replace(/[^A-Za-z0-9]+/g, "_")}_${new Date().toISOString().slice(0, 10)}.xlsx`;
}

export async function exportToExcel<T>(filename: string, sheetName: string, columns: ExportColumn<T>[], rows: T[]): Promise<void> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();
  // Excel sheet names: max 31 chars, no []:*?/\ and "History" is reserved by Excel.
  let safeName = sheetName.replace(/[[\]:*?/\\]/g, " ").trim() || "Sheet1";
  if (safeName.toLowerCase() === "history") safeName = `${safeName} Data`;
  const ws = wb.addWorksheet(safeName.slice(0, 31), {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  ws.columns = columns.map((c) => ({ header: c.header, width: c.width ?? Math.max(12, Math.min(40, c.header.length + 6)) }));
  for (const row of rows) {
    ws.addRow(columns.map((c) => {
      const v = c.value(row);
      if (typeof v === "boolean") return v ? "Yes" : "No";
      return v ?? "";
    }));
  }

  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2B9443" } };
  header.alignment = { vertical: "middle" };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Shared column set for submission lists (History, My Submissions) ─────────
export interface SubmissionLike {
  date: string;
  salesPerson: string;
  clientName: string;
  designation: string;
  modeOfCommunication: string;
  formType?: "research" | "institution";
  company: string;
  sector: string;
  cmpTarget: string;
  recommendation: string;
  analystName: string;
  buySideAnalystDesignation: string;
  rationale: string;
  feedback: string;
  others: string;
  submittedAt: string;
  isShared?: boolean;
  sharedByName?: string;
}

export const SUBMISSION_COLUMNS: ExportColumn<SubmissionLike>[] = [
  { header: "Date", value: (s) => fmtDate(s.date), width: 12 },
  { header: "Arihant Representative", value: (s) => s.salesPerson, width: 24 },
  { header: "Designation", value: (s) => s.designation, width: 24 },
  { header: "Client", value: (s) => s.clientName, width: 30 },
  { header: "Type", value: (s) => (s.formType === "institution" ? "Institution" : "Research"), width: 12 },
  { header: "Mode of Communication", value: (s) => s.modeOfCommunication, width: 20 },
  { header: "Company", value: (s) => s.company, width: 26 },
  { header: "Sector", value: (s) => s.sector, width: 18 },
  { header: "CMP / Target", value: (s) => s.cmpTarget, width: 14 },
  { header: "Recommendation", value: (s) => s.recommendation, width: 15 },
  { header: "Buy Side Person", value: (s) => s.analystName, width: 22 },
  { header: "Buy Side Designation", value: (s) => s.buySideAnalystDesignation, width: 22 },
  { header: "Rationale", value: (s) => s.rationale, width: 40 },
  { header: "Feedback", value: (s) => s.feedback, width: 40 },
  { header: "Others", value: (s) => s.others, width: 30 },
  { header: "Shared By", value: (s) => (s.isShared ? s.sharedByName ?? "" : ""), width: 20 },
  { header: "Submitted At", value: (s) => fmtDateTime(s.submittedAt), width: 20 },
];
