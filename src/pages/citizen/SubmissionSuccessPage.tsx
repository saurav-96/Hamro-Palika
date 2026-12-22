import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { getComplaintDetails } from '../../services/complaintService';
import { useToast } from '../../components/shared/Toast';
import { LoadingScreen } from '../../components/shared/LoadingScreen';
import {
  getCategoryMeta,
  toNepaliDigits,
  type Complaint,
} from '../../types/database';

interface SuccessLocationState {
  complaint?: Complaint;
}

export function SubmissionSuccessPage(): React.ReactElement {
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const stateComplaint = (location.state as SuccessLocationState | null)
    ?.complaint;
  const complaintIdFromQuery = searchParams.get('id');

  const [complaint, setComplaint] = useState<Complaint | null>(
    stateComplaint ?? null
  );
  const [loading, setLoading] = useState(!stateComplaint && Boolean(complaintIdFromQuery));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (complaint || !complaintIdFromQuery) return;
    let active = true;

    const loadComplaint = async () => {
      setLoading(true);
      try {
        const details = await getComplaintDetails(complaintIdFromQuery);
        if (active && details) {
          setComplaint(details.complaint);
        }
      } catch (err) {
        console.error('[SubmissionSuccessPage] Failed to load complaint:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadComplaint();
    return () => {
      active = false;
    };
  }, [complaint, complaintIdFromQuery]);

  if (loading) {
    return <LoadingScreen />;
  }

  const handleCopyReference = async () => {
    if (!complaint?.reference_number) return;
    try {
      await navigator.clipboard.writeText(complaint.reference_number);
      setCopied(true);
      showToast(t.common.copied, 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(complaint.reference_number, 'info');
    }
  };

  const categoryMeta = complaint
    ? getCategoryMeta(complaint.category)
    : getCategoryMeta('other');
  const categoryLabel =
    language === 'ne' ? categoryMeta.labelNe : categoryMeta.labelEn;

  const wardDisplay = complaint
    ? `${t.common.ward} ${
        language === 'ne'
          ? toNepaliDigits(complaint.ward_number)
          : complaint.ward_number
      }${complaint.address ? `, ${complaint.address}` : ''}`
    : '—';

  const dateDisplay = complaint
    ? new Date(complaint.created_at).toLocaleString(
        language === 'ne' ? 'ne-NP' : 'en-US',
        {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }
      )
    : '—';

  return (
    <div className="bg-surface text-on-surface min-h-[100dvh] flex flex-col justify-between antialiased selection:bg-primary-fixed selection:text-on-primary-fixed">
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 w-full max-w-md mx-auto">
        {/* Animated Checkmark Illustration */}
        <div className="relative flex items-center justify-center mb-6">
          <div className="absolute w-28 h-28 rounded-full bg-secondary-container animate-soft-pulse" />
          <div className="relative w-20 h-20 rounded-full bg-secondary flex items-center justify-center shadow-md animate-pop-in">
            <span className="material-symbols-outlined icon-filled text-on-secondary text-[44px]">
              check
            </span>
          </div>
        </div>

        {/* Headings */}
        <div className="text-center space-y-1.5 mb-6">
          <h1 className="font-title-lg text-headline-lg text-on-surface leading-snug">
            {t.submitSuccess.title}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-xs mx-auto">
            {t.submitSuccess.subtitle}
          </p>
        </div>

        {/* Summary Card */}
        <section className="w-full bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/30 mb-8">
          {/* Reference ID Header */}
          <div className="flex items-center justify-between bg-surface-container-low rounded-lg px-4 py-3 mb-4">
            <div>
              <span className="block font-label-sm text-label-sm text-on-surface-variant">
                {t.submitSuccess.referenceIdLabel}
              </span>
              <span className="font-headline-md text-headline-md text-primary tracking-tight font-mono">
                {complaint?.reference_number ?? '—'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyReference}
              disabled={!complaint?.reference_number}
              aria-label={t.common.copy}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-lowest text-primary hover:bg-primary-fixed/50 active:scale-95 transition-all duration-200 shadow-sm border border-outline-variant/30 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span className="font-label-md text-label-md">
                {copied ? t.common.copied : t.common.copy}
              </span>
            </button>
          </div>

          {/* Details Grid */}
          <div className="space-y-3.5 px-1">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center shrink-0 text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  {categoryMeta.icon}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.submitSuccess.categoryLabel}
                </p>
                <p className="font-title-md text-title-md text-on-surface">
                  {categoryLabel}
                </p>
              </div>
            </div>

            <div className="h-px bg-outline-variant/25" />

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center shrink-0 text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  location_on
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.submitSuccess.wardLabel}
                </p>
                <p className="font-title-md text-title-md text-on-surface">
                  {wardDisplay}
                </p>
              </div>
            </div>

            <div className="h-px bg-outline-variant/25" />

            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center shrink-0 text-primary">
                <span className="material-symbols-outlined text-[20px]">
                  calendar_today
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.submitSuccess.dateLabel}
                </p>
                <p className="font-title-md text-title-md text-on-surface">
                  {dateDisplay}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Action Buttons */}
        <div className="w-full space-y-3">
          {complaint && (
            <button
              type="button"
              onClick={() => navigate(`/complaints/${complaint.id}`)}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-primary-container text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm hover:bg-primary active:scale-95 transition-all duration-200"
            >
              <span className="material-symbols-outlined text-[20px]">
                assignment
              </span>
              <span>{t.submitSuccess.viewComplaint}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/home', { replace: true })}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-surface-container-lowest text-primary border border-outline-variant font-label-lg text-label-lg flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-95 transition-all duration-200"
          >
            <span className="material-symbols-outlined text-[20px]">home</span>
            <span>{t.submitSuccess.returnHome}</span>
          </button>
        </div>
      </main>
    </div>
  );
}

export default SubmissionSuccessPage;
