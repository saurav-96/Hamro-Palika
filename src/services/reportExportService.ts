import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  getCategoryMeta,
  getStatusMeta,
  type Complaint,
} from '../types/database';

export interface PdfExportOptions {
  title?: string;
  subtitle?: string;
  filename?: string;
  language?: 'ne' | 'en';
}

export interface ExcelExportOptions {
  sheetName?: string;
  filename?: string;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function defaultTimestampSlug(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportComplaintsToPDF(
  complaints: Complaint[],
  options: PdfExportOptions = {}
): void {
  const {
    title = 'Hamro Palika — Civic Complaints Report',
    subtitle = 'Hamro Palika Office',
    filename = `hamro-palika-complaints-${defaultTimestampSlug()}.pdf`,
  } = options;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  doc.setFontSize(16);
  doc.setTextColor(0, 80, 135); // #005087 Primary
  doc.text(title, 14, 16);

  doc.setFontSize(10);
  doc.setTextColor(65, 71, 80);
  doc.text(
    `${subtitle}  |  Generated: ${new Date().toLocaleString()}  |  Total Records: ${complaints.length}`,
    14,
    23
  );

  const head = [
    [
      'Ref #',
      'Category',
      'Ward',
      'Status',
      'Description',
      'Address',
      'Submitted At',
    ],
  ];

  const body = complaints.map((c) => [
    c.reference_number,
    getCategoryMeta(c.category).labelEn,
    `Ward No. ${c.ward_number}`,
    getStatusMeta(c.status).labelEn,
    c.description.length > 120
      ? `${c.description.slice(0, 117)}...`
      : c.description,
    c.address ?? '-',
    formatDate(c.created_at),
  ]);

  autoTable(doc, {
    head,
    body,
    startY: 28,
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [0, 80, 135],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [239, 244, 255],
    },
    columnStyles: {
      0: { cellWidth: 30 },
      1: { cellWidth: 34 },
      2: { cellWidth: 18 },
      3: { cellWidth: 24 },
      4: { cellWidth: 92 },
      5: { cellWidth: 42 },
      6: { cellWidth: 32 },
    },
  });

  doc.save(filename);
}

export function exportComplaintsToExcel(
  complaints: Complaint[],
  options: ExcelExportOptions = {}
): void {
  const {
    sheetName = 'Complaints',
    filename = `hamro-palika-complaints-${defaultTimestampSlug()}.xlsx`,
  } = options;

  const rows = complaints.map((c) => ({
    'Reference Number': c.reference_number,
    Category: getCategoryMeta(c.category).labelEn,
    'Ward Number': c.ward_number,
    Status: getStatusMeta(c.status).labelEn,
    Description: c.description,
    Address: c.address ?? '',
    Latitude: c.latitude ?? '',
    Longitude: c.longitude ?? '',
    'Rejection Reason': c.rejection_reason ?? '',
    'Submitted At': formatDate(c.created_at),
    'Updated At': formatDate(c.updated_at),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportComplaintsToCSV(
  complaints: Complaint[],
  filename = `hamro-palika-complaints-${defaultTimestampSlug()}.csv`
): void {
  const headers = [
    'Reference Number',
    'Category',
    'Ward Number',
    'Status',
    'Description',
    'Address',
    'Latitude',
    'Longitude',
    'Rejection Reason',
    'Submitted At',
    'Updated At',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...complaints.map((c) =>
      [
        c.reference_number,
        getCategoryMeta(c.category).labelEn,
        c.ward_number,
        getStatusMeta(c.status).labelEn,
        c.description,
        c.address ?? '',
        c.latitude ?? '',
        c.longitude ?? '',
        c.rejection_reason ?? '',
        formatDate(c.created_at),
        formatDate(c.updated_at),
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  // UTF-8 BOM ensures Nepali Devanagari text renders properly in Excel
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
