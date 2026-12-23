import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '../../components/shared/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  createStaffUser,
  getAuditLogs,
  getCitizens,
  getStaffList,
  toggleCitizenActive,
  updateStaffPermissions,
  updateUserRole,
  type StaffMemberWithPermissions,
  type StaffPermissionInput,
} from '../../services/adminService';
import {
  COMPLAINT_CATEGORIES,
  toNepaliDigits,
  type AuditLog,
  type ComplaintCategory,
  type Profile,
  type StaffPermissionType,
  type UserRole,
} from '../../types/database';

type RoleFilter = 'all' | 'super_admin' | 'staff' | 'active';

const ALL_PERMISSIONS: Array<{
  id: StaffPermissionType;
  labelEn: string;
  labelNe: string;
}> = [
  {
    id: 'view_complaints',
    labelEn: 'View Complaints',
    labelNe: 'गुनासो हेर्ने',
  },
  {
    id: 'manage_complaints',
    labelEn: 'Manage & Assign Complaints',
    labelNe: 'गुनासो व्यवस्थापन र तोक्ने',
  },
  {
    id: 'update_status',
    labelEn: 'Update Complaint Status',
    labelNe: 'अवस्था अद्यावधिक गर्ने',
  },
  {
    id: 'respond_citizens',
    labelEn: 'Respond to Citizens',
    labelNe: 'नागरिकलाई जवाफ पठाउने',
  },
  {
    id: 'view_citizens',
    labelEn: 'View & Manage Citizens',
    labelNe: 'नागरिक विवरण हेर्ने',
  },
  {
    id: 'manage_announcements',
    labelEn: 'Manage Announcements',
    labelNe: 'सूचना व्यवस्थापन',
  },
  {
    id: 'access_analytics',
    labelEn: 'Access Analytics',
    labelNe: 'विश्लेषण हेर्ने',
  },
  {
    id: 'export_reports',
    labelEn: 'Export Reports',
    labelNe: 'प्रतिवेदन निर्यात',
  },
];

export function StaffManagementPage(): React.ReactElement {
  const { profile } = useAuth();
  const { language, t } = useLanguage();
  const { wardOptions } = useAppSettings();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [staffList, setStaffList] = useState<StaffMemberWithPermissions[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  // Promote Existing User Modal
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [citizensList, setCitizensList] = useState<Profile[]>([]);
  const [citizensLoading, setCitizensLoading] = useState(false);
  const [citizenSearch, setCitizenSearch] = useState('');
  const [selectedCitizen, setSelectedCitizen] = useState<Profile | null>(null);
  const [promoteRole, setPromoteRole] = useState<'staff' | 'super_admin'>('staff');
  const [promoteWard, setPromoteWard] = useState<string>('');
  const [promotePerms, setPromotePerms] = useState<StaffPermissionType[]>([
    'view_complaints',
    'manage_complaints',
    'update_status',
    'respond_citizens',
    'view_citizens',
    'access_analytics',
  ]);
  const [promoting, setPromoting] = useState(false);

  // Change Existing Staff/Admin Role Modal
  const [roleModalTarget, setRoleModalTarget] =
    useState<StaffMemberWithPermissions | null>(null);
  const [targetNewRole, setTargetNewRole] = useState<UserRole>('staff');
  const [savingRole, setSavingRole] = useState(false);

  // Add Staff Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newWard, setNewWard] = useState<string>('');
  const [newPerms, setNewPerms] = useState<StaffPermissionType[]>([
    'view_complaints',
    'update_status',
    'respond_citizens',
  ]);
  const [creating, setCreating] = useState(false);

  // Edit Permissions Modal
  const [permTarget, setPermTarget] =
    useState<StaffMemberWithPermissions | null>(null);
  const [editPerms, setEditPerms] = useState<StaffPermissionType[]>([]);
  const [scopeWard, setScopeWard] = useState<string>('');
  const [scopeCategory, setScopeCategory] = useState<string>('');
  const [savingPerms, setSavingPerms] = useState(false);

  // Audit Logs Modal
  const [auditTarget, setAuditTarget] = useState<{
    title: string;
    actorId?: string;
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const fmtNum = useCallback(
    (n: number) => (language === 'ne' ? toNepaliDigits(n) : n.toLocaleString()),
    [language]
  );

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getStaffList();
      setStaffList(list);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast, t.validation.networkError]);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const openPromoteModal = useCallback(async () => {
    setPromoteOpen(true);
    setSelectedCitizen(null);
    setCitizenSearch('');
    setPromoteRole('staff');
    setPromoteWard('');
    setCitizensLoading(true);
    try {
      const { citizens } = await getCitizens({ limit: 500 });
      setCitizensList(citizens);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
      setCitizensList([]);
    } finally {
      setCitizensLoading(false);
    }
  }, [showToast, t.validation.networkError]);

  useEffect(() => {
    if (searchParams.get('action') === 'promote') {
      void openPromoteModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openPromoteModal]);

  const filteredPromoteCitizens = useMemo(() => {
    const q = citizenSearch.trim().toLowerCase();
    if (!q) return citizensList;
    return citizensList.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.ward_number !== null && String(c.ward_number).includes(q))
    );
  }, [citizensList, citizenSearch]);

  const handlePromoteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCitizen) {
      showToast(
        language === 'ne'
          ? 'कृपया पहिले एक प्रयोगकर्ता छान्नुहोस्।'
          : 'Please select a user account first.',
        'warning'
      );
      return;
    }

    setPromoting(true);
    try {
      const wardNum = promoteWard
        ? Number(promoteWard)
        : selectedCitizen.ward_number;
      await updateUserRole(selectedCitizen.id, promoteRole, {
        permissions: promoteRole === 'staff' ? promotePerms : undefined,
        wardNumber: wardNum,
      });
      showToast(
        promoteRole === 'super_admin'
          ? language === 'ne'
            ? `${selectedCitizen.full_name} लाई सुपर एडमिन बनाइयो। अब उहाँले /admin/login बाट लगइन गर्न सक्नुहुन्छ।`
            : `${selectedCitizen.full_name} is now a Super Admin and can sign in at /admin/login.`
          : language === 'ne'
            ? `${selectedCitizen.full_name} लाई अधिकृत/कर्मचारी बनाइयो। अब उहाँले /admin/login बाट लगइन गर्न सक्नुहुन्छ।`
            : `${selectedCitizen.full_name} is now an Officer (Staff) and can sign in at /admin/login.`,
        'success'
      );
      setPromoteOpen(false);
      setSelectedCitizen(null);
      await loadStaff();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to promote user.',
        'error'
      );
    } finally {
      setPromoting(false);
    }
  };

  const handleChangeMemberRole = async () => {
    if (!roleModalTarget) return;
    setSavingRole(true);
    try {
      await updateUserRole(roleModalTarget.id, targetNewRole);
      showToast(
        targetNewRole === 'citizen'
          ? language === 'ne'
            ? `${roleModalTarget.full_name} लाई नागरिक भूमिकामा परिवर्तन गरियो।`
            : `${roleModalTarget.full_name} has been reverted to Citizen.`
          : targetNewRole === 'super_admin'
            ? language === 'ne'
              ? `${roleModalTarget.full_name} लाई सुपर एडमिन बनाइयो।`
              : `${roleModalTarget.full_name} promoted to Super Admin.`
            : language === 'ne'
              ? `${roleModalTarget.full_name} लाई अधिकृत/कर्मचारी बनाइयो।`
              : `${roleModalTarget.full_name} updated to Officer (Staff).`,
        'success'
      );
      setRoleModalTarget(null);
      await loadStaff();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update role.',
        'error'
      );
    } finally {
      setSavingRole(false);
    }
  };

  const stats = useMemo(() => {
    const total = staffList.length;
    const active = staffList.filter((s) => s.is_active).length;
    const officers = staffList.filter((s) => s.role === 'staff').length;
    const superAdmins = staffList.filter(
      (s) => s.role === 'super_admin'
    ).length;
    return { total, active, officers, superAdmins };
  }, [staffList]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((s) => {
      if (roleFilter === 'super_admin' && s.role !== 'super_admin') return false;
      if (roleFilter === 'staff' && s.role !== 'staff') return false;
      if (roleFilter === 'active' && !s.is_active) return false;

      if (!q) return true;
      const permText = s.permissions
        .map((p) => `${p.permission} ${p.category ?? ''} ${p.ward_number ?? ''}`)
        .join(' ')
        .toLowerCase();
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.ward_number !== null && String(s.ward_number).includes(q)) ||
        permText.includes(q)
      );
    });
  }, [staffList, roleFilter, search]);

  const handleToggleActive = async (member: StaffMemberWithPermissions) => {
    if (member.id === profile?.id) {
      showToast(
        language === 'ne'
          ? 'तपाईं आफ्नो खाता निष्क्रिय गर्न सक्नुहुन्न।'
          : 'You cannot deactivate your own account.',
        'warning'
      );
      return;
    }

    try {
      const updated = await toggleCitizenActive(member.id, !member.is_active);
      setStaffList((prev) =>
        prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s))
      );
      showToast(
        updated.is_active
          ? language === 'ne'
            ? 'कर्मचारी सक्रिय गरियो।'
            : 'Staff account activated.'
          : language === 'ne'
            ? 'कर्मचारी निष्क्रिय गरियो।'
            : 'Staff account deactivated.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update status.',
        'error'
      );
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 8) {
      showToast(t.validation.passwordMinLength, 'warning');
      return;
    }

    setCreating(true);
    try {
      const wardNum = newWard ? Number(newWard) : null;
      const permissions: StaffPermissionInput[] = newPerms.map((p) => ({
        permission: p,
        ward_number: wardNum,
        category: null,
      }));

      await createStaffUser({
        full_name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        phone: newPhone.trim() || null,
        ward_number: wardNum,
        permissions,
      });

      showToast(
        language === 'ne'
          ? 'नयाँ कर्मचारी सफलतापूर्वक थपियो।'
          : 'Staff member created successfully.',
        'success'
      );
      setAddOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewWard('');
      await loadStaff();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to create staff user.',
        'error'
      );
    } finally {
      setCreating(false);
    }
  };

  const openEditPermissions = (member: StaffMemberWithPermissions) => {
    setPermTarget(member);
    const uniquePerms = Array.from(
      new Set(member.permissions.map((p) => p.permission))
    );
    setEditPerms(uniquePerms);
    const firstWard = member.permissions.find((p) => p.ward_number !== null)
      ?.ward_number;
    const firstCat = member.permissions.find((p) => p.category !== null)
      ?.category;
    setScopeWard(firstWard ? String(firstWard) : '');
    setScopeCategory(firstCat ?? '');
  };

  const handleSavePermissions = async () => {
    if (!permTarget) return;
    setSavingPerms(true);
    try {
      const wardNum = scopeWard ? Number(scopeWard) : null;
      const cat = scopeCategory ? (scopeCategory as ComplaintCategory) : null;
      const rows: StaffPermissionInput[] = editPerms.map((p) => ({
        permission: p,
        ward_number: wardNum,
        category: cat,
      }));

      const updatedPerms = await updateStaffPermissions(permTarget.id, rows);
      setStaffList((prev) =>
        prev.map((s) =>
          s.id === permTarget.id ? { ...s, permissions: updatedPerms } : s
        )
      );
      showToast(
        language === 'ne'
          ? 'अनुमतिहरू अद्यावधिक गरियो।'
          : 'Staff permissions updated.',
        'success'
      );
      setPermTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update permissions.',
        'error'
      );
    } finally {
      setSavingPerms(false);
    }
  };

  const openAuditModal = async (title: string, actorId?: string) => {
    setAuditTarget({ title, actorId });
    setAuditLoading(true);
    try {
      const logs = await getAuditLogs({
        actor_id: actorId,
        limit: 40,
      });
      setAuditLogs(logs);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  };

  const toggleInArray = (
    list: StaffPermissionType[],
    item: StaffPermissionType
  ): StaffPermissionType[] =>
    list.includes(item) ? list.filter((i) => i !== item) : [...list, item];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-on-surface tracking-tight">
            {t.adminStaff.title}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {language === 'ne'
              ? 'नगर कर्मचारी खाता, वडा/विभाग अनुमति र अडिट लग व्यवस्थापन'
              : 'Manage municipal staff accounts, ward/category permissions, and audit logs'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void openAuditModal(
                language === 'ne' ? 'प्रणाली अडिट लगहरू' : 'System Audit Logs'
              )
            }
            className="inline-flex items-center gap-1.5 bg-surface-container text-on-surface hover:bg-surface-container-high px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">
              history
            </span>
            <span>{language === 'ne' ? 'अडिट लग' : 'Audit Logs'}</span>
          </button>

          <button
            type="button"
            onClick={() => void openPromoteModal()}
            className="inline-flex items-center gap-1.5 bg-secondary-container text-on-secondary-container hover:opacity-90 active:scale-95 transition-all duration-150 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
          >
            <span className="material-symbols-outlined text-[18px]">
              admin_panel_settings
            </span>
            <span>
              {language === 'ne' ? 'प्रयोगकर्तालाई एडमिन बनाउनुहोस्' : 'Make User Admin'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 bg-primary-container text-on-primary hover:bg-primary active:scale-95 transition-all duration-150 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>{t.adminStaff.addStaff}</span>
          </button>
        </div>
      </div>

      {/* Bento Summary Stats */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-on-surface-variant">
              {language === 'ne' ? 'जम्मा कर्मचारी' : 'Total Staff'}
            </p>
            <p className="text-2xl font-bold text-on-surface mt-1">
              {loading ? '—' : fmtNum(stats.total)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-primary">
            <span className="material-symbols-outlined">groups</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-on-surface-variant">
              {language === 'ne' ? 'सक्रिय' : 'Active Now'}
            </p>
            <p className="text-2xl font-bold text-secondary mt-1">
              {loading ? '—' : fmtNum(stats.active)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-secondary-container flex items-center justify-center text-on-secondary-container">
            <span className="material-symbols-outlined">verified_user</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-on-surface-variant">
              {t.adminStaff.wardOfficer}
            </p>
            <p className="text-2xl font-bold text-on-surface mt-1">
              {loading ? '—' : fmtNum(stats.officers)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary-fixed flex items-center justify-center text-on-primary-fixed-variant">
            <span className="material-symbols-outlined">badge</span>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-on-surface-variant">
              {t.app.superAdmin}
            </p>
            <p className="text-2xl font-bold text-tertiary mt-1">
              {loading ? '—' : fmtNum(stats.superAdmins)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-tertiary-fixed flex items-center justify-center text-on-tertiary-fixed-variant">
            <span className="material-symbols-outlined">
              admin_panel_settings
            </span>
          </div>
        </div>
      </section>

      {/* Search & Filter Bar */}
      <section className="space-y-3">
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              language === 'ne'
                ? 'नाम, इमेल, वडा वा अनुमति खोज्नुहोस्...'
                : 'Search by name, email, ward, or permission...'
            }
            className="w-full pl-11 pr-4 py-3 bg-surface-container-lowest border border-outline-variant rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { key: 'all', label: `${t.adminStaff.allStaff} (${fmtNum(stats.total)})` },
              { key: 'staff', label: t.adminStaff.wardOfficer },
              { key: 'super_admin', label: t.app.superAdmin },
              { key: 'active', label: t.adminStaff.activeOnly },
            ] as Array<{ key: RoleFilter; label: string }>
          ).map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setRoleFilter(chip.key)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                roleFilter === chip.key
                  ? 'bg-primary-container text-on-primary'
                  : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </section>

      {/* Staff Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-surface-container-lowest rounded-2xl p-4 h-52 animate-pulse"
            />
          ))}
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-10 ambient-card text-center text-sm text-on-surface-variant">
          {t.common.noData}
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStaff.map((member) => {
            const initials = member.full_name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            const isSuper = member.role === 'super_admin';

            return (
              <article
                key={member.id}
                className="bg-surface-container-lowest rounded-2xl p-4 ambient-card flex flex-col justify-between gap-4 border border-outline-variant/20"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-base shrink-0 ${
                          isSuper
                            ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                            : 'bg-primary-fixed text-on-primary-fixed-variant'
                        }`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-on-surface truncate">
                          {member.full_name}
                        </h3>
                        <p className="text-[11px] text-on-surface-variant truncate">
                          {member.email}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isSuper
                                ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                                : 'bg-secondary-container text-on-secondary-fixed-variant'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              {isSuper ? 'shield_person' : 'badge'}
                            </span>
                            {isSuper
                              ? t.app.superAdmin
                              : t.adminStaff.wardOfficer}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Active/Inactive Toggle */}
                    <label
                      aria-label="Toggle staff status"
                      className="relative inline-flex items-center cursor-pointer shrink-0"
                    >
                      <input
                        type="checkbox"
                        checked={member.is_active}
                        onChange={() => void handleToggleActive(member)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-outline-variant rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-on-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-on-primary after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-secondary" />
                    </label>
                  </div>

                  {/* Assigned Wards & Permissions */}
                  <div className="bg-surface-container-low rounded-xl p-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-on-surface-variant text-[11px] font-semibold">
                      <span className="material-symbols-outlined text-[15px]">
                        assignment_ind
                      </span>
                      <span>{t.adminStaff.assignedWardCategory}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {member.ward_number ? (
                        <span className="px-2.5 py-1 rounded-lg bg-surface-container-lowest text-on-surface text-[11px] font-medium">
                          {language === 'ne'
                            ? `वडा ${toNepaliDigits(member.ward_number)}`
                            : `Ward ${member.ward_number}`}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-surface-container-lowest text-on-surface text-[11px] font-medium">
                          {t.common.allWards}
                        </span>
                      )}

                      {isSuper ? (
                        <span className="px-2.5 py-1 rounded-lg bg-primary-fixed text-primary text-[11px] font-semibold">
                          {language === 'ne' ? 'पूर्ण अधिकार' : 'Full Access'}
                        </span>
                      ) : member.permissions.length === 0 ? (
                        <span className="px-2.5 py-1 rounded-lg bg-surface-container-lowest text-outline text-[11px]">
                          {language === 'ne'
                            ? 'कुनै अनुमति छैन'
                            : 'No permissions'}
                        </span>
                      ) : (
                        Array.from(
                          new Set(member.permissions.map((p) => p.permission))
                        )
                          .slice(0, 3)
                          .map((perm) => (
                            <span
                              key={perm}
                              className="px-2.5 py-1 rounded-lg bg-surface-container-lowest text-on-surface text-[11px] font-medium"
                            >
                              {perm.replace(/_/g, ' ')}
                            </span>
                          ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!isSuper && (
                    <button
                      type="button"
                      onClick={() => openEditPermissions(member)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-surface-container text-primary hover:bg-surface-container-high active:scale-95 transition-all text-xs font-semibold"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        tune
                      </span>
                      <span>{t.adminStaff.editPermissions}</span>
                    </button>
                  )}

                  {member.id !== profile?.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoleModalTarget(member);
                        setTargetNewRole(member.role);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-tertiary-fixed/70 text-on-tertiary-fixed-variant hover:opacity-90 active:scale-95 transition-all text-xs font-semibold"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        manage_accounts
                      </span>
                      <span>
                        {language === 'ne' ? 'भूमिका बदल्नुहोस्' : 'Change Role'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      void openAuditModal(
                        `${member.full_name} — ${t.adminStaff.viewActivity}`,
                        member.id
                      )
                    }
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-surface-container-low text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all text-xs font-semibold"
                  >
                    <span className="material-symbols-outlined text-[17px]">
                      history
                    </span>
                    <span>{t.adminStaff.viewActivity}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Add Staff Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAddOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface">
                {t.adminStaff.modalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface mb-1">
                    {t.auth.fullName} *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface mb-1">
                    {t.auth.email} *
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface mb-1">
                    {t.auth.password} *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars"
                    className="w-full h-11 px-3 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface mb-1">
                    {t.auth.mobile} ({t.common.optional})
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="w-full h-11 px-3 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  {t.common.ward} ({t.common.optional})
                </label>
                <select
                  value={newWard}
                  onChange={(e) => setNewWard(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface"
                >
                  <option value="">{t.common.allWards}</option>
                  {wardOptions.map((w) => (
                    <option key={w.wardNumber} value={w.wardNumber}>
                      {language === 'ne' ? w.labelNe : w.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <p className="text-xs font-semibold text-on-surface mb-2">
                  {language === 'ne' ? 'कर्मचारी अनुमतिहरू' : 'Staff Permissions'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-container-low text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={newPerms.includes(p.id)}
                        onChange={() =>
                          setNewPerms((prev) => toggleInArray(prev, p.id))
                        }
                        className="rounded text-primary focus:ring-primary"
                      />
                      <span className="text-on-surface font-medium">
                        {language === 'ne' ? p.labelNe : p.labelEn}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-surface-container text-on-surface-variant text-xs font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-xs font-semibold disabled:opacity-60"
                >
                  {creating ? t.common.loading : t.adminStaff.saveStaff}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Permissions Modal */}
      {permTarget && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPermTarget(null)}
        >
          <div
            className="w-full max-w-lg bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  {t.adminStaff.editPermissions}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  {permTarget.full_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPermTarget(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  {t.common.ward} Scope
                </label>
                <select
                  value={scopeWard}
                  onChange={(e) => setScopeWard(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-outline bg-surface-container-lowest text-xs text-on-surface"
                >
                  <option value="">{t.common.allWards}</option>
                  {wardOptions.map((w) => (
                    <option key={w.wardNumber} value={w.wardNumber}>
                      {language === 'ne' ? w.labelNe : w.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-on-surface mb-1">
                  {t.common.category} Scope
                </label>
                <select
                  value={scopeCategory}
                  onChange={(e) => setScopeCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-outline bg-surface-container-lowest text-xs text-on-surface"
                >
                  <option value="">{t.common.all}</option>
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {language === 'ne' ? c.labelNe : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ALL_PERMISSIONS.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-container-low text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={editPerms.includes(p.id)}
                    onChange={() =>
                      setEditPerms((prev) => toggleInArray(prev, p.id))
                    }
                    className="rounded text-primary focus:ring-primary"
                  />
                  <span className="text-on-surface font-medium">
                    {language === 'ne' ? p.labelNe : p.labelEn}
                  </span>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPermTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-surface-container text-on-surface-variant text-xs font-semibold"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={savingPerms}
                onClick={() => void handleSavePermissions()}
                className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-xs font-semibold disabled:opacity-60"
              >
                {savingPerms ? t.common.loading : t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Promote Existing User to Admin / Officer Modal */}
      {promoteOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPromoteOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  {language === 'ne'
                    ? 'दर्ता प्रयोगकर्तालाई एडमिन / अधिकृत बनाउनुहोस्'
                    : 'Promote Existing User to Admin / Officer'}
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {language === 'ne'
                    ? 'कुनै पनि नागरिक खातालाई अधिकृत (Staff) वा सुपर एडमिन बनाउनुहोस्'
                    : 'Assign Staff Officer or Super Admin access to any registered account'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoteOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handlePromoteUser} className="space-y-4">
              {/* Step 1: Search & pick user */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-on-surface block">
                  {language === 'ne'
                    ? '१. प्रयोगकर्ता छान्नुहोस् (नाम वा इमेल खोज्नुहोस्)'
                    : '1. Select User Account (Search by name or email)'}
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
                    search
                  </span>
                  <input
                    type="text"
                    value={citizenSearch}
                    onChange={(e) => setCitizenSearch(e.target.value)}
                    placeholder={
                      language === 'ne'
                        ? 'नाम, इमेल वा वडा नम्बर...'
                        : 'Search name, email, or ward...'
                    }
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="max-h-44 overflow-y-auto space-y-1.5 rounded-xl border border-outline-variant/40 p-2 bg-surface-container-low/40">
                  {citizensLoading ? (
                    <p className="text-xs text-on-surface-variant text-center py-4">
                      {t.common.loading}
                    </p>
                  ) : filteredPromoteCitizens.length === 0 ? (
                    <p className="text-xs text-on-surface-variant text-center py-4">
                      {language === 'ne'
                        ? 'कुनै नागरिक खाता भेटिएन।'
                        : 'No registered citizen accounts found.'}
                    </p>
                  ) : (
                    filteredPromoteCitizens.map((c) => {
                      const isPicked = selectedCitizen?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCitizen(c);
                            setPromoteWard(
                              c.ward_number ? String(c.ward_number) : ''
                            );
                          }}
                          className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                            isPicked
                              ? 'bg-primary-fixed/80 border-primary text-on-surface'
                              : 'bg-surface-container-lowest/70 border-transparent hover:bg-surface-container'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-on-surface truncate">
                              {c.full_name}
                            </p>
                            <p className="text-[11px] text-on-surface-variant truncate">
                              {c.email}
                              {c.ward_number
                                ? ` • ${language === 'ne' ? `वडा नं. ${toNepaliDigits(c.ward_number)}` : `Ward No. ${c.ward_number}`}`
                                : ''}
                            </p>
                          </div>
                          {isPicked && (
                            <span className="material-symbols-outlined icon-filled text-primary text-[20px] shrink-0">
                              check_circle
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Step 2: Role choice */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-on-surface block">
                  {language === 'ne'
                    ? '२. प्रदान गरिने भूमिका छान्नुहोस्'
                    : '2. Choose Admin Role'}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPromoteRole('staff')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      promoteRole === 'staff'
                        ? 'bg-primary-fixed/70 border-primary'
                        : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-primary font-bold text-xs">
                      <span className="material-symbols-outlined text-[18px]">
                        badge
                      </span>
                      <span>{t.adminStaff.wardOfficer}</span>
                    </div>
                    <p className="text-[11px] text-on-surface-variant mt-1">
                      {language === 'ne'
                        ? 'गुनासो व्यवस्थापन र तोकिएको अनुमति'
                        : 'Manage complaints with scoped permissions'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPromoteRole('super_admin')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      promoteRole === 'super_admin'
                        ? 'bg-tertiary-fixed/80 border-tertiary'
                        : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-tertiary font-bold text-xs">
                      <span className="material-symbols-outlined text-[18px]">
                        shield_person
                      </span>
                      <span>{t.app.superAdmin}</span>
                    </div>
                    <p className="text-[11px] text-on-surface-variant mt-1">
                      {language === 'ne'
                        ? 'पूर्ण प्रशासनिक अधिकार र सेटिङ'
                        : 'Full admin access, staff & app settings'}
                    </p>
                  </button>
                </div>
              </div>

              {/* Step 3: Optional Ward & Permissions for Staff */}
              {promoteRole === 'staff' && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-on-surface block mb-1">
                      {language === 'ne'
                        ? 'वडा दायरा (वैकल्पिक)'
                        : 'Ward Scope (Optional)'}
                    </label>
                    <select
                      value={promoteWard}
                      onChange={(e) => setPromoteWard(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface"
                    >
                      <option value="">{t.common.allWards}</option>
                      {wardOptions.map((w) => (
                        <option key={w.wardNumber} value={w.wardNumber}>
                          {language === 'ne' ? w.labelNe : w.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-on-surface mb-2">
                      {language === 'ne' ? 'कर्मचारी अनुमतिहरू' : 'Officer Permissions'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ALL_PERMISSIONS.map((perm) => (
                        <label
                          key={perm.id}
                          className="flex items-center gap-2 p-2 rounded-lg bg-surface-container-low text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={promotePerms.includes(perm.id)}
                            onChange={() =>
                              setPromotePerms((prev) =>
                                toggleInArray(prev, perm.id)
                              )
                            }
                            className="rounded border-outline text-primary-container"
                          />
                          <span className="text-on-surface">
                            {language === 'ne' ? perm.labelNe : perm.labelEn}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPromoteOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={promoting || !selectedCitizen}
                  className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary disabled:opacity-50"
                >
                  {promoting
                    ? t.common.loading
                    : language === 'ne'
                      ? 'भूमिका प्रदान गर्नुहोस्'
                      : 'Assign Admin Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Existing Staff / Admin Role Modal */}
      {roleModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRoleModalTarget(null)}
        >
          <div
            className="w-full max-w-md bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  {language === 'ne' ? 'भूमिका परिवर्तन गर्नुहोस्' : 'Change Account Role'}
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {roleModalTarget.full_name} ({roleModalTarget.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalTarget(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-2">
              {(
                [
                  {
                    role: 'super_admin' as UserRole,
                    icon: 'shield_person',
                    title: t.app.superAdmin,
                    desc:
                      language === 'ne'
                        ? 'पूर्ण प्रशासनिक पहुँच (स्टाफ, सेटिङ र सबै मोड्युल)'
                        : 'Full administrative control across all modules',
                  },
                  {
                    role: 'staff' as UserRole,
                    icon: 'badge',
                    title: t.adminStaff.wardOfficer,
                    desc:
                      language === 'ne'
                        ? 'गुनासो र वडा व्यवस्थापन अधिकृत'
                        : 'Municipal officer with configurable permissions',
                  },
                  {
                    role: 'citizen' as UserRole,
                    icon: 'person',
                    title: language === 'ne' ? 'नागरिक (एडमिन पहुँच हटाउनुहोस्)' : 'Citizen (Remove Admin Access)',
                    desc:
                      language === 'ne'
                        ? 'साधारण नागरिक खातामा फर्काउनुहोस्'
                        : 'Revert back to standard citizen portal access',
                  },
                ]
              ).map((opt) => (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => setTargetNewRole(opt.role)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                    targetNewRole === opt.role
                      ? 'bg-primary-fixed/70 border-primary'
                      : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-primary mt-0.5">
                    {opt.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-on-surface">
                      {opt.title}
                    </p>
                    <p className="text-[11px] text-on-surface-variant">
                      {opt.desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoleModalTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:bg-surface-container"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={savingRole || targetNewRole === roleModalTarget.role}
                onClick={() => void handleChangeMemberRole()}
                className="px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary disabled:opacity-50"
              >
                {savingRole ? t.common.loading : t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs Modal */}
      {auditTarget && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAuditTarget(null)}
        >
          <div
            className="w-full max-w-xl bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface">
                {auditTarget.title}
              </h3>
              <button
                type="button"
                onClick={() => setAuditTarget(null)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {auditLoading ? (
                <p className="text-xs text-on-surface-variant py-6 text-center">
                  {t.common.loading}
                </p>
              ) : auditLogs.length === 0 ? (
                <p className="text-xs text-on-surface-variant py-6 text-center">
                  {t.common.noData}
                </p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-surface-container-low text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-primary font-mono">
                        {log.action}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-on-surface-variant">
                      {log.entity_type}
                      {log.entity_id ? ` • ${log.entity_id.slice(0, 8)}...` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StaffManagementPage;
