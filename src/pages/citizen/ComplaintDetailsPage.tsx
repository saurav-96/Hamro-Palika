import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getComplaintDetails,
  type ComplaintDetails,
} from '../../services/complaintService';
import { CategoryIcon } from '../../components/shared/CategoryIcon';
import { StatusBadge } from '../../components/shared/StatusBadge';
import { LoadingScreen } from '../../components/shared/LoadingScreen';
import { NetworkBanner } from '../../components/shared/NetworkBanner';
import { useToast } from '../../components/shared/Toast';
import {
  getStatusMeta,
  toNepaliDigits,
  type ComplaintStatus,
} from '../../types/database';

function formatDateTime(iso: string, language: 'ne' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(language === 'ne' ? 'ne-NP' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const ORDERED_WORKFLOW: readonly ComplaintStatus[] = [
  'pending',
  'reviewing',
  'in_progress',
  'resolved',
];

export function ComplaintDetailsPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { language, t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [details, setDetails] = useState<ComplaintDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadDetails = async () => {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await getComplaintDetails(id);
        if (active) {
          setDetails(res);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : t.validation.networkError
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadDetails();
    return () => {
      active = false;
    };
  }, [id, t.validation.networkError]);

  const handleShare = async () => {
    if (!details) return;
    const shareTitle = `${t.app.name} — ${details.complaint.reference_number}`;
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: details.complaint.description.slice(0, 120),
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(
        `${details.complaint.reference_number} — ${shareUrl}`
      );
      showToast(t.common.copied, 'success');
    } catch {
      showToast(details.complaint.reference_number, 'info');
    }
  };

  if (loading) {
    return <LoadingScreen />;
  }

  if (errorMsg || !details) {
    return (
      <div className="min-h-[100dvh] bg-background text-on-background flex flex-col">
        <header className="sticky top-0 z-40 w-full bg-surface shadow-sm">
          <div className="max-w-3xl mx-auto flex items-center gap-3 px-4 h-16">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label={t.common.back}
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <h1 className="font-headline-md text-headline-md font-bold text-primary">
              {t.complaintDetails.title}
            </h1>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface-container-lowest rounded-2xl p-6 text-center shadow-sm border border-outline-variant/30 space-y-3">
            <span className="material-symbols-outlined text-error text-[36px]">
              error_outline
            </span>
            <p className="text-sm text-on-surface-variant">
              {errorMsg ?? t.common.noData}
            </p>
            <button
              type="button"
              onClick={() => navigate('/complaints')}
              className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-sm font-semibold"
            >
              {t.common.back}
            </button>
          </div>
        </main>
      </div>
    );
  }

  const { complaint, images, statusHistory, responses } = details;
  const formatNum = (n: number) =>
    language === 'ne' ? toNepaliDigits(n) : String(n);

  // Build timeline: use real statusHistory rows; if empty, show initial submitted entry
  const historyItems =
    statusHistory.length > 0
      ? statusHistory
      : [
          {
            id: 'initial',
            complaint_id: complaint.id,
            previous_status: null,
            new_status: complaint.status,
            updated_by: null,
            note: t.complaintDetails.submittedLabel,
            created_at: complaint.created_at,
          },
        ];

  const currentStepIndex = ORDERED_WORKFLOW.indexOf(complaint.status);
  const upcomingSteps =
    complaint.status === 'rejected' || complaint.status === 'resolved'
      ? []
      : ORDERED_WORKFLOW.slice(
          currentStepIndex >= 0 ? currentStepIndex + 1 : 1
        );

  return (
    <div className="bg-background text-on-background min-h-[100dvh] antialiased selection:bg-primary-fixed selection:text-on-primary-fixed">
      <NetworkBanner />

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 w-full bg-surface shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between px-4 h-16">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label={t.common.back}
              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-200"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <h1 className="font-headline-md text-headline-md font-bold tracking-tight text-primary">
              {t.complaintDetails.title}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleShare}
            aria-label={t.common.share}
            className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container active:scale-95 transition-all duration-200"
          >
            <span className="material-symbols-outlined">share</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-4 py-5 space-y-4 pb-10">
        {/* Header Card */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-label-md text-label-md text-on-surface-variant bg-surface-container-low px-2.5 py-1 rounded-lg font-mono">
                ID: {complaint.reference_number}
              </span>
              <CategoryIcon category={complaint.category} size="sm" showLabel />
            </div>
            <StatusBadge status={complaint.status} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 bg-surface-container-low/60 rounded-lg p-3">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">
                location_on
              </span>
              <div>
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.submitSuccess.wardLabel}
                </p>
                <p className="font-title-md text-title-md text-on-surface">
                  {t.common.ward} {formatNum(complaint.ward_number)}
                  {complaint.address ? `, ${complaint.address}` : ''}
                </p>
                {complaint.latitude !== null &&
                  complaint.longitude !== null && (
                    <p className="text-[11px] font-mono text-on-surface-variant mt-0.5">
                      {complaint.latitude.toFixed(5)},{' '}
                      {complaint.longitude.toFixed(5)}
                    </p>
                  )}
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">
                schedule
              </span>
              <div>
                <p className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.submitSuccess.dateLabel}
                </p>
                <p className="font-title-md text-title-md text-on-surface">
                  {formatDateTime(complaint.created_at, language)}
                </p>
              </div>
            </div>
          </div>

          {complaint.status === 'rejected' && complaint.rejection_reason && (
            <div className="mt-3 rounded-xl p-3 bg-error-container/70 text-on-error-container text-sm flex items-start gap-2">
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                info
              </span>
              <div>
                <p className="font-semibold">
                  {language === 'ne' ? 'अस्वीकृतिको कारण:' : 'Rejection Reason:'}
                </p>
                <p>{complaint.rejection_reason}</p>
              </div>
            </div>
          )}
        </section>

        {/* Description Card */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="material-symbols-outlined text-primary text-[20px]">
              description
            </span>
            <h2 className="font-title-lg text-title-lg text-on-surface">
              {t.complaintDetails.descriptionHeading}
            </h2>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed whitespace-pre-line">
            {complaint.description}
          </p>
        </section>

        {/* Attached Photos Gallery */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">
                photo_library
              </span>
              <h2 className="font-title-lg text-title-lg text-on-surface">
                {t.complaintDetails.photosHeading}
              </h2>
            </div>
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              {formatNum(images.length)}
            </span>
          </div>

          {images.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              {t.complaintDetails.noPhotos}
            </p>
          ) : (
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {images.map((img) =>
                img.signedUrl ? (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setLightboxUrl(img.signedUrl)}
                    className="shrink-0 w-56 h-36 rounded-xl overflow-hidden bg-surface-container relative group border border-outline-variant/30"
                  >
                    <img
                      src={img.signedUrl}
                      alt="Complaint attachment"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                ) : null
              )}
            </div>
          )}
        </section>

        {/* Vertical Status Timeline */}
        <section className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-outline-variant/25">
          <div className="flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-primary text-[20px]">
              timeline
            </span>
            <h2 className="font-title-lg text-title-lg text-on-surface">
              {t.complaintDetails.timelineHeading}
            </h2>
          </div>

          <div className="relative pl-2 space-y-6">
            {historyItems.map((entry, idx) => {
              const meta = getStatusMeta(entry.new_status);
              const label = language === 'ne' ? meta.labelNe : meta.labelEn;
              const isLatest = idx === historyItems.length - 1;
              const hasNext = idx < historyItems.length - 1 || upcomingSteps.length > 0;

              return (
                <div key={entry.id} className="relative flex items-start gap-3.5">
                  {hasNext && (
                    <div
                      className={`absolute left-[11px] top-6 bottom-[-24px] w-0.5 ${
                        isLatest ? 'bg-outline-variant' : 'bg-secondary'
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      isLatest && entry.new_status === 'rejected'
                        ? 'bg-error text-on-error ring-4 ring-error-container'
                        : isLatest && entry.new_status !== 'resolved'
                          ? 'bg-primary-container text-on-primary ring-4 ring-primary-fixed'
                          : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      {isLatest ? meta.icon : 'check'}
                    </span>
                  </div>

                  <div className="flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <p
                        className={`font-title-md text-title-md ${
                          isLatest ? 'text-primary font-bold' : 'text-on-surface'
                        }`}
                      >
                        {label}
                      </p>
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        {formatDateTime(entry.created_at, language)}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                        {entry.note}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {upcomingSteps.map((st, idx) => {
              const meta = getStatusMeta(st);
              const label = language === 'ne' ? meta.labelNe : meta.labelEn;
              const hasMore = idx < upcomingSteps.length - 1;

              return (
                <div
                  key={st}
                  className="relative flex items-start gap-3.5 opacity-55"
                >
                  {hasMore && (
                    <div className="absolute left-[11px] top-6 bottom-[-24px] w-0.5 bg-outline-variant/60" />
                  )}
                  <div className="relative z-10 w-6 h-6 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[15px]">
                      {meta.icon}
                    </span>
                  </div>
                  <div className="flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <p className="font-title-md text-title-md text-on-surface-variant">
                        {label}
                      </p>
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        {language === 'ne' ? 'अपेक्षित' : 'Upcoming'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Official Admin Responses */}
        <section className="bg-surface-container-low rounded-xl p-4 shadow-sm border border-outline-variant/25 space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">
              support_agent
            </span>
            <h2 className="font-title-lg text-title-lg text-on-surface">
              {t.complaintDetails.adminResponseHeading}
            </h2>
          </div>

          {responses.length === 0 ? (
            <div className="bg-surface-container-lowest rounded-xl p-4 text-sm text-on-surface-variant">
              {t.complaintDetails.noResponseYet}
            </div>
          ) : (
            <div className="space-y-3">
              {responses.map((res) => (
                <div
                  key={res.id}
                  className="bg-surface-container-lowest rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">
                        verified_user
                      </span>
                    </div>
                    <div>
                      <p className="font-title-md text-title-md text-on-surface">
                        {t.app.municipality}
                      </p>
                      <p className="font-label-sm text-label-sm text-on-surface-variant">
                        {formatDateTime(res.created_at, language)}
                      </p>
                    </div>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface leading-relaxed whitespace-pre-line">
                    {res.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Photo Lightbox Modal */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-on-surface/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label={t.common.close}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-surface-container-lowest text-on-surface flex items-center justify-center shadow-md"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
          <img
            src={lightboxUrl}
            alt="Complaint photo full view"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85dvh] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

export default ComplaintDetailsPage;
