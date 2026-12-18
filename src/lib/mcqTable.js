// src/lib/mcqTable.js
//
// A multiple-choice table: four rows (A to D), each holding the same columns, and one row is the
// answer. Pure on purpose, so the options can be read without a browser and the mark scheme and the
// table itself always agree on what the rows say.
const ROW_KEYS = ["A", "B", "C", "D"];

export function parseMcqTableOptions(rawOptions) {
  let obj = rawOptions;
  if (typeof obj === "string") {
    try {
      obj = JSON.parse(obj);
    } catch {
      obj = {};
    }
  }
  obj = obj && typeof obj === "object" ? obj : {};
  const headers = Array.isArray(obj.headers) ? obj.headers : [];
  const rows = ROW_KEYS.map((key) => ({
    key,
    cells: Array.isArray(obj[key]) ? obj[key] : [],
  })).filter((r) => r.cells.length > 0);

  const colCount = Math.max(headers.length, ...rows.map((r) => r.cells.length), 0);

  const normalizedHeaders = Array.from({ length: colCount }, (_, i) => headers[i] ?? "");
  const normalizedRows = rows.map((r) => ({
    key: r.key,
    cells: Array.from({ length: colCount }, (_, i) => r.cells[i] ?? ""),
  }));

  return { headers: normalizedHeaders, rows: normalizedRows };
}
