import type { Session, User } from '@supabase/supabase-js';
import type {
  Announcement,
  AuditLog,
  Complaint,
  ComplaintCategory,
  ComplaintResponse,
  ComplaintStatus,
  ComplaintStatusHistory,
  InternalNote,
  NotificationRecord,
  Profile,
  StaffPermission,
} from '../types/database';

const DEMO_STORE_KEY = 'hamro_palika_local_demo_db_v1';
const DEMO_SESSION_KEY = 'hamro_palika_local_demo_session_v1';

export const DEMO_ACCOUNTS = {
  citizen: {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'guest@hamropalika.org',
    password: 'Citizen@2026!',
  },
  superAdmin: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@hamropalika.gov.np',
    password: 'Admin@2026!',
  },
} as const;

interface DemoAuthRecord {
  id: string;
  email: string;
  password: string;
}

interface LocalDemoDb {
  authUsers: DemoAuthRecord[];
  profiles: Profile[];
  complaints: Complaint[];
  statusHistory: ComplaintStatusHistory[];
  responses: ComplaintResponse[];
  internalNotes: InternalNote[];
  notifications: NotificationRecord[];
  announcements: Announcement[];
  staffPermissions: StaffPermission[];
  auditLogs: AuditLog[];
  refSeq: number;
}

function nowIso(offsetMinutes = 0): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function createSeedDb(): LocalDemoDb {
  const adminId = DEMO_ACCOUNTS.superAdmin.id;
  const citizenId = DEMO_ACCOUNTS.citizen.id;
  const c1Id = '10000000-0000-4000-8000-000000000001';
  const c2Id = '10000000-0000-4000-8000-000000000002';
  const c3Id = '10000000-0000-4000-8000-000000000003';

  return {
    authUsers: [
      {
        id: adminId,
        email: DEMO_ACCOUNTS.superAdmin.email,
        password: DEMO_ACCOUNTS.superAdmin.password,
      },
      {
        id: citizenId,
        email: DEMO_ACCOUNTS.citizen.email,
        password: DEMO_ACCOUNTS.citizen.password,
      },
    ],
    profiles: [
      {
        id: adminId,
        full_name: 'Hamro Palika Super Admin',
        email: DEMO_ACCOUNTS.superAdmin.email,
        phone: '9800000001',
        profile_image: null,
        ward_number: null,
        address: 'Hamro Palika Office',
        gender: null,
        role: 'super_admin',
        is_active: true,
        preferred_language: 'ne',
        notify_status: true,
        notify_responses: true,
        notify_announcements: true,
        created_at: nowIso(-10_000),
        updated_at: nowIso(-10_000),
      },
      {
        id: citizenId,
        full_name: 'Guest Citizen',
        email: DEMO_ACCOUNTS.citizen.email,
        phone: '9800000002',
        profile_image: null,
        ward_number: 1,
        address: 'Main Road, Ward No. 1',
        gender: 'prefer_not_to_say',
        role: 'citizen',
        is_active: true,
        preferred_language: 'ne',
        notify_status: true,
        notify_responses: true,
        notify_announcements: true,
        created_at: nowIso(-5_000),
        updated_at: nowIso(-5_000),
      },
    ],
    complaints: [
      {
        id: c1Id,
        reference_number: 'HP-2026-0001',
        citizen_id: citizenId,
        category: 'roads',
        description:
          'Main street drainage cover is broken near Ward No. 1 intersection and needs urgent repair.',
        ward_number: 1,
        address: 'Main Street, Ward No. 1',
        latitude: 27.7006,
        longitude: 83.4484,
        status: 'in_progress',
        assigned_staff_id: adminId,
        rejection_reason: null,
        created_at: nowIso(-2_880),
        updated_at: nowIso(-720),
      },
      {
        id: c2Id,
        reference_number: 'HP-2026-0002',
        citizen_id: citizenId,
        category: 'water',
        description:
          'Irregular drinking water supply schedule in Ward No. 1 over the past three days.',
        ward_number: 1,
        address: 'East Lane, Ward No. 1',
        latitude: 27.702,
        longitude: 83.45,
        status: 'pending',
        assigned_staff_id: null,
        rejection_reason: null,
        created_at: nowIso(-600),
        updated_at: nowIso(-600),
      },
      {
        id: c3Id,
        reference_number: 'HP-2026-0003',
        citizen_id: citizenId,
        category: 'electricity',
        description: 'Three streetlights are out along the community walkway.',
        ward_number: 2,
        address: 'Community Walkway, Ward No. 2',
        latitude: 27.704,
        longitude: 83.446,
        status: 'resolved',
        assigned_staff_id: adminId,
        rejection_reason: null,
        created_at: nowIso(-7_200),
        updated_at: nowIso(-1_440),
      },
    ],
    statusHistory: [
      {
        id: '20000000-0000-4000-8000-000000000001',
        complaint_id: c1Id,
        previous_status: null,
        new_status: 'pending',
        updated_by: citizenId,
        note: 'Complaint submitted',
        created_at: nowIso(-2_880),
      },
      {
        id: '20000000-0000-4000-8000-000000000002',
        complaint_id: c1Id,
        previous_status: 'pending',
        new_status: 'in_progress',
        updated_by: adminId,
        note: 'Field inspection completed; maintenance crew dispatched.',
        created_at: nowIso(-720),
      },
      {
        id: '20000000-0000-4000-8000-000000000003',
        complaint_id: c2Id,
        previous_status: null,
        new_status: 'pending',
        updated_by: citizenId,
        note: 'Complaint submitted',
        created_at: nowIso(-600),
      },
      {
        id: '20000000-0000-4000-8000-000000000004',
        complaint_id: c3Id,
        previous_status: null,
        new_status: 'pending',
        updated_by: citizenId,
        note: 'Complaint submitted',
        created_at: nowIso(-7_200),
      },
      {
        id: '20000000-0000-4000-8000-000000000005',
        complaint_id: c3Id,
        previous_status: 'pending',
        new_status: 'resolved',
        updated_by: adminId,
        note: 'All three LED streetlights replaced and tested.',
        created_at: nowIso(-1_440),
      },
    ],
    responses: [
      {
        id: '30000000-0000-4000-8000-000000000001',
        complaint_id: c1Id,
        admin_id: adminId,
        message:
          'Our Ward No. 1 engineering team inspected the site and repair work is underway.',
        created_at: nowIso(-700),
      },
    ],
    internalNotes: [
      {
        id: '40000000-0000-4000-8000-000000000001',
        complaint_id: c1Id,
        admin_id: adminId,
        note: 'Replacement slab allocated from municipal store.',
        created_at: nowIso(-710),
      },
    ],
    notifications: [
      {
        id: '50000000-0000-4000-8000-000000000001',
        user_id: citizenId,
        title: 'Complaint Status Updated',
        message: 'Complaint HP-2026-0001 status changed from pending to in_progress.',
        notification_type: 'status_update',
        related_complaint_id: c1Id,
        is_read: false,
        created_at: nowIso(-720),
      },
      {
        id: '50000000-0000-4000-8000-000000000002',
        user_id: citizenId,
        title: 'New Official Response',
        message: 'An official response was posted on complaint HP-2026-0001.',
        notification_type: 'admin_response',
        related_complaint_id: c1Id,
        is_read: false,
        created_at: nowIso(-700),
      },
    ],
    announcements: [
      {
        id: '60000000-0000-4000-8000-000000000001',
        title: 'पालिका सरसफाइ अभियान / Palika Cleanliness Drive',
        description:
          'सबै वडाहरूमा यस शनिबार बिहान ७ बजेदेखि सरसफाइ अभियान सञ्चालन हुनेछ। कृपया सक्रिय सहभागिता जनाउनुहोस्।',
        image_path: null,
        target_wards: [],
        created_by: adminId,
        is_published: true,
        published_at: nowIso(-1_200),
        created_at: nowIso(-1_200),
        updated_at: nowIso(-1_200),
      },
    ],
    staffPermissions: [],
    auditLogs: [
      {
        id: '70000000-0000-4000-8000-000000000001',
        actor_id: adminId,
        action: 'update_complaint_status',
        entity_type: 'complaint',
        entity_id: c1Id,
        metadata: { previous_status: 'pending', new_status: 'in_progress' },
        created_at: nowIso(-720),
      },
    ],
    refSeq: 4,
  };
}

function loadDb(): LocalDemoDb {
  if (typeof window === 'undefined') return createSeedDb();
  try {
    const raw = window.localStorage.getItem(DEMO_STORE_KEY);
    if (!raw) {
      const seed = createSeedDb();
      window.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as LocalDemoDb;
  } catch {
    return createSeedDb();
  }
}

function saveDb(db: LocalDemoDb): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage errors
  }
}

function makeFakeUser(profile: Profile): User {
  return {
    id: profile.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: profile.email,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { full_name: profile.full_name, ward_number: profile.ward_number },
    created_at: profile.created_at,
  } as User;
}

function makeFakeSession(user: User): Session {
  return {
    access_token: `local-demo-token-${user.id}`,
    refresh_token: `local-demo-refresh-${user.id}`,
    expires_in: 3600,
    token_type: 'bearer',
    user,
  } as Session;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `demo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getDemoSession(): { user: User | null; session: Session | null; profile: Profile | null } {
  if (typeof window === 'undefined') return { user: null, session: null, profile: null };
  try {
    const userId = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!userId) return { user: null, session: null, profile: null };
    const db = loadDb();
    const profile = db.profiles.find((p) => p.id === userId) ?? null;
    if (!profile) return { user: null, session: null, profile: null };
    const user = makeFakeUser(profile);
    return { user, session: makeFakeSession(user), profile };
  } catch {
    return { user: null, session: null, profile: null };
  }
}

export function demoSignIn(email: string, password: string): { user: User; session: Session; profile: Profile } {
  const db = loadDb();
  const normalized = email.trim().toLowerCase();
  const auth = db.authUsers.find(
    (u) => u.email.toLowerCase() === normalized && u.password === password
  );
  if (!auth) {
    throw new Error('Invalid email or password.');
  }
  const profile = db.profiles.find((p) => p.id === auth.id);
  if (!profile) {
    throw new Error('User profile not found.');
  }
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DEMO_SESSION_KEY, profile.id);
  }
  const user = makeFakeUser(profile);
  return { user, session: makeFakeSession(user), profile };
}

export function demoSignUp(payload: {
  email: string;
  password: string;
  full_name: string;
  ward_number?: number | null;
  address?: string | null;
  phone?: string | null;
  gender?: string | null;
}): { user: User; session: Session; profile: Profile } {
  const db = loadDb();
  const normalized = payload.email.trim().toLowerCase();
  if (db.authUsers.some((u) => u.email.toLowerCase() === normalized)) {
    throw new Error('An account with this email already exists.');
  }
  const id = generateId();
  const ts = nowIso();
  const profile: Profile = {
    id,
    full_name: payload.full_name.trim(),
    email: normalized,
    phone: payload.phone?.trim() || null,
    profile_image: null,
    ward_number: payload.ward_number ?? null,
    address: payload.address?.trim() || null,
    gender: payload.gender || null,
    role: 'citizen',
    is_active: true,
    preferred_language: 'ne',
    notify_status: true,
    notify_responses: true,
    notify_announcements: true,
    created_at: ts,
    updated_at: ts,
  };
  db.authUsers.push({ id, email: normalized, password: payload.password });
  db.profiles.unshift(profile);
  saveDb(db);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DEMO_SESSION_KEY, profile.id);
  }
  const user = makeFakeUser(profile);
  return { user, session: makeFakeSession(user), profile };
}

export function demoSignOut(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(DEMO_SESSION_KEY);
  }
}

export function demoFetchProfile(userId: string): Profile | null {
  const db = loadDb();
  return db.profiles.find((p) => p.id === userId) ?? null;
}

export function demoUpdateProfile(userId: string, updates: Partial<Profile>): Profile {
  const db = loadDb();
  const idx = db.profiles.findIndex((p) => p.id === userId);
  if (idx === -1) throw new Error('Profile not found.');
  const updated: Profile = {
    ...db.profiles[idx],
    ...updates,
    updated_at: nowIso(),
  };
  db.profiles[idx] = updated;
  saveDb(db);
  return updated;
}

export function demoUpdatePassword(newPassword: string): void {
  const { user } = getDemoSession();
  if (!user) throw new Error('Not signed in.');
  const db = loadDb();
  const auth = db.authUsers.find((u) => u.id === user.id);
  if (auth) {
    auth.password = newPassword;
    saveDb(db);
  }
}

export function demoSubmitComplaint(payload: {
  citizen_id: string;
  category: ComplaintCategory;
  description: string;
  ward_number: number;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): Complaint {
  const db = loadDb();
  const year = new Date().getFullYear();
  const seq = db.refSeq;
  db.refSeq += 1;
  const ts = nowIso();
  const complaint: Complaint = {
    id: generateId(),
    reference_number: `HP-${year}-${String(seq).padStart(4, '0')}`,
    citizen_id: payload.citizen_id,
    category: payload.category,
    description: payload.description.trim(),
    ward_number: payload.ward_number,
    address: payload.address?.trim() || null,
    latitude: payload.latitude ?? null,
    longitude: payload.longitude ?? null,
    status: 'pending',
    assigned_staff_id: null,
    rejection_reason: null,
    created_at: ts,
    updated_at: ts,
  };
  db.complaints.unshift(complaint);
  db.statusHistory.push({
    id: generateId(),
    complaint_id: complaint.id,
    previous_status: null,
    new_status: 'pending',
    updated_by: payload.citizen_id,
    note: 'Complaint submitted',
    created_at: ts,
  });
  db.notifications.unshift({
    id: generateId(),
    user_id: payload.citizen_id,
    title: 'Complaint Submitted',
    message: `Your complaint (${complaint.reference_number}) has been registered and is pending review.`,
    notification_type: 'status_update',
    related_complaint_id: complaint.id,
    is_read: false,
    created_at: ts,
  });
  saveDb(db);
  return complaint;
}

export function demoGetComplaints(): Complaint[] {
  return loadDb().complaints;
}

export function demoGetComplaintDetails(complaintId: string) {
  const db = loadDb();
  const complaint = db.complaints.find((c) => c.id === complaintId);
  if (!complaint) return null;
  return {
    complaint,
    citizen: db.profiles.find((p) => p.id === complaint.citizen_id) ?? null,
    assignedStaff: complaint.assigned_staff_id
      ? db.profiles.find((p) => p.id === complaint.assigned_staff_id) ?? null
      : null,
    images: [],
    statusHistory: db.statusHistory.filter((h) => h.complaint_id === complaintId),
    responses: db.responses.filter((r) => r.complaint_id === complaintId),
    internalNotes: db.internalNotes.filter((n) => n.complaint_id === complaintId),
  };
}

export function demoUpdateComplaintStatus(
  complaintId: string,
  newStatus: ComplaintStatus,
  note?: string | null,
  rejectionReason?: string | null
): Complaint {
  const db = loadDb();
  const { user } = getDemoSession();
  const idx = db.complaints.findIndex((c) => c.id === complaintId);
  if (idx === -1) throw new Error('Complaint not found.');
  const prev = db.complaints[idx];
  const ts = nowIso();
  const updated: Complaint = {
    ...prev,
    status: newStatus,
    rejection_reason:
      newStatus === 'rejected'
        ? rejectionReason?.trim() || prev.rejection_reason
        : prev.rejection_reason,
    updated_at: ts,
  };
  db.complaints[idx] = updated;
  db.statusHistory.push({
    id: generateId(),
    complaint_id: complaintId,
    previous_status: prev.status,
    new_status: newStatus,
    updated_by: user?.id ?? null,
    note: note?.trim() || null,
    created_at: ts,
  });
  db.notifications.unshift({
    id: generateId(),
    user_id: prev.citizen_id,
    title: 'Complaint Status Updated',
    message: `Complaint ${prev.reference_number} status changed from ${prev.status} to ${newStatus}.`,
    notification_type: 'status_update',
    related_complaint_id: complaintId,
    is_read: false,
    created_at: ts,
  });
  db.auditLogs.unshift({
    id: generateId(),
    actor_id: user?.id ?? null,
    action: 'update_complaint_status',
    entity_type: 'complaint',
    entity_id: complaintId,
    metadata: { previous_status: prev.status, new_status: newStatus },
    created_at: ts,
  });
  saveDb(db);
  return updated;
}

export function demoAssignComplaintStaff(
  complaintId: string,
  staffId: string | null
): Complaint {
  const db = loadDb();
  const idx = db.complaints.findIndex((c) => c.id === complaintId);
  if (idx === -1) throw new Error('Complaint not found.');
  const updated: Complaint = {
    ...db.complaints[idx],
    assigned_staff_id: staffId,
    updated_at: nowIso(),
  };
  db.complaints[idx] = updated;
  saveDb(db);
  return updated;
}

export function demoAddComplaintResponse(
  complaintId: string,
  adminId: string,
  message: string
): ComplaintResponse {
  const db = loadDb();
  const complaint = db.complaints.find((c) => c.id === complaintId);
  const ts = nowIso();
  const row: ComplaintResponse = {
    id: generateId(),
    complaint_id: complaintId,
    admin_id: adminId,
    message: message.trim(),
    created_at: ts,
  };
  db.responses.push(row);
  if (complaint) {
    db.notifications.unshift({
      id: generateId(),
      user_id: complaint.citizen_id,
      title: 'New Official Response',
      message: `An official response was posted on complaint ${complaint.reference_number}.`,
      notification_type: 'admin_response',
      related_complaint_id: complaintId,
      is_read: false,
      created_at: ts,
    });
  }
  saveDb(db);
  return row;
}

export function demoAddInternalNote(
  complaintId: string,
  adminId: string,
  note: string
): InternalNote {
  const db = loadDb();
  const row: InternalNote = {
    id: generateId(),
    complaint_id: complaintId,
    admin_id: adminId,
    note: note.trim(),
    created_at: nowIso(),
  };
  db.internalNotes.push(row);
  saveDb(db);
  return row;
}

export function demoGetNotifications(userId: string): NotificationRecord[] {
  return loadDb().notifications.filter((n) => n.user_id === userId);
}

export function demoMarkNotificationRead(id: string): void {
  const db = loadDb();
  const target = db.notifications.find((n) => n.id === id);
  if (target) {
    target.is_read = true;
    saveDb(db);
  }
}

export function demoMarkAllNotificationsRead(userId: string): void {
  const db = loadDb();
  for (const n of db.notifications) {
    if (n.user_id === userId) n.is_read = true;
  }
  saveDb(db);
}

export function demoGetAnnouncements(): Announcement[] {
  return loadDb().announcements;
}

export function demoUpsertAnnouncement(payload: {
  id?: string;
  title: string;
  description: string;
  image_path?: string | null;
  target_wards?: number[];
  created_by?: string | null;
  is_published?: boolean;
}): Announcement {
  const db = loadDb();
  const ts = nowIso();
  if (payload.id) {
    const idx = db.announcements.findIndex((a) => a.id === payload.id);
    if (idx !== -1) {
      const updated: Announcement = {
        ...db.announcements[idx],
        title: payload.title.trim(),
        description: payload.description.trim(),
        image_path: payload.image_path ?? null,
        target_wards: payload.target_wards ?? [],
        is_published: payload.is_published ?? false,
        published_at: payload.is_published
          ? db.announcements[idx].published_at ?? ts
          : db.announcements[idx].published_at,
        updated_at: ts,
      };
      db.announcements[idx] = updated;
      saveDb(db);
      return updated;
    }
  }
  const created: Announcement = {
    id: generateId(),
    title: payload.title.trim(),
    description: payload.description.trim(),
    image_path: payload.image_path ?? null,
    target_wards: payload.target_wards ?? [],
    created_by: payload.created_by ?? null,
    is_published: payload.is_published ?? false,
    published_at: payload.is_published ? ts : null,
    created_at: ts,
    updated_at: ts,
  };
  db.announcements.unshift(created);
  saveDb(db);
  return created;
}

export function demoPublishAnnouncement(id: string): Announcement {
  const db = loadDb();
  const idx = db.announcements.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error('Announcement not found.');
  const ts = nowIso();
  const updated: Announcement = {
    ...db.announcements[idx],
    is_published: true,
    published_at: db.announcements[idx].published_at ?? ts,
    updated_at: ts,
  };
  db.announcements[idx] = updated;
  for (const citizen of db.profiles.filter((p) => p.role === 'citizen' && p.is_active)) {
    db.notifications.unshift({
      id: generateId(),
      user_id: citizen.id,
      title: updated.title,
      message: updated.description.slice(0, 200),
      notification_type: 'announcement',
      related_complaint_id: null,
      is_read: false,
      created_at: ts,
    });
  }
  saveDb(db);
  return updated;
}

export function demoGetProfiles(): Profile[] {
  return loadDb().profiles;
}

export function demoGetStaffPermissions(staffId?: string): StaffPermission[] {
  const all = loadDb().staffPermissions;
  return staffId ? all.filter((p) => p.staff_id === staffId) : all;
}

export function demoGetAuditLogs(): AuditLog[] {
  return loadDb().auditLogs;
}
