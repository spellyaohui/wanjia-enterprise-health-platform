import React from 'react';
import type { DeltaToward, IndicatorDirection, IndicatorStatus } from '../../types/health';

export const STATUS_CONFIG: Record<
  IndicatorStatus,
  {
    label: string;
    markColor: string;
    inkColor: string;
    bgColor: string;
    shape: 'circle' | 'diamond' | 'triangle' | 'square-bang' | 'triangle-down' | 'question' | 'dash';
  }
> = {
  normal: {
    label: '正常',
    markColor: '#2E9D6F',
    inkColor: '#1E7A54',
    bgColor: '#E8F5EE',
    shape: 'circle',
  },
  attention: {
    label: '关注',
    markColor: '#B87900',
    inkColor: '#8A5A00',
    bgColor: '#FFF4D6',
    shape: 'diamond',
  },
  abnormal: {
    label: '异常',
    markColor: '#D4562B',
    inkColor: '#A93A14',
    bgColor: '#FDE9E1',
    shape: 'triangle',
  },
  critical: {
    label: '危急',
    markColor: '#B3202F',
    inkColor: '#FFFFFF',
    bgColor: '#B3202F',
    shape: 'square-bang',
  },
  low: {
    label: '偏低',
    markColor: '#2B6CB0',
    inkColor: '#1F5A99',
    bgColor: '#E6EFFA',
    shape: 'triangle-down',
  },
  review: {
    label: '待复核',
    markColor: '#5B6A62',
    inkColor: '#4A5850',
    bgColor: '#F6F9F7',
    shape: 'question',
  },
  missing: {
    label: '未检',
    markColor: '#5B6A62',
    inkColor: '#5B6A62',
    bgColor: 'transparent',
    shape: 'dash',
  },
};

export function StatusShapeIcon({
  status,
  size = 10,
}: {
  status: IndicatorStatus;
  size?: number;
}) {
  const cfg = STATUS_CONFIG[status];
  const fill = status === 'critical' ? '#FFFFFF' : cfg.markColor;

  if (cfg.shape === 'circle') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <circle cx="6" cy="6" r="4.5" fill={fill} />
      </svg>
    );
  }
  if (cfg.shape === 'diamond') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <polygon points="6,1 11,6 6,11 1,6" fill={fill} />
      </svg>
    );
  }
  if (cfg.shape === 'triangle') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <polygon points="6,1.5 11,10.5 1,10.5" fill={fill} />
      </svg>
    );
  }
  if (cfg.shape === 'triangle-down') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <polygon points="1,2 11,2 6,10.5" fill={fill} />
      </svg>
    );
  }
  if (cfg.shape === 'square-bang') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <rect x="1" y="1" width="10" height="10" rx="1.5" fill={fill} opacity="0.2" />
        <path d="M6 2.5V7" stroke={fill} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="6" cy="9.4" r="1" fill={fill} />
      </svg>
    );
  }
  if (cfg.shape === 'question') {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <polygon points="6,1 11,6 6,11 1,6" fill="none" stroke={fill} strokeWidth="1.3" strokeDasharray="2 1" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      <line x1="2" y1="6" x2="10" y2="6" stroke={fill} strokeWidth="1.6" />
    </svg>
  );
}

/**
 * Three-Channel Clinical Status Indicator (Color + Shape + Text)
 * Follows Doc 2 §7.8 without pill clutter.
 */
export function ClinicalStatusTag({
  status,
  direction = 'normal',
}: {
  status: IndicatorStatus;
  direction?: IndicatorDirection;
}) {
  const cfg = STATUS_CONFIG[status];
  const dirArrow =
    status === 'normal' || status === 'missing' || status === 'review'
      ? ''
      : direction === 'high'
        ? ' ↑'
        : direction === 'low'
          ? ' ↓'
          : '';

  const isReview = status === 'review';
  const isCritical = status === 'critical';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold tracking-tight whitespace-nowrap shrink-0 rounded ${
        isReview ? 'border border-dashed border-[#5B6A62]' : ''
      }`}
      style={{
        backgroundColor: cfg.bgColor,
        color: isCritical ? '#FFFFFF' : cfg.inkColor,
      }}
    >
      <StatusShapeIcon status={status} size={10} />
      <span>
        {cfg.label}
        {dirArrow}
      </span>
    </span>
  );
}

/**
 * DeltaBadge (Doc 2 §7.7):
 * Arrow = numeric direction (▲ / ▼ / ＝); Color = toward target (green) vs away (orange-red).
 */
export function DeltaBadge({
  abs,
  toward,
  unit = '',
  decimals = 1,
}: {
  abs: number;
  toward: DeltaToward;
  unit?: string;
  decimals?: number;
}) {
  const arrow = abs > 0.001 ? '▲' : abs < -0.001 ? '▼' : '＝';
  const color =
    toward === 'toward_target'
      ? '#1E7A54'
      : toward === 'away_from_target'
        ? '#A93A14'
        : '#5B6A62';

  const formatted = Math.abs(abs) < 0.001 ? '持平' : `${Math.abs(abs).toFixed(decimals)} ${unit}`.trim();

  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-medium num-tabular whitespace-nowrap shrink-0"
      style={{ color }}
      title={
        toward === 'toward_target'
          ? '变化朝向健康目标'
          : toward === 'away_from_target'
            ? '变化偏离健康目标'
            : '与上次基本持平'
      }
    >
      <span aria-hidden="true">{arrow}</span>
      <span>{formatted}</span>
    </span>
  );
}

/**
 * Editorial Section Header with brand-700 2pt accent rule (Doc 2 §2.5).
 */
export function EditorialSectionHeader({
  index,
  title,
  subtitle,
  action,
}: {
  index?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-3 border-b border-[#DDE5E0]">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          {index && (
            <span className="font-editorial text-sm font-semibold text-[#0F6B4B] num-tabular">
              {index}
            </span>
          )}
          <span className="inline-block w-6 h-[2px] bg-[#0F6B4B]" aria-hidden="true" />
        </div>
        <h2 className="font-editorial text-xl font-semibold text-[#14211B] tracking-tight">
          {title}
        </h2>
        {subtitle && <p className="text-sm text-[#4A5850] mt-1">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
