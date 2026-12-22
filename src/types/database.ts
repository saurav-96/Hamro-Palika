export type UserRole = 'citizen' | 'staff' | 'super_admin';

export type ComplaintStatus =
  | 'pending'
  | 'reviewing'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export type ComplaintCategory =
  | 'roads'
  | 'water'
  | 'electricity'
  | 'education'
  | 'healthcare'
  | 'waste'
  | 'environment'
  | 'public_safety'
  | 'gov_services'
  | 'employment'
  | 'other';

export type StaffPermissionType =
  | 'view_complaints'
  | 'manage_complaints'
  | 'update_status'
  | 'respond_citizens'
  | 'view_citizens'
  | 'manage_announcements'
  | 'access_analytics'
  | 'export_reports';

export type Gender = 'female' | 'male' | 'other' | 'prefer_not_to_say';

export type NotificationType =
  | 'status_update'
  | 'admin_response'
  | 'announcement'
  | 'system';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  profile_image: string | null;
  ward_number: number | null;
  address: string | null;
  gender: string | null;
  role: UserRole;
  is_active: boolean;
  preferred_language: 'ne' | 'en';
  notify_status: boolean;
  notify_responses: boolean;
  notify_announcements: boolean;
  created_at: string;
  updated_at: string;
}

export interface Complaint {
  id: string;
  reference_number: string;
  citizen_id: string;
  category: ComplaintCategory;
  description: string;
  ward_number: number;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  status: ComplaintStatus;
  assigned_staff_id: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComplaintImage {
  id: string;
  complaint_id: string;
  storage_path: string;
  uploaded_at: string;
}

export interface ComplaintStatusHistory {
  id: string;
  complaint_id: string;
  previous_status: ComplaintStatus | null;
  new_status: ComplaintStatus;
  updated_by: string | null;
  note: string | null;
  created_at: string;
}

export interface ComplaintResponse {
  id: string;
  complaint_id: string;
  admin_id: string | null;
  message: string;
  created_at: string;
}

export interface InternalNote {
  id: string;
  complaint_id: string;
  admin_id: string | null;
  note: string;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  notification_type: string;
  related_complaint_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface StaffPermission {
  id: string;
  staff_id: string;
  permission: StaffPermissionType;
  ward_number: number | null;
  category: ComplaintCategory | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  description: string;
  image_path: string | null;
  target_wards: number[];
  created_by: string | null;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AppSetting {
  key: string;
  value: Record<string, unknown>;
  updated_by: string | null;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, 'role' | 'is_active' | 'preferred_language' | 'notify_status' | 'notify_responses' | 'notify_announcements' | 'created_at' | 'updated_at'> & {
          role?: UserRole;
          is_active?: boolean;
          preferred_language?: 'ne' | 'en';
          notify_status?: boolean;
          notify_responses?: boolean;
          notify_announcements?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Profile, 'id' | 'created_at'>>;
      };
      complaints: {
        Row: Complaint;
        Insert: Omit<Complaint, 'id' | 'reference_number' | 'status' | 'created_at' | 'updated_at'> & {
          id?: string;
          reference_number?: string;
          status?: ComplaintStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Complaint, 'id' | 'reference_number' | 'citizen_id' | 'created_at'>>;
      };
      complaint_images: {
        Row: ComplaintImage;
        Insert: Omit<ComplaintImage, 'id' | 'uploaded_at'> & {
          id?: string;
          uploaded_at?: string;
        };
        Update: Partial<Omit<ComplaintImage, 'id' | 'complaint_id'>>;
      };
      complaint_status_history: {
        Row: ComplaintStatusHistory;
        Insert: Omit<ComplaintStatusHistory, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<ComplaintStatusHistory, 'id' | 'complaint_id' | 'created_at'>>;
      };
      complaint_responses: {
        Row: ComplaintResponse;
        Insert: Omit<ComplaintResponse, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<ComplaintResponse, 'id' | 'complaint_id' | 'created_at'>>;
      };
      internal_notes: {
        Row: InternalNote;
        Insert: Omit<InternalNote, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<InternalNote, 'id' | 'complaint_id' | 'created_at'>>;
      };
      notifications: {
        Row: NotificationRecord;
        Insert: Omit<NotificationRecord, 'id' | 'is_read' | 'created_at'> & {
          id?: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: Partial<Omit<NotificationRecord, 'id' | 'user_id' | 'created_at'>>;
      };
      staff_permissions: {
        Row: StaffPermission;
        Insert: Omit<StaffPermission, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<StaffPermission, 'id' | 'staff_id' | 'created_at'>>;
      };
      announcements: {
        Row: Announcement;
        Insert: Omit<Announcement, 'id' | 'target_wards' | 'is_published' | 'created_at' | 'updated_at'> & {
          id?: string;
          target_wards?: number[];
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Announcement, 'id' | 'created_at'>>;
      };
      audit_logs: {
        Row: AuditLog;
        Insert: Omit<AuditLog, 'id' | 'metadata' | 'created_at'> & {
          id?: string;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Update: never;
      };
      app_settings: {
        Row: AppSetting;
        Insert: Omit<AppSetting, 'updated_at'> & {
          updated_at?: string;
        };
        Update: Partial<Omit<AppSetting, 'key'>>;
      };
    };
  };
}

export interface CategoryMeta {
  id: ComplaintCategory;
  labelNe: string;
  labelEn: string;
  icon: string;
  colorClass: string;
  bgClass: string;
}

export const COMPLAINT_CATEGORIES: readonly CategoryMeta[] = [
  {
    id: 'roads',
    labelNe: 'सडक तथा यातायात',
    labelEn: 'Roads & Drainage',
    icon: 'add_road',
    colorClass: 'text-primary',
    bgClass: 'bg-primary-fixed',
  },
  {
    id: 'water',
    labelNe: 'खानेपानी',
    labelEn: 'Water Supply',
    icon: 'water_drop',
    colorClass: 'text-surface-tint',
    bgClass: 'bg-primary-fixed',
  },
  {
    id: 'electricity',
    labelNe: 'विद्युत्',
    labelEn: 'Electricity',
    icon: 'bolt',
    colorClass: 'text-tertiary',
    bgClass: 'bg-tertiary-fixed',
  },
  {
    id: 'education',
    labelNe: 'शिक्षा',
    labelEn: 'Education',
    icon: 'school',
    colorClass: 'text-primary',
    bgClass: 'bg-surface-container-high',
  },
  {
    id: 'healthcare',
    labelNe: 'स्वास्थ्य',
    labelEn: 'Healthcare',
    icon: 'local_hospital',
    colorClass: 'text-error',
    bgClass: 'bg-error-container',
  },
  {
    id: 'waste',
    labelNe: 'फोहोर व्यवस्थापन',
    labelEn: 'Waste Management',
    icon: 'delete_sweep',
    colorClass: 'text-secondary',
    bgClass: 'bg-secondary-container',
  },
  {
    id: 'environment',
    labelNe: 'वातावरण',
    labelEn: 'Environment',
    icon: 'park',
    colorClass: 'text-secondary',
    bgClass: 'bg-secondary-container',
  },
  {
    id: 'public_safety',
    labelNe: 'सार्वजनिक सुरक्षा',
    labelEn: 'Public Safety',
    icon: 'shield',
    colorClass: 'text-primary',
    bgClass: 'bg-primary-fixed',
  },
  {
    id: 'gov_services',
    labelNe: 'सरकारी सेवा',
    labelEn: 'Gov Services',
    icon: 'account_balance',
    colorClass: 'text-on-primary-fixed-variant',
    bgClass: 'bg-surface-container',
  },
  {
    id: 'employment',
    labelNe: 'रोजगारी',
    labelEn: 'Employment',
    icon: 'work',
    colorClass: 'text-tertiary',
    bgClass: 'bg-tertiary-fixed',
  },
  {
    id: 'other',
    labelNe: 'अन्य',
    labelEn: 'Other',
    icon: 'more_horiz',
    colorClass: 'text-on-surface-variant',
    bgClass: 'bg-surface-container-high',
  },
] as const;

export interface StatusMeta {
  id: ComplaintStatus;
  labelNe: string;
  labelEn: string;
  icon: string;
  badgeClass: string;
  dotColor: string;
}

export const COMPLAINT_STATUSES: readonly StatusMeta[] = [
  {
    id: 'pending',
    labelNe: 'विचाराधीन',
    labelEn: 'Pending',
    icon: 'hourglass_top',
    badgeClass: 'bg-tertiary-fixed text-on-tertiary-fixed',
    dotColor: '#734200',
  },
  {
    id: 'reviewing',
    labelNe: 'समीक्षाधीन',
    labelEn: 'Reviewing',
    icon: 'fact_check',
    badgeClass: 'bg-primary-fixed text-on-primary-fixed',
    dotColor: '#955700',
  },
  {
    id: 'in_progress',
    labelNe: 'प्रगतिमा',
    labelEn: 'In Progress',
    icon: 'engineering',
    badgeClass: 'bg-primary-fixed text-on-primary-fixed-variant',
    dotColor: '#0261a2',
  },
  {
    id: 'resolved',
    labelNe: 'समाधान भएको',
    labelEn: 'Resolved',
    icon: 'check_circle',
    badgeClass: 'bg-secondary-container text-on-secondary-fixed',
    dotColor: '#006d3e',
  },
  {
    id: 'rejected',
    labelNe: 'अस्वीकृत',
    labelEn: 'Rejected',
    icon: 'cancel',
    badgeClass: 'bg-error-container text-on-error-container',
    dotColor: '#ba1a1a',
  },
] as const;

export interface WardOption {
  wardNumber: number;
  labelNe: string;
  labelEn: string;
  areaNe: string;
  areaEn: string;
}

const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const;

export function toNepaliDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => NEPALI_DIGITS[Number(d)] ?? d);
}

export function getWardOptions(wardCount = 19): WardOption[] {
  const safeCount = Math.max(1, Math.min(35, Math.floor(wardCount || 19)));
  return Array.from({ length: safeCount }, (_, idx) => {
    const wardNumber = idx + 1;
    return {
      wardNumber,
      labelNe: `वडा नं. ${toNepaliDigits(wardNumber)}`,
      labelEn: `Ward No. ${wardNumber}`,
      areaNe: '',
      areaEn: '',
    };
  });
}

export const DEFAULT_WARDS: readonly WardOption[] = getWardOptions(19);

export function getCategoryMeta(category: ComplaintCategory): CategoryMeta {
  return COMPLAINT_CATEGORIES.find((c) => c.id === category) ?? COMPLAINT_CATEGORIES[COMPLAINT_CATEGORIES.length - 1];
}

export function getStatusMeta(status: ComplaintStatus): StatusMeta {
  return COMPLAINT_STATUSES.find((s) => s.id === status) ?? COMPLAINT_STATUSES[0];
}
