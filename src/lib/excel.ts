import * as XLSX from 'xlsx';

export type Cell = string | number | null | undefined;
export type Sheet = { name: string; rows: Cell[][] };

export function downloadWorkbook(filename: string, sheets: Sheet[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.rows.map(r => r.map(c => (c === undefined ? null : c))));
    const cols = Math.max(1, ...s.rows.map(r => r.length));
    ws['!cols'] = Array.from({ length: cols }, (_, i) => ({
      wch: Math.min(48, Math.max(10, ...s.rows.map(r => String(r[i] ?? '').length + 2))),
    }));
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}
