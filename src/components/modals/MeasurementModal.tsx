import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import type { HealthMember } from '../../types/health';

interface MeasurementModalProps {
  member: HealthMember;
  onClose: () => void;
  onSubmit: (payload: {
    code: string;
    value: number;
    date: string;
    source: string;
    method: string;
    pairedDbp?: number | '';
  }) => Promise<{ qualityFlag: { code: string; note: string } | null; alertCount: number }>;
}

const INDICATOR_OPTIONS = [
  { code: 'SBP', label: '收缩压 (SBP)', unit: 'mmHg', hint: '正常 90–139，≥180 触发危急预警' },
  { code: 'DBP', label: '舒张压 (DBP)', unit: 'mmHg', hint: '正常 60–89' },
  { code: 'FPG', label: '空腹血糖 (FPG)', unit: 'mmol/L', hint: '正常 3.9–6.1，≥15.0 触发危急预警' },
  { code: 'TG', label: '甘油三酯 (TG)', unit: 'mmol/L', hint: '正常 0.40–1.70，<0.20 触发质控软限“待复核”' },
  { code: 'BMI', label: '体重指数 (BMI)', unit: 'kg/m²', hint: '正常 18.5–23.9' },
  { code: 'UA', label: '血尿酸 (UA)', unit: 'μmol/L', hint: '正常 208–428' },
];

export function MeasurementModal({ member, onClose, onSubmit }: MeasurementModalProps) {
  const [code, setCode] = useState('SBP');
  const [value, setValue] = useState('');
  const [pairedDbp, setPairedDbp] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [source, setSource] = useState('家用蓝牙血压计');
  const [method, setMethod] = useState('上臂电子示波法');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedOpt = INDICATOR_OPTIONS.find((o) => o.code === code) ?? INDICATOR_OPTIONS[0];

  function applyQuickScenario(preset: 'normal_bp' | 'soft_tg' | 'critical_bp') {
    setError('');
    if (preset === 'normal_bp') {
      setCode('SBP');
      setValue('126');
      setPairedDbp('78');
      setSource('家用蓝牙血压计');
      setMethod('上臂电子示波法');
    } else if (preset === 'soft_tg') {
      setCode('TG');
      setValue('0.17');
      setPairedDbp('');
      setSource('外部体检单导入');
      setMethod('GPO-PAP 酶法');
    } else {
      setCode('SBP');
      setValue('186');
      setPairedDbp('112');
      setSource('家用蓝牙血压计');
      setMethod('上臂电子示波法');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const num = Number(value);
    if (!value.trim() || !Number.isFinite(num)) {
      setError('请输入有效的检测数值。');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        code,
        value: num,
        date,
        source,
        method,
        pairedDbp: code === 'SBP' && pairedDbp.trim() ? Number(pairedDbp) : '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '录入失败，请检查数值合理性。');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14211B]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="measure-modal-title"
    >
      <div className="bg-white border border-[#C5D0CA] rounded-lg max-w-lg w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE5E0] flex items-center justify-between">
          <div>
            <h2 id="measure-modal-title" className="font-editorial text-lg font-semibold text-[#14211B]">
              录入健康监测数据 · {member.name}
            </h2>
            <p className="text-xs text-[#5B6A62]">
              自动执行五层数据质控（硬限拦截 / 软限复核 / 一致性校验）并实时匹配预警规则
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭录入弹窗"
            className="p-1.5 text-[#5B6A62] hover:text-[#14211B] rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Quick scenario helpers */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[#5B6A62]">快捷验证场景：</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyQuickScenario('normal_bp')}
                className="px-2.5 py-1 text-xs border border-[#C5D0CA] rounded bg-[#F6F9F7] hover:bg-[#EAF6F0] text-[#14211B] cursor-pointer"
              >
                平稳血压 (126/78)
              </button>
              <button
                type="button"
                onClick={() => applyQuickScenario('soft_tg')}
                className="px-2.5 py-1 text-xs border border-[#C5D0CA] rounded bg-[#F6F9F7] hover:bg-[#FFF4D6] text-[#8A5A00] cursor-pointer"
              >
                质控软限测试 (TG 0.17)
              </button>
              <button
                type="button"
                onClick={() => applyQuickScenario('critical_bp')}
                className="px-2.5 py-1 text-xs border border-[#B3202F]/40 rounded bg-[#FBE3E6]/60 hover:bg-[#FBE3E6] text-[#A11D2B] cursor-pointer"
              >
                危急预警测试 (SBP 186)
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="p-3 bg-[#FBE3E6] border border-[#B3202F]/30 rounded flex items-start gap-2 text-xs text-[#A11D2B]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ms-code" className="block text-xs font-semibold text-[#33433A] mb-1">
                检测指标 *
              </label>
              <select
                id="ms-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white focus:outline-none focus:border-[#0F6B4B]"
              >
                {INDICATOR_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ms-val" className="block text-xs font-semibold text-[#33433A] mb-1">
                本次数值（{selectedOpt.unit}）*
              </label>
              <input
                id="ms-val"
                type="number"
                step="0.01"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={`输入 ${selectedOpt.unit} 数值`}
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white num-tabular focus:outline-none focus:border-[#0F6B4B]"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#5B6A62]">{selectedOpt.hint}</p>

          {code === 'SBP' && (
            <div>
              <label htmlFor="ms-dbp" className="block text-xs font-semibold text-[#33433A] mb-1">
                同步舒张压（用于收缩压 &gt; 舒张压一致性校验，可选）
              </label>
              <input
                id="ms-dbp"
                type="number"
                value={pairedDbp}
                onChange={(e) => setPairedDbp(e.target.value)}
                placeholder="例如：82"
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white num-tabular focus:outline-none focus:border-[#0F6B4B]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ms-date" className="block text-xs font-semibold text-[#33433A] mb-1">
                采样日期
              </label>
              <input
                id="ms-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-[#C5D0CA] rounded-md bg-white num-tabular"
              />
            </div>
            <div>
              <label htmlFor="ms-source" className="block text-xs font-semibold text-[#33433A] mb-1">
                数据来源
              </label>
              <input
                id="ms-source"
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-[#C5D0CA] rounded-md bg-white"
              />
            </div>
            <div>
              <label htmlFor="ms-method" className="block text-xs font-semibold text-[#33433A] mb-1">
                检测方法
              </label>
              <input
                id="ms-method"
                type="text"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-[#C5D0CA] rounded-md bg-white"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#DDE5E0] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[#4A5850] border border-[#C5D0CA] rounded-md hover:bg-[#F6F9F7] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? '校验与入库中...' : '确认录入并评估'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
