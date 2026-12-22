import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { getStatusMeta, type ComplaintStatus } from '../../types/database';

export interface StatusBadgeProps {
  status: ComplaintStatus;
  size?: 'sm' | 'md';
  showIcon?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  size = 'md',
  showIcon = true,
  className = '',
}: StatusBadgeProps): React.ReactElement {
  const { language, t } = useLanguage();
  const meta = getStatusMeta(status);
  const label = t.statuses[status] ?? (language === 'ne' ? meta.labelNe : meta.labelEn);

  const sizeClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-1 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full whitespace-nowrap ${meta.badgeClass} ${sizeClasses} ${className}`}
    >
      {showIcon ? (
        <span className="material-symbols-outlined icon-filled text-[14px]">
          {meta.icon}
        </span>
      ) : (
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: meta.dotColor }}
        />
      )}
      <span>{label}</span>
    </span>
  );
}

export default StatusBadge;
