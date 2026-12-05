import React, { useMemo } from 'react';
import { AlertTriangle, Check, Scissors, ShieldAlert } from 'lucide-react';
import { evaluateExerciseSafety } from '../core/healthEngine';
import type { HealthMember } from '../types/health';
import { DietPlateSvg } from '../components/charts/ClinicalCharts';
import { EditorialSectionHeader } from '../components/ui/ClinicalPrimitives';

interface PrescriptionsViewProps {
  member: HealthMember;
  onToggleWeeklyDay: (memberId: string, taskId: string, dayIndex: number) => Promise<void>;
}

const WEEK_DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const LIFESTYLE_COLORS = ['#B8E5D0', '#85D3B2', '#1FA971', '#0F6B4B'];

export function PrescriptionsView({ member, onToggleWeeklyDay }: PrescriptionsViewProps) {
  const exercise = useMemo(
    () => evaluateExerciseSafety(member.indicators, member.exercisePrescription),
    [member.indicators, member.exercisePrescription]
  );

  return (
    <div className="space-y-8">
      <EditorialSectionHeader
        index="05"
        title="干预处方、生活方式与一周行动打卡"
        subtitle="以“≤3 个 SMART 目标”为核心，涵盖平衡膳食交换份、12 周进阶运动（含心血管安全筛查闸）、中医体质调养及可撕式一周行动卡。"
      />

      {/* Section A: Interactive Weekly Action Card (Doc 2 §8.4) */}
      <section className="bg-white border border-dashed border-[#5B6A62] rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#0F6B4B]" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
              一周行动卡（点击方格即时打卡并同步至档案）
            </h3>
          </div>
          <span className="text-xs text-[#5B6A62]">建议每次先聚焦第 1 个核心目标，循序渐进养成习惯</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#14211B] text-xs font-semibold text-[#4A5850]">
                <th className="py-2.5 pr-4 min-w-[240px]">本周起步动作（与优先事项对齐）</th>
                {WEEK_DAYS.map((day) => (
                  <th key={day} className="py-2.5 px-2 text-center w-14">
                    {day}
                  </th>
                ))}
                <th className="py-2.5 pl-3 text-right w-20">完成率</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE5E0]">
              {member.weeklyTasks.map((task) => {
                const doneCount = task.days.filter(Boolean).length;
                return (
                  <tr key={task.id}>
                    <td className="py-3.5 pr-4">
                      <div className="text-xs font-semibold text-[#0F6B4B]">{task.goalTitle}</div>
                      <div className="text-sm text-[#14211B] mt-0.5">{task.actionText}</div>
                    </td>
                    {task.days.map((checked, idx) => (
                      <td key={idx} className="py-3.5 px-2 text-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={`${task.goalTitle} ${WEEK_DAYS[idx]}打卡`}
                          onClick={() => onToggleWeeklyDay(member.id, task.id, idx)}
                          className={`w-7 h-7 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#0F6B4B] border-[#0F6B4B] text-white'
                              : 'bg-white border-[#C5D0CA] text-transparent hover:border-[#0F6B4B]'
                          }`}
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    ))}
                    <td className="py-3.5 pl-3 text-right text-sm font-semibold text-[#14211B] num-tabular">
                      {doneCount}/7
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section B: Diet Prescription + 12-Week Exercise Prescription (with Safety Gate) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {/* Diet Prescription */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#DDE5E0]">
              <div>
                <h3 className="font-editorial text-lg font-semibold text-[#14211B]">个性化膳食处方</h3>
                <p className="text-xs text-[#5B6A62] mt-0.5">{member.dietPrescription.variant}</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-[#5B6A62]">推荐每日摄入范围 </span>
                <span className="text-base font-semibold text-[#0F6B4B] num-tabular">
                  {member.dietPrescription.kcalBand[0]}–{member.dietPrescription.kcalBand[1]} kcal
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6">
              <DietPlateSvg ratios={member.dietPrescription.plateRatios} />
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 flex-1 w-full text-xs">
                {member.dietPrescription.plateRatios.map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-2 py-1 border-b border-[#DDE5E0]/70">
                    <span className="inline-flex items-center gap-1.5 text-[#14211B]">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: r.color }} />
                      {r.label}
                    </span>
                    <span className="font-semibold text-[#33433A] num-tabular">{r.pct}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Food Exchange Portions Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#14211B] text-[#4A5850]">
                    <th className="py-2 text-left w-14">餐次</th>
                    <th className="py-2 text-left">食物交换份示例</th>
                    <th className="py-2 text-right w-14">份数</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE5E0]">
                  {member.dietPrescription.exchanges.map((ex) => (
                    <tr key={ex.meal}>
                      <td className="py-2.5 font-semibold text-[#0F6B4B]">{ex.meal}</td>
                      <td className="py-2.5 text-[#14211B]">
                        <div className="font-medium">{ex.category}</div>
                        <div className="text-[#5B6A62] mt-0.5">{ex.examples}</div>
                      </td>
                      <td className="py-2.5 text-right font-semibold num-tabular">{ex.portions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs pt-1">
              <div className="p-3 bg-[#EAF6F0]/70 rounded">
                <div className="font-semibold text-[#1E7A54] mb-1">建议多吃</div>
                <ul className="space-y-1 text-[#33433A]">
                  {member.dietPrescription.eatMore.map((t, i) => <li key={i}>· {t}</li>)}
                </ul>
              </div>
              <div className="p-3 bg-[#FFF4D6]/60 rounded">
                <div className="font-semibold text-[#8A5A00] mb-1">控制少吃</div>
                <ul className="space-y-1 text-[#33433A]">
                  {member.dietPrescription.eatLess.map((t, i) => <li key={i}>· {t}</li>)}
                </ul>
              </div>
              <div className="p-3 bg-[#FDE9E1]/60 rounded">
                <div className="font-semibold text-[#A93A14] mb-1">尽量避免</div>
                <ul className="space-y-1 text-[#33433A]">
                  {member.dietPrescription.avoid.map((t, i) => <li key={i}>· {t}</li>)}
                </ul>
              </div>
            </div>
          </div>

          {member.dietPrescription.specialNote && (
            <div className="p-3 bg-[#F6F9F7] border border-[#DDE5E0] rounded text-xs text-[#4A5850]">
              <span className="font-semibold text-[#14211B]">临床营养安全提示：</span>
              {member.dietPrescription.specialNote}
            </div>
          )}
        </section>

        {/* 12-Week Exercise Prescription with Safety Gate (Doc 1 §4.P15 & §6.5) */}
        <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#DDE5E0]">
              <div>
                <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
                  12 周进阶运动处方（含安全筛查闸）
                </h3>
                <p className="text-xs text-[#5B6A62] mt-0.5">
                  强度优先采用主观疲劳感（RPE）与“能说话不能唱歌”法，避免药物影响心率误判
                </p>
              </div>
              {exercise.eligible && (
                <span className="text-xs font-semibold text-[#0F6B4B] num-tabular">
                  当前第 {exercise.currentWeek} 周 · 目标 {exercise.weeklyMinutesTarget} 分钟/周
                </span>
              )}
            </div>

            {!exercise.eligible ? (
              /* Clinical Safety Gate Triggered */
              <div role="alert" className="p-5 bg-[#FFF4D6] border border-[#B87900] rounded-lg space-y-3">
                <div className="flex items-center gap-2 text-[#8A5A00] font-semibold text-sm">
                  <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>运动前安全筛查未通过 · 已自动拦截运动处方输出</span>
                </div>
                <p className="text-sm text-[#14211B] leading-relaxed">{exercise.blockReason}</p>
                <p className="text-sm text-[#33433A] leading-relaxed font-medium">
                  替代建议：{exercise.alternativeAdvice}
                </p>
              </div>
            ) : (
              <>
                {/* 12-Week Progression Bar Timeline (0-baseline!) */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#4A5850]">三阶段周运动时长进阶（分钟/周）</div>
                  <div className="grid grid-cols-12 gap-1.5 items-end h-28 pt-4 px-2 bg-[#F6F9F7] rounded border border-[#DDE5E0]">
                    {exercise.phases.flatMap((ph, pIdx) =>
                      ph.targetMinutes.map((mins, wIdx) => {
                        const weekNo = pIdx * 4 + wIdx + 1;
                        const isCurr = weekNo === exercise.currentWeek;
                        const hPct = Math.round((mins / 220) * 100);
                        return (
                          <div key={weekNo} className="flex flex-col items-center justify-end h-full gap-1">
                            <span className="text-[9px] text-[#5B6A62] num-tabular">{mins}</span>
                            <div
                              className="w-full rounded-t-sm"
                              style={{
                                height: `${hPct}%`,
                                backgroundColor: isCurr
                                  ? '#0F6B4B'
                                  : pIdx === 0
                                    ? '#B8E5D0'
                                    : pIdx === 1
                                      ? '#85D3B2'
                                      : '#4DBE8F',
                              }}
                              title={`第 ${weekNo} 周：${mins} 分钟`}
                            />
                            <span
                              className={`text-[9px] num-tabular ${
                                isCurr ? 'font-bold text-[#0F6B4B]' : 'text-[#5B6A62]'
                              }`}
                            >
                              W{weekNo}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Exercise Modality Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#14211B] text-[#4A5850]">
                        <th className="py-2 text-left">运动类型</th>
                        <th className="py-2 text-left">频率 / 时长</th>
                        <th className="py-2 text-left">强度建议</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDE5E0]">
                      {exercise.details.map((d) => (
                        <tr key={d.type}>
                          <td className="py-2.5 font-semibold text-[#14211B] whitespace-nowrap">{d.type}</td>
                          <td className="py-2.5 text-[#33433A] whitespace-nowrap">
                            {d.frequency} · {d.duration}
                          </td>
                          <td className="py-2.5 text-[#4A5850]">{d.intensity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Mandatory Stop Signals */}
          <div className="p-4 bg-[#FFF4D6]/60 border border-[#E6D5A7] rounded space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#8A5A00]">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>出现以下情况请立即停止运动</span>
            </div>
            <ul className="space-y-1 text-[#33433A]">
              {exercise.stopSignals.map((sig, i) => (
                <li key={i}>· {sig}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Section C: Lifestyle 6-Dimension Assessment + TCM Constitution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4">
          <div className="pb-3 border-b border-[#DDE5E0]">
            <h3 className="font-editorial text-lg font-semibold text-[#14211B]">生活方式六维评估</h3>
            <p className="text-xs text-[#5B6A62] mt-0.5">
              采用品牌绿四级递增色阶（越深越好），与石板蓝风险尺度区分；不展示争议性的“评价年龄”。
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {member.lifestyle.map((lf) => (
              <div key={lf.key} className="p-4 bg-[#F6F9F7] border border-[#DDE5E0] rounded space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#14211B]">{lf.label}</span>
                  <span className="text-xs font-semibold text-[#0F6B4B]">{lf.levelLabel}</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 h-2">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className="rounded-sm"
                      style={{
                        backgroundColor: step <= lf.level ? LIFESTYLE_COLORS[step - 1] : '#E4EAE7',
                      }}
                    />
                  ))}
                </div>
                <p className="text-xs text-[#4A5850] leading-relaxed">{lf.gapText}</p>
                <div className="text-[11px] text-[#5B6A62]">来源：{lf.source}</div>
              </div>
            ))}
          </div>
        </section>

        {/* TCM Constitution (Doc 2 §3.5 & §9 P11 — NO status colors!) */}
        <section className="xl:col-span-5 bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="pb-3 border-b border-[#DDE5E0]">
              <h3 className="font-editorial text-lg font-semibold text-[#14211B]">中医体质辨识与调养</h3>
              <p className="text-xs text-[#0F6B4B] font-medium mt-0.5">
                辨识结果：{member.tcmConstitution.primaryType}
              </p>
            </div>

            <div className="space-y-2.5">
              {member.tcmConstitution.items.map((item) => (
                <div key={item.name} className="grid grid-cols-[64px_1fr_54px] items-center gap-2.5 text-xs">
                  <span className="font-medium text-[#14211B]">{item.name}</span>
                  <div className="h-2.5 bg-[#E4EAE7] rounded-sm overflow-hidden relative">
                    <div
                      className="h-full rounded-sm"
                      style={{
                        width: `${Math.min(100, item.score)}%`,
                        backgroundColor:
                          item.verdict === 'yes'
                            ? '#0F6B4B'
                            : item.verdict === 'tendency'
                              ? '#85D3B2'
                              : '#C5D0CA',
                      }}
                    />
                  </div>
                  <span className="text-right num-tabular text-[#4A5850]">
                    {item.score} {item.verdict === 'yes' ? '判定' : item.verdict === 'tendency' ? '倾向' : ''}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {member.tcmConstitution.careTips.map((ct) => (
                <div key={ct.area} className="p-3 bg-[#F6F9F7] border border-[#DDE5E0] rounded text-xs space-y-1">
                  <div className="font-semibold text-[#0F6B4B]">{ct.area}</div>
                  <p className="text-[#33433A] leading-relaxed">{ct.tip}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-[#5B6A62] pt-3 border-t border-[#DDE5E0]">
            定位声明：依据《中医体质分类与判定》标准，仅作养生保健参考，不用于疾病诊断或替代药物治疗。
          </p>
        </section>
      </div>
    </div>
  );
}
