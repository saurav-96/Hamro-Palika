import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Complaint } from '../types/database';

const mockDoc = {
  setFontSize: vi.fn(),
  setTextColor: vi.fn(),
  text: vi.fn(),
  save: vi.fn(),
};

const mockAutoTable = vi.fn();
const mockJsonToSheet = vi.fn().mockReturnValue({ A1: { v: 'mock' } });
const mockBookNew = vi.fn(() => ({ Sheets: {}, SheetNames: [] }));
const mockBookAppendSheet = vi.fn();
const mockWriteFile = vi.fn();

vi.mock('jspdf', () => ({
  jsPDF: vi.fn(() => mockDoc),
}));

vi.mock('jspdf-autotable', () => ({
  default: (...args: unknown[]) => mockAutoTable(...args),
}));

vi.mock('xlsx', () => ({
  utils: {
    json_to_sheet: (...args: unknown[]) => mockJsonToSheet(...args),
    book_new: () => mockBookNew(),
    book_append_sheet: (...args: unknown[]) => mockBookAppendSheet(...args),
  },
  writeFile: (...args: unknown[]) => mockWriteFile(...args),
}));

import {
  exportComplaintsToCSV,
  exportComplaintsToExcel,
  exportComplaintsToPDF,
} from '../services/reportExportService';

const sampleComplaints: Complaint[] = [
  {
    id: 'c-1',
    reference_number: 'HP-2026-0001',
    citizen_id: 'u-1',
    category: 'roads',
    description: 'Pothole near Main Chowk, "urgent" repair needed',
    ward_number: 6,
    address: 'Main Road, Ward No. 6',
    latitude: 27.7,
    longitude: 83.45,
    status: 'in_progress',
    assigned_staff_id: 's-1',
    rejection_reason: null,
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-02T12:00:00Z',
  },
];

describe('reportExportService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exports complaints to PDF using jsPDF and autoTable', () => {
    exportComplaintsToPDF(sampleComplaints, {
      title: 'Hamro Palika Report',
      filename: 'hamro-palika-report.pdf',
    });

    expect(mockDoc.text).toHaveBeenCalledWith('Hamro Palika Report', 14, 16);
    expect(mockAutoTable).toHaveBeenCalledTimes(1);
    expect(mockDoc.save).toHaveBeenCalledWith('hamro-palika-report.pdf');
  });

  it('exports complaints to Excel using XLSX', () => {
    exportComplaintsToExcel(sampleComplaints, {
      sheetName: 'PalikaSheet',
      filename: 'hamro-palika-report.xlsx',
    });

    expect(mockJsonToSheet).toHaveBeenCalledTimes(1);
    expect(mockBookAppendSheet).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'PalikaSheet'
    );
    expect(mockWriteFile).toHaveBeenCalledWith(
      expect.anything(),
      'hamro-palika-report.xlsx'
    );
  });

  it('exports complaints to CSV with UTF-8 BOM and proper escaping', async () => {
    const capturedBlobs: Blob[] = [];
    const mockLink = {
      href: '',
      setAttribute: vi.fn(),
      click: vi.fn(),
    };

    vi.stubGlobal('URL', {
      createObjectURL: vi.fn((blob: Blob) => {
        capturedBlobs.push(blob);
        return 'blob:mock-url';
      }),
      revokeObjectURL: vi.fn(),
    });

    vi.stubGlobal('document', {
      createElement: vi.fn(() => mockLink),
      body: {
        appendChild: vi.fn(),
        removeChild: vi.fn(),
      },
    });

    exportComplaintsToCSV(sampleComplaints, 'hamro-palika-report.csv');

    expect(mockLink.setAttribute).toHaveBeenCalledWith(
      'download',
      'hamro-palika-report.csv'
    );
    expect(mockLink.click).toHaveBeenCalledTimes(1);
    expect(capturedBlobs).toHaveLength(1);

    const text = await capturedBlobs[0].text();
    expect(text).toContain('Reference Number,Category,Ward Number');
    expect(text).toContain('HP-2026-0001');
    expect(text).toContain('"Pothole near Main Chowk, ""urgent"" repair needed"');

    vi.unstubAllGlobals();
  });
});
