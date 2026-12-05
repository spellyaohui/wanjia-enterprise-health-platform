import React, { useMemo } from 'react';
import {
  computeRangeBarGeometry,
  generateCoverPetals,
} from '../../core/healthEngine';
import type {
  DiseaseRisk,
  IndicatorRecord,
  RiskStratum,
} from '../../types/health';
import { STATUS_CONFIG } from '../ui/ClinicalPrimitives';

/**
 * 1. Signature RangeBar (Doc 2 §7.1 & Appendix C)
 * Three-zone continuous strip (low | ref | high), exact ticks, prev hollow dot -> current solid dot.
 */
export function RangeBar({
  indicator,
  compact = false,
  mono = false,
}: {
  indicator: IndicatorRecord;
  compact?: boolean;
  mono?: boolean;
}) {
  const { ref, value, prev, status, decimals, name, unit } = indicator;
  const geom = useMemo(
    () =>
      computeRangeBarGeometry({
        refLow: ref.low,
        refHigh: ref.high,
        value,
        prev: prev?.value ?? null,
        target: ref.target ?? null,
      }),
    [ref.low, ref.high, ref.target, value, prev?.value]
  );

  const width = 340;
  const height = compact ? 34 : 48;
  const padX = 16;
  const trackW = width - padX * 2;
  const stripY = compact ? 13 : 20;
  const stripH = compact ? 8 : 10;

  const xOf = (pct: number) => padX + (pct / 100) * trackW;
  const refStartX = xOf(geom.refStartPct);
  const refEndX = xOf(geom.refEndPct);
  const currX = geom.currentPct !== null ? xOf(geom.currentPct) : null;
  const prevX = geom.prevPct !== null ? xOf(geom.prevPct) : null;
  const targetX = geom.targetPct !== null ? xOf(geom.targetPct) : null;

  const cfg = STATUS_CONFIG[status];
  const clipId = `rb-${indicator.code}-${compact ? 'c' : 'f'}`;
  const lowFill = mono ? 'url(#hatch-low)' : '#E6EFFA';
  const refFill = mono ? '#E5E7EB' : '#DAF2E6';
  const highFill = mono ? 'url(#hatch-high)' : '#FDE9E1';

  const ariaDesc =
    value === null
      ? `${name} 未检`
      : `${name} ${value.toFixed(decimals)} ${unit}，参考范围 ${ref.low ?? '—'}–${ref.high ?? '—'}${prev ? `，上次 ${prev.value}` : ''}`;

  if (value === null) {
    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label={ariaDesc}>
        <line
          x1={padX}
          y1={stripY + stripH / 2}
          x2={padX + trackW}
          y2={stripY + stripH / 2}
          stroke="#C5D0CA"
          strokeWidth="1.2"
          strokeDasharray="4 3"
        />
        <text x={width / 2} y={stripY - 3} textAnchor="middle" fontSize="10" fill="#5B6A62">
          未检 / 缺失
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible" role="img" aria-label={ariaDesc}>
      <defs>
        <clipPath id={clipId}>
          <rect x={padX} y={stripY} width={trackW} height={stripH} rx={stripH / 2} />
        </clipPath>
        {mono && (
          <>
            <pattern id="hatch-low" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="5" stroke="#9CA3AF" strokeWidth="1.2" />
            </pattern>
            <pattern id="hatch-high" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <line x1="0" y1="0" x2="0" y2="5" stroke="#4B5563" strokeWidth="1.2" />
            </pattern>
          </>
        )}
      </defs>

      {/* Three-zone strip */}
      <g clipPath={`url(#${clipId})`}>
        {refStartX > padX && (
          <rect x={padX} y={stripY} width={Math.max(0, refStartX - padX)} height={stripH} fill={lowFill} />
        )}
        <rect
          x={refStartX}
          y={stripY}
          width={Math.max(0, refEndX - refStartX)}
          height={stripH}
          fill={refFill}
        />
        {refEndX < padX + trackW && (
          <rect
            x={refEndX}
            y={stripY}
            width={Math.max(0, padX + trackW - refEndX)}
            height={stripH}
            fill={highFill}
          />
        )}
      </g>

      {/* Reference range boundary ticks */}
      <g stroke="#5B6A62" strokeWidth="0.9">
        {ref.low !== null && <line x1={refStartX} y1={stripY - 2} x2={refStartX} y2={stripY + stripH + 2} />}
        {ref.high !== null && <line x1={refEndX} y1={stripY - 2} x2={refEndX} y2={stripY + stripH + 2} />}
      </g>

      {/* Management target dashed line */}
      {!compact && targetX !== null && (
        <g>
          <line
            x1={targetX}
            y1={stripY - 4}
            x2={targetX}
            y2={stripY + stripH + 4}
            stroke="#14211B"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        </g>
      )}

      {/* Reference tick labels */}
      {!compact && (
        <g fontSize="9.5" fill="#5B6A62" textAnchor="middle" className="num-tabular">
          {ref.low !== null && (
            <text x={refStartX} y={stripY + stripH + 13}>
              {ref.low}
            </text>
          )}
          {ref.high !== null && (
            <text x={refEndX} y={stripY + stripH + 13}>
              {ref.high}
            </text>
          )}
        </g>
      )}

      {/* Connector dotted line from prev -> current */}
      {prevX !== null && currX !== null && (
        <line
          x1={prevX}
          y1={stripY + stripH / 2}
          x2={currX}
          y2={stripY + stripH / 2}
          stroke="#5B6A62"
          strokeWidth="1.2"
          strokeDasharray="2 2"
        />
      )}

      {/* Previous marker (hollow circle) */}
      {prevX !== null && (
        <>
          <circle
            cx={prevX}
            cy={stripY + stripH / 2}
            r={compact ? 3.5 : 4.5}
            fill="#FFFFFF"
            stroke="#5B6A62"
            strokeWidth="1.5"
          />
          {!compact && prev && Math.abs((currX ?? 0) - prevX) > 36 && (
            <text x={prevX} y={stripY - 6} fontSize="9" fill="#5B6A62" textAnchor="middle" className="num-tabular">
              {prev.value.toFixed(decimals)}
            </text>
          )}
        </>
      )}

      {/* Current value marker */}
      {currX !== null && (
        <>
          <circle
            cx={currX}
            cy={stripY + stripH / 2}
            r={compact ? 4.8 : 6}
            fill={status === 'review' ? '#5B6A62' : cfg.markColor}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          {!compact && (
            <text
              x={currX}
              y={stripY - 7}
              fontSize="11"
              fontWeight="600"
              fill={status === 'critical' ? '#A11D2B' : cfg.inkColor}
              textAnchor="middle"
              className="num-tabular"
            >
              {value.toFixed(decimals)}
              {geom.clippedHigh ? ' »' : geom.clippedLow ? ' «' : ''}
            </text>
          )}
        </>
      )}
    </svg>
  );
}

/**
 * 2. StatusRing (Doc 2 §7.5)
 * Segmented ring by critical -> abnormal -> attention -> low -> normal counts.
 * Center displays items needing attention (or "全部正常"), avoiding arbitrary unvalidated health scores.
 */
export function StatusRing({
  counts,
  size = 148,
}: {
  counts: {
    normal: number;
    attention: number;
    abnormal: number;
    critical: number;
    low: number;
    review: number;
    total: number;
  };
  size?: number;
}) {
  const needAttention = counts.critical + counts.abnormal + counts.attention + counts.low;
  const segments = [
    { key: 'critical', count: counts.critical, color: '#B3202F' },
    { key: 'abnormal', count: counts.abnormal, color: '#D4562B' },
    { key: 'attention', count: counts.attention, color: '#B87900' },
    { key: 'low', count: counts.low, color: '#2B6CB0' },
    { key: 'review', count: counts.review, color: '#5B6A62' },
    { key: 'normal', count: counts.normal, color: '#2E9D6F' },
  ].filter((s) => s.count > 0);

  const cx = 60;
  const cy = 60;
  const r = 48;
  const strokeWidth = 9;
  const circumference = 2 * Math.PI * r;
  const total = Math.max(1, segments.reduce((sum, s) => sum + s.count, 0));

  let accPct = 0;
  const gap = segments.length > 1 ? 0.012 : 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={needAttention === 0 ? '全部指标正常' : `共 ${needAttention} 项指标需要关注`}
      className="shrink-0"
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#E4EAE7" strokeWidth={strokeWidth} />
      {segments.map((seg) => {
        const rawShare = seg.count / total;
        const share = Math.max(rawShare - gap, 0.02);
        const dashArray = `${share * circumference} ${circumference}`;
        const dashOffset = -accPct * circumference;
        accPct += rawShare;

        return (
          <circle
            key={seg.key}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeDasharray={dashArray}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        );
      })}
      {needAttention === 0 ? (
        <>
          <text x={cx} y={cy - 2} textAnchor="middle" fontSize="14" fontWeight="600" fill="#1E7A54">
            全部正常
          </text>
          <text x={cx} y={cy + 16} textAnchor="middle" fontSize="10" fill="#5B6A62" className="num-tabular">
            共 {counts.total} 项监测
          </text>
        </>
      ) : (
        <>
          <text
            x={cx}
            y={cy + 2}
            textAnchor="middle"
            fontSize="28"
            fontWeight="600"
            fill={counts.critical > 0 ? '#A11D2B' : '#14211B'}
            className="num-tabular"
          >
            {needAttention}
          </text>
          <text x={cx} y={cy + 19} textAnchor="middle" fontSize="10" fill="#5B6A62">
            项需关注
          </text>
        </>
      )}
    </svg>
  );
}

/**
 * 3. RiskMeter (Doc 2 §7.3)
 * Monochrome Slate-Blue 5-segment ordinal bar (intentionally NOT red-yellow-green).
 */
const RISK_COLORS = ['#DCE6EE', '#B7CBDD', '#8DAAC6', '#5C82A8', '#2F5A85'];
const STRATUM_LABEL: Record<RiskStratum, string> = {
  low: '低风险',
  low_moderate: '较低',
  moderate: '中等',
  moderate_high: '较高',
  high: '高风险',
};
const STRATUM_POS: Record<RiskStratum, number> = {
  low: 10,
  low_moderate: 30,
  moderate: 50,
  moderate_high: 72,
  high: 90,
};

export function RiskStratumBar({
  stratum,
}: {
  stratum: RiskStratum;
}) {
  const width = 220;
  const height = 22;
  const barY = 10;
  const barH = 8;
  const segW = (width - 8) / 5;
  const currX = (STRATUM_POS[stratum] / 100) * width;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[220px] h-auto"
      role="img"
      aria-label={`风险分层：${STRATUM_LABEL[stratum]}`}
    >
      {RISK_COLORS.map((c, idx) => (
        <rect
          key={c}
          x={idx * (segW + 2)}
          y={barY}
          width={segW}
          height={barH}
          rx={1.5}
          fill={c}
        />
      ))}
      <polygon
        points={`${currX},${barY - 1} ${currX - 4.5},${barY - 8} ${currX + 4.5},${barY - 8}`}
        fill="#14211B"
      />
    </svg>
  );
}

export function RiskMeter({
  risk,
  compact = false,
}: {
  risk: DiseaseRisk;
  compact?: boolean;
}) {
  if (!risk.applicable) {
    return (
      <div className="py-2 px-3 bg-[#FFF4D6]/60 border border-[#E6D5A7] rounded text-xs text-[#8A5A00]">
        <span className="font-semibold">{risk.diseaseName}</span>：{risk.inapplicableReason}
      </div>
    );
  }

  const width = 260;
  const height = compact ? 22 : 38;
  const barY = compact ? 10 : 14;
  const barH = 8;
  const segW = (width - 8) / 5;
  const currX = (STRATUM_POS[risk.stratum] / 100) * width;
  const peerRatio = risk.absolute > 0 ? Math.min(0.95, Math.max(0.08, (risk.peerAvg / risk.absolute) * (STRATUM_POS[risk.stratum] / 100))) : 0.25;
  const peerX = peerRatio * width;
  const idealRatio = risk.absolute > 0 ? Math.min(peerRatio * 0.8, Math.max(0.05, (risk.ideal / risk.absolute) * (STRATUM_POS[risk.stratum] / 100))) : 0.1;
  const idealX = idealRatio * width;

  const absLabel =
    risk.absolute < 0.01
      ? `${(risk.absolute * 1000).toFixed(1)}‰`
      : `${(risk.absolute * 100).toFixed(1)}%`;

  return (
    <div className="grid grid-cols-[120px_1fr_84px] items-center gap-3">
      <div className="min-w-0">
        <div className="text-sm font-medium text-[#14211B] truncate">{risk.diseaseName}</div>
        {!compact && <div className="text-[11px] text-[#5B6A62]">未来 {risk.windowYears} 年</div>}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`${risk.diseaseName} 未来 ${risk.windowYears} 年风险 ${absLabel}，分层：${STRATUM_LABEL[risk.stratum]}`}
      >
        <rect x="0" y={barY} width={width} height={barH} rx="2" fill="none" stroke="#C5D0CA" strokeWidth="0.7" />
        {RISK_COLORS.map((color, idx) => (
          <rect
            key={color}
            x={idx * (segW + 2)}
            y={barY}
            width={segW}
            height={barH}
            fill={color}
          />
        ))}
        {/* Current inverted triangle & vertical bar */}
        <polygon points={`${currX - 4},${barY - 5} ${currX + 4},${barY - 5} ${currX},${barY}`} fill="#14211B" />
        <line x1={currX} y1={barY} x2={currX} y2={barY + barH + 2} stroke="#14211B" strokeWidth="1.6" />

        {!compact && (
          <>
            {/* Peer average tick */}
            <line x1={peerX} y1={barY + barH} x2={peerX} y2={barY + barH + 5} stroke="#5B6A62" strokeWidth="1" />
            <text x={peerX} y={barY + barH + 14} fontSize="8.5" fill="#5B6A62" textAnchor="middle">
              同龄均值
            </text>
            {/* Ideal diamond */}
            <polygon
              points={`${idealX},${barY + 1} ${idealX + 3},${barY + 4} ${idealX},${barY + 7} ${idealX - 3},${barY + 4}`}
              fill="#FFFFFF"
              stroke="#0F6B4B"
              strokeWidth="1.2"
            />
          </>
        )}
      </svg>

      <div className="text-right">
        <div className="text-sm font-semibold text-[#14211B] num-tabular">{absLabel}</div>
        <div className="text-[11px] font-medium text-[#2F5A85]">{STRATUM_LABEL[risk.stratum]}</div>
      </div>
    </div>
  );
}

/**
 * 4. IconArray100 (Doc 2 §7.4)
 * 10x10 dot matrix, fixed #2F5A85 filled dots (5.89:1 contrast vs #E4EAE7 empty dots).
 * If risk < 1%, renders per-1000 text statement instead of misleading grid.
 */
export function IconArray100({ risk }: { risk: DiseaseRisk }) {
  if (!risk.applicable) return null;

  if (risk.absolute < 0.01) {
    const per1000 = (risk.absolute * 1000).toFixed(1);
    return (
      <div className="p-3 bg-[#F6F9F7] border border-[#DDE5E0] rounded text-xs text-[#33433A]">
        <div className="font-semibold text-[#14211B] mb-1">
          每 1,000 人中约 <span className="text-base text-[#2F5A85] num-tabular">{per1000}</span> 人
        </div>
        <p className="text-[#5B6A62]">绝对风险低于 1%，按风险沟通规范采用千人表述而非百人点阵。</p>
      </div>
    );
  }

  const filledCount = Math.max(1, Math.min(100, Math.round(risk.absolute * 100)));
  const cols = 10;
  const r = 4.5;
  const gap = 13;
  const pad = 7;
  const size = pad * 2 + (cols - 1) * gap;

  return (
    <div className="flex flex-col items-start gap-2">
      <svg
        width={134}
        height={134}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`百人图：每 100 个相似人群中，未来 ${risk.windowYears} 年约有 ${filledCount} 人可能发生${risk.diseaseName}`}
      >
        {Array.from({ length: 100 }).map((_, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const isFilled = idx < filledCount;
          return (
            <circle
              key={idx}
              cx={pad + col * gap}
              cy={pad + row * gap}
              r={r}
              fill={isFilled ? '#2F5A85' : '#E4EAE7'}
              stroke={isFilled ? 'none' : '#B8C4BD'}
              strokeWidth={isFilled ? 0 : 0.7}
            />
          );
        })}
      </svg>
      <p className="text-xs text-[#33433A] leading-relaxed">
        未来 {risk.windowYears} 年，每 100 位与您相似的人群中约{' '}
        <span className="font-semibold text-[#2F5A85] num-tabular">{filledCount}</span> 人（估算值）
      </p>
    </div>
  );
}

/**
 * 5. Real Date-Proportional TrendChart (Doc 2 §7.2)
 * Strictly proportional to actual sample dates; breaks line if test methodology changed.
 */
export function TrendChart({ indicator }: { indicator: IndicatorRecord }) {
  const pts = indicator.history;
  const width = 320;
  const height = 136;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  if (pts.length < 2) {
    return (
      <div className="py-5 px-3 bg-[#F6F9F7] rounded border border-[#DDE5E0]">
        <RangeBar indicator={indicator} compact />
        <p className="text-xs text-[#5B6A62] mt-2">当前仅 1 次检测记录，累积 ≥2 次后自动绘制时间比例趋势曲线。</p>
      </div>
    );
  }

  const timestamps = pts.map((p) => new Date(p.date).getTime());
  const minT = Math.min(...timestamps);
  const maxT = Math.max(...timestamps);
  const spanT = Math.max(maxT - minT, 1000 * 60 * 60 * 24);

  const values = pts.map((p) => p.value);
  if (indicator.ref.low !== null) values.push(indicator.ref.low);
  if (indicator.ref.high !== null) values.push(indicator.ref.high);
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const padV = Math.max((maxV - minV) * 0.2, 0.3);
  const yMin = indicator.ref.low !== null && indicator.ref.low < 0 ? minV - padV : Math.max(0, minV - padV);
  const yMax = maxV + padV;
  const spanV = Math.max(yMax - yMin, 0.5);

  const xOf = (t: number) => padL + ((t - minT) / spanT) * plotW;
  const yOf = (v: number) => padT + plotH - ((v - yMin) / spanV) * plotH;

  // Build segments broken whenever methodology changes
  const segments: { points: { x: number; y: number; value: number; date: string; method?: string }[] }[] = [];
  const methodBreakXs: number[] = [];

  pts.forEach((p, idx) => {
    const mapped = {
      x: xOf(timestamps[idx]),
      y: yOf(p.value),
      value: p.value,
      date: p.date,
      method: p.method,
    };
    if (idx === 0) {
      segments.push({ points: [mapped] });
    } else {
      const prevMethod = pts[idx - 1].method;
      if (prevMethod && p.method && prevMethod !== p.method) {
        methodBreakXs.push((xOf(timestamps[idx - 1]) + mapped.x) / 2);
        segments.push({ points: [mapped] });
      } else {
        segments[segments.length - 1].points.push(mapped);
      }
    }
  });

  const refLowY = indicator.ref.low !== null ? yOf(indicator.ref.low) : padT + plotH;
  const refHighY = indicator.ref.high !== null ? yOf(indicator.ref.high) : padT;
  const isTruncatedY = yMin > 0.01;
  const cfg = STATUS_CONFIG[indicator.status];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      role="img"
      aria-label={`${indicator.name} 历史趋势图，共 ${pts.length} 次记录`}
    >
      {/* Green reference band */}
      <rect
        x={padL}
        y={Math.min(refLowY, refHighY)}
        width={plotW}
        height={Math.max(2, Math.abs(refLowY - refHighY))}
        fill="#DAF2E6"
        opacity="0.7"
      />

      {/* Horizontal subtle guide lines */}
      <line x1={padL} y1={padT} x2={padL + plotW} y2={padT} stroke="#DDE5E0" strokeWidth="0.6" />
      <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="#C5D0CA" strokeWidth="0.8" />

      {/* Reference Y labels */}
      {indicator.ref.high !== null && (
        <text x={padL - 5} y={refHighY + 3} fontSize="8.5" fill="#5B6A62" textAnchor="end" className="num-tabular">
          {indicator.ref.high}
        </text>
      )}
      {indicator.ref.low !== null && (
        <text x={padL - 5} y={refLowY + 3} fontSize="8.5" fill="#5B6A62" textAnchor="end" className="num-tabular">
          {indicator.ref.low}
        </text>
      )}

      {/* Methodology change vertical dashed break */}
      {methodBreakXs.map((bx, i) => (
        <g key={i}>
          <line x1={bx} y1={padT} x2={bx} y2={padT + plotH} stroke="#8A5A00" strokeWidth="1" strokeDasharray="3 2" />
          <text x={bx} y={padT + 9} fontSize="8" fill="#8A5A00" textAnchor="middle">
            方法变更
          </text>
        </g>
      ))}

      {/* Polyline segments */}
      {segments.map((seg, sIdx) =>
        seg.points.length >= 2 ? (
          <polyline
            key={sIdx}
            fill="none"
            stroke="#0F6B4B"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={seg.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
          />
        ) : null
      )}

      {/* Data points */}
      {pts.map((p, idx) => {
        const cx = xOf(timestamps[idx]);
        const cy = yOf(p.value);
        const isLatest = idx === pts.length - 1;
        const isOut =
          (indicator.ref.high !== null && p.value > indicator.ref.high) ||
          (indicator.ref.low !== null && p.value < indicator.ref.low);

        return (
          <g key={`${p.date}-${idx}`}>
            <circle
              cx={cx}
              cy={cy}
              r={isLatest ? 4.8 : isOut ? 3.4 : 2.8}
              fill={isLatest ? cfg.markColor : isOut ? '#D4562B' : '#FFFFFF'}
              stroke={isLatest ? '#FFFFFF' : isOut ? '#D4562B' : '#0F6B4B'}
              strokeWidth={isLatest ? 1.8 : 1.3}
            />
            {(isLatest || idx === 0) && (
              <text
                x={cx}
                y={cy - 8}
                fontSize="9"
                fontWeight={isLatest ? '600' : '400'}
                fill={isLatest ? '#14211B' : '#5B6A62'}
                textAnchor={isLatest ? 'end' : 'start'}
                className="num-tabular"
              >
                {p.value.toFixed(indicator.decimals)}
              </text>
            )}
          </g>
        );
      })}

      {/* X axis dates (first & last) */}
      <text x={padL} y={height - 7} fontSize="8.5" fill="#5B6A62" className="num-tabular">
        {pts[0].date.slice(2, 7).replace('-', '.')}
      </text>
      <text x={padL + plotW} y={height - 7} fontSize="8.5" fill="#5B6A62" textAnchor="end" className="num-tabular">
        {pts[pts.length - 1].date.slice(2, 7).replace('-', '.')}
      </text>
      {isTruncatedY && (
        <text x={padL + plotW / 2} y={height - 7} fontSize="8" fill="#5B6A62" textAnchor="middle">
          ≈ 纵轴未从 0 起 · 按真实日期比例
        </text>
      )}
    </svg>
  );
}

/**
 * 6. DietPlateSvg (Doc 2 §3.5 & §9 P14)
 */
export function DietPlateSvg({
  ratios,
}: {
  ratios: { label: string; pct: number; color: string }[];
}) {
  const cx = 80;
  const cy = 80;
  const r = 64;
  let startAngle = -Math.PI / 2;

  return (
    <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0" role="img" aria-label="平衡膳食餐盘比例示意">
      <circle cx={cx} cy={cy} r={r + 8} fill="#F6F9F7" stroke="#DDE5E0" strokeWidth="1" />
      {ratios.map((slice) => {
        const angle = (slice.pct / 100) * Math.PI * 2;
        const endAngle = startAngle + angle;
        const x1 = cx + r * Math.cos(startAngle);
        const y1 = cy + r * Math.sin(startAngle);
        const x2 = cx + r * Math.cos(endAngle);
        const y2 = cy + r * Math.sin(endAngle);
        const largeArc = angle > Math.PI ? 1 : 0;
        const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
        startAngle = endAngle;

        return <path key={slice.label} d={d} fill={slice.color} stroke="#FFFFFF" strokeWidth="2" />;
      })}
      <circle cx={cx} cy={cy} r={20} fill="#FFFFFF" stroke="#DDE5E0" strokeWidth="1" />
      <text x={cx} y={cy + 3} textAnchor="middle" fontSize="9" fontWeight="600" fill="#14211B">
        膳食餐盘
      </text>
    </svg>
  );
}

/**
 * 7. Deterministic Generative Cover Petals (Doc 2 §10)
 * Purely decorative, byte-deterministic per archiveNo, strictly brand monochrome.
 */
export function CoverPetalsSvg({
  archiveNo,
  mono = false,
  className = 'w-64 h-64',
}: {
  archiveNo: string;
  mono?: boolean;
  className?: string;
}) {
  const art = useMemo(() => generateCoverPetals(archiveNo), [archiveNo]);

  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      aria-hidden="true"
    >
      {/* Outer subtle radial rays */}
      <g stroke={mono ? '#9CA3AF' : '#85D3B2'} strokeWidth="0.45">
        {art.rays.map((ray, idx) => (
          <line key={idx} x1={ray.x1} y1={ray.y1} x2={ray.x2} y2={ray.y2} />
        ))}
      </g>
      {/* Concentric petal layers */}
      {art.layers.map((layer, lIdx) => (
        <g
          key={lIdx}
          stroke={mono ? '#374151' : '#0F6B4B'}
          strokeWidth={layer.strokeWidth}
          fill={mono ? 'none' : '#85D3B2'}
          fillOpacity={mono ? 0 : layer.fillOpacity}
        >
          {layer.paths.map((d, pIdx) => (
            <path key={pIdx} d={d} />
          ))}
        </g>
      ))}
      {/* Center emblem */}
      <circle cx="100" cy="100" r="10" fill="none" stroke={mono ? '#374151' : '#0F6B4B'} strokeWidth="0.6" />
      <circle cx="100" cy="100" r="4.5" fill={mono ? '#374151' : '#0F6B4B'} />
    </svg>
  );
}
