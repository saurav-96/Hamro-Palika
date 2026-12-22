import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { getCategoryMeta, type ComplaintCategory } from '../../types/database';

export interface CategoryIconProps {
  category: ComplaintCategory;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export function CategoryIcon({
  category,
  size = 'md',
  showLabel = false,
  className = '',
}: CategoryIconProps): React.ReactElement {
  const { language, t } = useLanguage();
  const meta = getCategoryMeta(category);
  const label = t.categories[category] ?? (language === 'ne' ? meta.labelNe : meta.labelEn);

  const boxSize =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'lg'
        ? 'w-11 h-11 rounded-xl'
        : 'w-9 h-9 rounded-xl';

  const iconSize =
    size === 'sm'
      ? 'text-[16px]'
      : size === 'lg'
        ? 'text-[24px]'
        : 'text-[20px]';

  if (showLabel) {
    return (
      <span className={`inline-flex items-center gap-2 ${className}`}>
        <span
          className={`inline-flex items-center justify-center shrink-0 ${boxSize} ${meta.bgClass} ${meta.colorClass}`}
        >
          <span className={`material-symbols-outlined ${iconSize}`}>
            {meta.icon}
          </span>
        </span>
        <span className="text-sm font-medium text-on-surface">{label}</span>
      </span>
    );
  }

  return (
    <span
      title={label}
      className={`inline-flex items-center justify-center shrink-0 ${boxSize} ${meta.bgClass} ${meta.colorClass} ${className}`}
    >
      <span className={`material-symbols-outlined ${iconSize}`}>
        {meta.icon}
      </span>
    </span>
  );
}

export default CategoryIcon;
