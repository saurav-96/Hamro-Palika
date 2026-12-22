import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { useToast } from '../../components/shared/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  addInternalNote,
  assignComplaintStaff,
  getAdminComplaintDetails,
  getStaffList,
  sendComplaintResponse,
  updateComplaintStatus,
  type AdminComplaintDetails,
  type StaffMemberWithPermissions,
} from '../../services/adminService';
import {
  COMPLAINT_STATUSES,
  getCategoryMeta,
  getStatusMeta,
  toNepaliDigits,
  type ComplaintStatus,
} from '../../types/database';

export function AdminComplaintDetailsPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { user, hasPermission } = useAuth();
  const { language, t } = useLanguage();
  const { showToast } = useToast();

  const [details, setDetails] = useState<AdminComplaintDetails | null>(null);
  const [staffList, setStaffList] = useState<StaffMemberWithPermissions[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedStatus, setSelectedStatus] =
    useState<ComplaintStatus>('pending');
  const [statusNote, setStatusNote] = useState('');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [responseText, setResponseText] = useState('');
  const [internalNoteText, setInternalNoteText] = useState('');

  const [savingStatus, setSavingStatus] = useState(false);
  const [assigningStaff, setAssigningStaff] = useState(false);
  const [sendingResponse, setSendingResponse] = useState(false);
  const [addingNote, setAddingNote] = useState(false);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [data, staff] = await Promise.all([
        getAdminComplaintDetails(id),
        getStaffList().catch(() => [] as StaffMemberWithPermissions[]),
      ]);
      setDetails(data);
      setStaffList(staff.filter((s) => s.is_active));
      if (data) {
        setSelectedStatus(data.complaint.status);
        setSelectedStaffId(data.complaint.assigned_staff_id ?? '');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : t.validation.networkError,
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [id, showToast, t.validation.networkError]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const complaint = details?.complaint;
  const canUpdateStatus = complaint
    ? hasPermission('update_status', complaint.ward_number, complaint.category)
    : false;
  const canAssign = complaint
    ? hasPermission(
        'manage_complaints',
        complaint.ward_number,
        complaint.category
      )
    : false;
  const canRespond = complaint
    ? hasPermission(
        'respond_citizens',
        complaint.ward_number,
        complaint.category
      )
    : false;

  const formatDateTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(
        language === 'ne' ? 'ne-NP' : 'en-GB',
        {
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }
      );
    } catch {
      return iso;
    }
  };

  // Merge statusHistory + responses chronologically for the left timeline
  const timelineItems = useMemo(() => {
    if (!details) return [];
    const items: Array<{
      id: string;
      kind: 'status' | 'response';
      createdAt: string;
      title: string;
      body: string | null;
    }> = [];

    for (const h of details.statusHistory) {
      const meta = getStatusMeta(h.new_status);
      items.push({
        id: `hist-${h.id}`,
        kind: 'status',
        createdAt: h.created_at,
        title:
          language === 'ne'
            ? `अवस्था परिवर्तन: ${meta.labelNe}`
            : `Status Updated: ${meta.labelEn}`,
        body: h.note,
      });
    }

    for (const r of details.responses) {
      items.push({
        id: `resp-${r.id}`,
        kind: 'response',
        createdAt: r.created_at,
        title:
          language === 'ne'
            ? 'प्रशासनिक आधिकारिक जवाफ'
            : 'Official Admin Response',
        body: r.message,
      });
    }

    return items.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [details, language]);

  const handleStatusSave = async (
    targetStatus: ComplaintStatus,
    reason?: string
  ) => {
    if (!complaint) return;
    if (targetStatus === 'rejected' && (!reason || !reason.trim())) {
      setRejectModalOpen(true);
      return;
    }
    setSavingStatus(true);
    try {
      await updateComplaintStatus(
        complaint.id,
        targetStatus,
        statusNote.trim() || null,
        reason?.trim() || null
      );
      showToast(
        language === 'ne'
          ? 'गुनासोको अवस्था अद्यावधिक भयो।'
          : 'Complaint status updated.',
        'success'
      );
      setStatusNote('');
      setRejectionReason('');
      setRejectModalOpen(false);
      await loadDetails();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update status.',
        'error'
      );
    } finally {
      setSavingStatus(false);
    }
  };

  const handleAssignStaff = async () => {
    if (!complaint) return;
    setAssigningStaff(true);
    try {
      await assignComplaintStaff(complaint.id, selectedStaffId || null);
      showToast(
        language === 'ne'
          ? 'कर्मचारी सफलतापूर्वक तोकियो।'
          : 'Staff assignment updated.',
        'success'
      );
      await loadDetails();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to assign staff.',
        'error'
      );
    } finally {
      setAssigningStaff(false);
    }
  };

  const handleSendResponse = async () => {
    if (!complaint || !user || !responseText.trim()) return;
    setSendingResponse(true);
    try {
      await sendComplaintResponse(complaint.id, user.id, responseText.trim());
      setResponseText('');
      showToast(
        language === 'ne'
          ? 'नागरिकलाई आधिकारिक जवाफ पठाइयो।'
          : 'Official response sent to citizen.',
        'success'
      );
      await loadDetails();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to send response.',
        'error'
      );
    } finally {
      setSendingResponse(false);
    }
  };

  const handleAddInternalNote = async () => {
    if (!complaint || !user || !internalNoteText.trim()) return;
    setAddingNote(true);
    try {
      await addInternalNote(complaint.id, user.id, internalNoteText.trim());
      setInternalNoteText('');
      showToast(
        language === 'ne'
          ? 'आन्तरिक टिपोट सुरक्षित गरियो।'
          : 'Internal note saved.',
        'success'
      );
      await loadDetails();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to add internal note.',
        'error'
      );
    } finally {
      setAddingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-48 bg-surface-container rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 bg-surface-container-lowest rounded-xl animate-pulse" />
          <div className="lg:col-span-5 h-96 bg-surface-container-lowest rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!details || !complaint) {
    return (
      <div className="bg-surface-container-lowest rounded-xl p-10 ambient-card text-center space-y-3">
        <span className="material-symbols-outlined text-4xl text-error">
          search_off
        </span>
        <h2 className="text-lg font-bold text-on-surface">
          {language === 'ne' ? 'गुनासो फेला परेन' : 'Complaint Not Found'}
        </h2>
        <Link
          to="/admin/complaints"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-semibold"
        >
          <span className="material-symbols-outlined text-[16px]">
            arrow_back
          </span>
          <span>{t.common.back}</span>
        </Link>
      </div>
    );
  }

  const cat = getCategoryMeta(complaint.category);
  const citizen = details.citizen;
  const citizenInitials = (citizen?.full_name ?? 'CZ')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-5">
      {/* Sub-header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/complaints"
            className="w-10 h-10 rounded-xl bg-surface-container-lowest border border-outline-variant/40 flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
            aria-label={t.common.back}
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </Link>
          <div>
            <h2 className="text-xl font-bold text-on-surface">
              {t.adminComplaintDetail.title}
            </h2>
            <p className="text-xs text-on-surface-variant font-mono">
              #{complaint.reference_number}
            </p>
          </div>
        </div>
        <StatusBadge status={complaint.status} />
      </div>

      {/* Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Complaint Details, Photos, Citizen Profile, History */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Complete Complaint Info Card */}
          <section className="bg-surface-container-lowest rounded-xl p-5 ambient-card ring-1 ring-outline-variant/30">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold font-mono">
                  #{complaint.reference_number}
                </span>
                <span className="px-3 py-1 rounded-full bg-surface-container text-on-surface-variant text-xs font-semibold inline-flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]">
                    {cat.icon}
                  </span>
                  {language === 'ne' ? cat.labelNe : cat.labelEn}
                </span>
              </div>
              <span className="text-[11px] font-medium text-on-surface-variant inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">
                  schedule
                </span>
                {formatDateTime(complaint.created_at)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-primary text-sm font-semibold mb-4">
              <span className="material-symbols-outlined text-[18px]">
                location_on
              </span>
              <span>
                {language === 'ne'
                  ? `वडा नं. ${toNepaliDigits(complaint.ward_number)}`
                  : `Ward No. ${complaint.ward_number}`}
                {complaint.address ? ` • ${complaint.address}` : ''}
              </span>
              {complaint.latitude !== null && complaint.longitude !== null && (
                <a
                  href={`https://maps.google.com/?q=${complaint.latitude},${complaint.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-2 text-xs underline text-surface-tint inline-flex items-center gap-0.5"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    open_in_new
                  </span>
                  GPS ({complaint.latitude.toFixed(4)},{' '}
                  {complaint.longitude.toFixed(4)})
                </a>
              )}
            </div>

            <div className="bg-surface-container-low rounded-xl p-4 mb-5">
              <p className="text-sm text-on-surface leading-relaxed whitespace-pre-wrap">
                {complaint.description}
              </p>
            </div>

            {complaint.rejection_reason && (
              <div className="bg-error-container/60 border border-error/30 rounded-xl p-3.5 mb-5 text-xs text-on-error-container">
                <span className="font-bold">
                  {language === 'ne' ? 'अस्वीकृतिको कारण: ' : 'Rejection Reason: '}
                </span>
                {complaint.rejection_reason}
              </div>
            )}

            {/* Attached Photos */}
            <div>
              <h3 className="text-sm font-semibold text-on-surface mb-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">
                  photo_library
                </span>
                {t.complaintDetails.photosHeading} ({details.images.length})
              </h3>
              {details.images.length === 0 ? (
                <p className="text-xs text-on-surface-variant bg-surface-container-low rounded-xl p-4">
                  {t.complaintDetails.noPhotos}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {details.images.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => img.signedUrl && setLightboxUrl(img.signedUrl)}
                      className="overflow-hidden rounded-xl bg-surface-container-low ring-1 ring-outline-variant/30 group text-left"
                    >
                      {img.signedUrl ? (
                        <img
                          src={img.signedUrl}
                          alt="Complaint attachment"
                          className="w-full h-44 object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-44 flex items-center justify-center text-xs text-on-surface-variant">
                          Image unavailable
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Citizen Profile Card */}
          <section className="bg-surface-container-lowest rounded-xl p-5 ambient-card ring-1 ring-outline-variant/30">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">
                  person
                </span>
                {t.adminComplaintDetail.citizenProfile}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                {t.profile.verifiedCitizen}
              </span>
            </div>
            {citizen ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-bold text-base shrink-0 overflow-hidden">
                  {citizen.profile_image ? (
                    <img
                      src={citizen.profile_image}
                      alt={citizen.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    citizenInitials
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                  <div>
                    <p className="text-[11px] text-on-surface-variant">
                      {t.auth.fullName}
                    </p>
                    <p className="text-sm font-semibold text-on-surface">
                      {citizen.full_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-on-surface-variant">
                      {t.common.ward}
                    </p>
                    <p className="text-sm font-semibold text-on-surface">
                      {citizen.ward_number
                        ? language === 'ne'
                          ? `वडा नं. ${toNepaliDigits(citizen.ward_number)}`
                          : `Ward No. ${citizen.ward_number}`
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-on-surface-variant">
                      {t.auth.email}
                    </p>
                    <p className="text-xs text-on-surface">{citizen.email}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-on-surface-variant">
                      {t.auth.mobile}
                    </p>
                    <p className="text-xs text-on-surface">
                      {citizen.phone ?? '—'}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                {t.common.noData}
              </p>
            )}
          </section>

          {/* Complaint History & Responses Timeline */}
          <section className="bg-surface-container-lowest rounded-xl p-5 ambient-card ring-1 ring-outline-variant/30">
            <h3 className="text-base font-semibold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">
                history
              </span>
              {t.adminComplaintDetail.historyTimeline}
            </h3>
            {timelineItems.length === 0 ? (
              <p className="text-xs text-on-surface-variant">
                {t.complaintDetails.noResponseYet}
              </p>
            ) : (
              <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-outline-variant">
                {timelineItems.map((item) => (
                  <div key={item.id} className="relative">
                    <span
                      className={`absolute -left-6 top-1 w-4 h-4 rounded-full ring-4 ring-surface-container-lowest ${
                        item.kind === 'response'
                          ? 'bg-primary'
                          : 'bg-secondary'
                      }`}
                    />
                    <div
                      className={
                        item.kind === 'response'
                          ? 'bg-surface-container-low rounded-xl p-3.5'
                          : ''
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <span
                          className={`text-xs font-semibold ${
                            item.kind === 'response'
                              ? 'text-primary'
                              : 'text-on-surface'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-[11px] text-on-surface-variant">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                      {item.body && (
                        <p className="text-xs text-on-surface-variant leading-relaxed">
                          {item.body}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Administrative Action Panel */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20">
          <div className="bg-surface-container-lowest rounded-xl p-5 shadow-md ring-1 ring-outline-variant/30 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">
                  admin_panel_settings
                </span>
                {t.adminComplaintDetail.adminActions}
              </h2>
            </div>

            {/* Status Dropdown */}
            <div className="space-y-2">
              <label
                className="block text-xs font-semibold text-on-surface"
                htmlFor="status-select"
              >
                {t.adminComplaintDetail.statusSelect}
              </label>
              <div className="flex gap-2">
                <select
                  id="status-select"
                  disabled={!canUpdateStatus || savingStatus}
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(e.target.value as ComplaintStatus)
                  }
                  className="flex-1 rounded-xl border border-outline bg-surface-container-lowest text-on-surface text-sm focus:border-primary focus:ring-primary py-2.5 px-3 disabled:opacity-60"
                >
                  {COMPLAINT_STATUSES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {language === 'ne'
                        ? `${st.labelNe} (${st.labelEn})`
                        : `${st.labelEn} (${st.labelNe})`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!canUpdateStatus || savingStatus}
                  onClick={() => void handleStatusSave(selectedStatus)}
                  className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-semibold hover:bg-primary disabled:opacity-50 transition-colors shrink-0"
                >
                  {savingStatus ? t.common.loading : t.common.save}
                </button>
              </div>
              <input
                type="text"
                disabled={!canUpdateStatus}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder={
                  language === 'ne'
                    ? 'अवस्था परिवर्तन टिप्पणी (वैकल्पिक)...'
                    : 'Status change note (optional)...'
                }
                className="w-full rounded-xl border border-outline-variant bg-surface-container-low/50 text-xs text-on-surface px-3 py-2 focus:outline-none focus:border-primary"
              />
            </div>

            {/* Assign to Staff Member Selector */}
            <div className="space-y-2">
              <label
                className="block text-xs font-semibold text-on-surface"
                htmlFor="staff-select"
              >
                {t.adminComplaintDetail.staffSelect}
              </label>
              <div className="flex gap-2">
                <select
                  id="staff-select"
                  disabled={!canAssign || assigningStaff}
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="flex-1 rounded-xl border border-outline bg-surface-container-lowest text-on-surface text-sm focus:border-primary focus:ring-primary py-2.5 px-3 disabled:opacity-60"
                >
                  <option value="">
                    {language === 'ne'
                      ? '-- कर्मचारी छनोट गर्नुहोस् --'
                      : '-- Unassigned --'}
                  </option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} (
                      {s.ward_number
                        ? `W${s.ward_number}`
                        : s.role === 'super_admin'
                          ? 'Super Admin'
                          : 'All Wards'}
                      )
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!canAssign || assigningStaff}
                  onClick={() => void handleAssignStaff()}
                  className="px-4 py-2 rounded-xl bg-surface-container text-primary text-xs font-semibold hover:bg-surface-container-high disabled:opacity-50 transition-colors shrink-0"
                >
                  {assigningStaff
                    ? t.common.loading
                    : language === 'ne'
                      ? 'तोक्नुहोस्'
                      : 'Assign'}
                </button>
              </div>
            </div>

            {/* Write Response to Citizen */}
            <div>
              <label
                className="block text-xs font-semibold text-on-surface mb-1.5"
                htmlFor="citizen-response"
              >
                {t.adminComplaintDetail.citizenResponse}
              </label>
              <textarea
                id="citizen-response"
                rows={3}
                disabled={!canRespond || sendingResponse}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder={t.adminComplaintDetail.citizenResponsePlaceholder}
                className="w-full rounded-xl border border-outline bg-surface-container-lowest text-on-surface text-sm focus:border-primary focus:ring-primary p-3 disabled:opacity-60"
              />
              <button
                type="button"
                disabled={
                  !canRespond || sendingResponse || !responseText.trim()
                }
                onClick={() => void handleSendResponse()}
                className="mt-2.5 w-full min-h-[44px] rounded-xl bg-primary-container hover:bg-primary disabled:opacity-50 text-on-primary text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-all duration-150"
              >
                <span className="material-symbols-outlined text-[18px]">
                  send
                </span>
                <span>{t.adminComplaintDetail.sendResponse}</span>
              </button>
            </div>

            {/* Internal Administrative Notes */}
            <div className="space-y-2">
              <label
                className="block text-xs font-semibold text-on-surface"
                htmlFor="internal-notes"
              >
                {t.adminComplaintDetail.internalNotes}
              </label>
              <textarea
                id="internal-notes"
                rows={2}
                value={internalNoteText}
                onChange={(e) => setInternalNoteText(e.target.value)}
                placeholder={t.adminComplaintDetail.internalNotesPlaceholder}
                className="w-full rounded-xl border border-outline bg-surface-container-low text-on-surface text-sm focus:border-primary focus:ring-primary p-3"
              />
              <button
                type="button"
                disabled={addingNote || !internalNoteText.trim()}
                onClick={() => void handleAddInternalNote()}
                className="w-full py-2 rounded-xl bg-surface-container text-on-surface text-xs font-semibold hover:bg-surface-container-high disabled:opacity-50 transition-colors"
              >
                {addingNote
                  ? t.common.loading
                  : language === 'ne'
                    ? 'आन्तरिक टिपोट थप्नुहोस्'
                    : 'Save Internal Note'}
              </button>

              {details.internalNotes.length > 0 && (
                <div className="space-y-2 pt-2 max-h-40 overflow-y-auto">
                  {details.internalNotes.map((n) => (
                    <div
                      key={n.id}
                      className="p-2.5 rounded-lg bg-tertiary-fixed/40 border border-tertiary/20 text-xs"
                    >
                      <p className="text-on-surface">{n.note}</p>
                      <p className="text-[10px] text-on-surface-variant mt-1">
                        {formatDateTime(n.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons: Mark as Resolved & Reject with Reason */}
            <div className="pt-2 flex flex-col gap-2.5 border-t border-outline-variant/30">
              <button
                type="button"
                disabled={
                  !canUpdateStatus ||
                  savingStatus ||
                  complaint.status === 'resolved'
                }
                onClick={() => void handleStatusSave('resolved')}
                className="w-full min-h-[46px] rounded-xl bg-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-50 text-on-secondary text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-all duration-150"
              >
                <span className="material-symbols-outlined text-[20px]">
                  check_circle
                </span>
                <span>{t.adminComplaintDetail.markResolved}</span>
              </button>

              <button
                type="button"
                disabled={
                  !canUpdateStatus ||
                  savingStatus ||
                  complaint.status === 'rejected'
                }
                onClick={() => setRejectModalOpen(true)}
                className="w-full min-h-[46px] rounded-xl border border-error text-error hover:bg-error-container/40 disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-all duration-150"
              >
                <span className="material-symbols-outlined text-[20px]">
                  cancel
                </span>
                <span>{t.adminComplaintDetail.rejectWithReason}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Reject with Reason Modal */}
      {rejectModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRejectModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-surface-container-lowest rounded-2xl p-6 ambient-float border border-outline-variant/40 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-on-surface">
              {t.adminComplaintDetail.rejectWithReason}
            </h3>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder={t.adminComplaintDetail.rejectionReasonPlaceholder}
              className="w-full rounded-xl border border-outline bg-surface-container-lowest text-sm text-on-surface p-3 focus:outline-none focus:border-error"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-surface-container text-on-surface-variant text-xs font-semibold"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={!rejectionReason.trim() || savingStatus}
                onClick={() =>
                  void handleStatusSave('rejected', rejectionReason)
                }
                className="px-4 py-2 rounded-xl bg-error text-on-error text-xs font-semibold disabled:opacity-50"
              >
                {savingStatus
                  ? t.common.loading
                  : t.adminComplaintDetail.rejectWithReason}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="fixed top-4 right-4 w-10 h-10 rounded-full bg-surface-container-lowest text-on-surface flex items-center justify-center"
            aria-label={t.common.close}
          >
            <span className="material-symbols-outlined">close</span>
          </button>
          <img
            src={lightboxUrl}
            alt="Full resolution complaint attachment"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

export default AdminComplaintDetailsPage;
