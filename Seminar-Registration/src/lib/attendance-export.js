export const attendanceLabels = { registered: "Not marked yet", attended: "Attended", cancelled: "Cancelled", no_show: "Didn't come", not_recorded: "Not recorded", event_cancelled: "Event cancelled" };

function text(value) {
  // ExcelJS stores strings as text cells, never as executable formulas.
  return String(value ?? "");
}

function date(value) {
  if (!value) return null;
  const time = new Date(value).getTime();
  // Excel stores timezone-free dates. Encode the Philippine wall-clock time.
  return Number.isFinite(time) ? new Date(time + 8 * 60 * 60 * 1000) : null;
}

async function workbookFile(name, headers, rows, widths, dateColumns) {
  // Load the browser-compatible writer only when an export is requested.
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Event-O";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = headers.map((header, i) => ({ header, width: widths[i] || 24 }));
  sheet.addRows(rows);
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, sheet.rowCount), column: headers.length } };
  sheet.eachRow((row, number) => {
    row.font = { name: "Calibri", size: 11, color: { argb: "FF0F172A" } };
    row.alignment = { vertical: "top", wrapText: true };
    const lines = Math.max(1, ...row.values.slice(1).map((value, i) => value instanceof Date ? 2 : String(value ?? "").split(/\r?\n/).reduce((count, line) => count + Math.max(1, Math.ceil(line.length / Math.max(1, (widths[i] || 24) - 2))), 0)));
    row.height = number === 1 ? 34 : Math.max(32, lines * 16 + 6);
    if (number > 1 && number % 2 === 0) row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  });
  const header = sheet.getRow(1);
  header.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4338CA" } };
  for (const number of dateColumns) sheet.getColumn(number).numFmt = "mmm d, yyyy h:mm AM/PM";
  return workbook.xlsx.writeBuffer();
}

export function attendeeWorkbook(event, rows) {
  return workbookFile("Attendees", ["Event", "Event ID", "First name", "Last name", "Email", "Employment status", "Attendance status", "Registered (UTC+8)", "Marked attended (UTC+8)", "Cancelled (UTC+8)"], rows.map(row => [
    text(event.title), text(event.id), text(row.first_name), text(row.last_name), text(row.email), text(row.employment_status),
    text(attendanceLabels[row.attendance_status] || row.attendance_status),
    date(row.registered_at), date(row.attended_at), date(row.cancelled_at),
  ]), [30, 38, 22, 22, 36, 22, 24, 26, 26, 26], [8, 9, 10]);
}

export function cancellationWorkbook(event, history) {
  return workbookFile("Cancellations", ["Event", "Event ID", "First name", "Last name", "Email", "Cancelled (UTC+8)", "Currently rebooked"], history.map(row => [
    text(event.title), text(event.id), text(row.first_name), text(row.last_name), text(row.email), date(row.cancelled_at), row.rebooked ? "Yes" : "No",
  ]), [30, 38, 22, 22, 36, 26, 22], [6]);
}

export function downloadAttendanceWorkbook(event, content, kind = "attendees") {
  const title = String(event.title || "event").normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || "event";
  const url = URL.createObjectURL(new Blob([content], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = title + "-" + String(event.id).slice(0, 8) + "-" + kind + ".xlsx";
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
