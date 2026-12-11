import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ReportTableSpec {
  title: string;
  subtitle: string;
  dateRange: string;
  columns: string[];
  rows: (string | number)[][];
  summaryLines: string[];
  fileNameBase: string;
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportReportPdf(spec: ReportTableSpec): Promise<void> {
  const doc = new jsPDF({ orientation: spec.columns.length > 7 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 74, 'F');

  // Domino Tile Emblem
  doc.setFillColor(254, 252, 232);
  doc.setDrawColor(245, 158, 11);
  doc.roundedRect(36, 16, 26, 42, 4, 4, 'FD');
  doc.setDrawColor(30, 41, 59);
  doc.line(40, 37, 58, 37);
  doc.setFillColor(15, 23, 42);
  doc.circle(45, 25, 2.2, 'F');
  doc.circle(53, 30, 2.2, 'F');
  doc.circle(45, 44, 2.2, 'F');
  doc.circle(49, 48, 2.2, 'F');
  doc.circle(53, 52, 2.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('DOMINOS PITTU', 74, 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Official Match Scoreboard & Tournament Manager', 74, 50);

  doc.setTextColor(251, 191, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(spec.dateRange, pageWidth - 36, 36, { align: 'right' });
  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - 36, 50, { align: 'right' });

  // Report Title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(spec.title, 36, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(spec.subtitle, 36, 118);

  autoTable(doc, {
    startY: 132,
    head: [spec.columns],
    body: spec.rows.map((r) => r.map((v) => String(v))),
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 5, textColor: [15, 23, 42] },
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 36, right: 36 },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 200) + 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Summary & Verification', 36, finalY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  spec.summaryLines.forEach((line, i) => {
    doc.text(`• ${line}`, 40, finalY + 16 + i * 14);
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(226, 232, 240);
  doc.line(36, pageHeight - 40, pageWidth - 36, pageHeight - 40);
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('DOMINOS PITTU – Match Scoreboard & Tournament Manager  |  Created by – M Ali Sha', 36, pageHeight - 24);
  doc.text('28 Domino Tiles · 4 Players · Play Smart · Score Accurate · Compete Fairly', pageWidth - 36, pageHeight - 24, {
    align: 'right',
  });

  doc.save(`${spec.fileNameBase}.pdf`);
}

export async function exportReportExcel(spec: ReportTableSpec): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'M Ali Sha — DOMINOS PITTU';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Official Report');
  sheet.addRow(['DOMINOS PITTU — Match Scoreboard & Tournament Manager']);
  sheet.addRow([spec.title]);
  sheet.addRow([`${spec.subtitle} | ${spec.dateRange}`]);
  sheet.addRow([]);

  const headerRow = sheet.addRow(spec.columns);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  for (const r of spec.rows) {
    sheet.addRow(r);
  }

  sheet.addRow([]);
  sheet.addRow(['Summary & Verification']);
  for (const line of spec.summaryLines) {
    sheet.addRow([line]);
  }
  sheet.addRow([]);
  sheet.addRow(['Created by – M Ali Sha | DOMINOS PITTU Official System']);

  sheet.columns.forEach((col) => {
    col.width = 20;
  });

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${spec.fileNameBase}.xlsx`
  );
}

export function exportReportCsv(spec: ReportTableSpec): void {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    spec.columns.map(esc).join(','),
    ...spec.rows.map((r) => r.map(esc).join(',')),
  ];
  triggerDownload(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }), `${spec.fileNameBase}.csv`);
}
