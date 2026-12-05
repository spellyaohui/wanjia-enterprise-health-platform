import React, { useState } from 'react';
import { BellRing, Eye, Lock, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { computeMemberSummary } from '../core/healthEngine';
import type {
  FamilyLink,
  FamilyLinkPermissions,
  HealthAlert,
  HealthMember,
} from '../types/health';
import {
  ClinicalStatusTag,
  EditorialSectionHeader,
} from '../components/ui/ClinicalPrimitives';

interface FamilyCareViewProps {
  members: HealthMember[];
  familyLinks: FamilyLink[];
  alerts: HealthAlert[];
  activeMemberId: string;
  onSelectMember: (memberId: string, jumpToOverview?: boolean) => void;
  onCreateMember: (payload: {
    name: string;
    sex: 'M' | 'F';
    age: number;
    phone: string;
    relationLabel: string;
    receiveCriticalAlerts: boolean;
    viewFullReport: boolean;
    viewPsychSensitive: boolean;
    medicalNote?: string;
  }) => Promise<void>;
  onUpdateLinkPermissions: (
    linkId: string,
    permissions: Partial<FamilyLinkPermissions>
  ) => Promise<void>;
}

export function FamilyCareView({
  members,
  familyLinks,
  alerts,
  activeMemberId,
  onSelectMember,
  onCreateMember,
  onUpdateLinkPermissions,
}: FamilyCareViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [sex, setSex] = useState<'M' | 'F'>('F');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [relationLabel, setRelationLabel] = useState('岳母');
  const [medicalNote, setMedicalNote] = useState('');
  const [receiveCriticalAlerts, setReceiveCriticalAlerts] = useState(true);
  const [viewFullReport, setViewFullReport] = useState(true);
  const [viewPsychSensitive, setViewPsychSensitive] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const primaryMember = members[0];

  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const parsedAge = Number(age);
    if (!name.trim()) {
      setFormError('请输入成员姓名。');
      return;
    }
    if (!age.trim() || !Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      setFormError('请输入 0 至 120 之间的有效年龄。');
      return;
    }
    if (!relationLabel.trim()) {
      setFormError('请输入亲友关系。');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateMember({
        name: name.trim(),
        sex,
        age: parsedAge,
        phone: phone.trim(),
        relationLabel: relationLabel.trim(),
        receiveCriticalAlerts,
        viewFullReport,
        viewPsychSensitive,
        medicalNote: medicalNote.trim(),
      });
      setName('');
      setAge('');
      setPhone('');
      setMedicalNote('');
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '添加失败，请重试。');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <EditorialSectionHeader
        index="02"
        title="家庭健康档案与亲友关联圈"
        subtitle="统一管理跨代际家庭成员档案，精细控制亲友查看权限、心理敏感章节隔离与危急值联动通知。"
        action={
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>{showAddForm ? '收起新建表单' : '新增家庭成员 / 关联亲友'}</span>
          </button>
        }
      />

      {/* Inline Add Family Member Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-white border border-[#0F6B4B]/40 rounded-lg p-6 space-y-5"
          aria-label="新增家庭成员或关联亲友表单"
        >
          <div className="flex items-center justify-between border-b border-[#DDE5E0] pb-3">
            <h3 className="font-editorial text-base font-semibold text-[#14211B]">
              新建家庭成员档案并建立亲友关联
            </h3>
            <span className="text-xs text-[#5B6A62]">建档后自动分配独立档案号与封面矢量纹样</span>
          </div>

          {formError && (
            <div role="alert" className="p-3 bg-[#FBE3E6] text-[#A11D2B] text-xs font-medium rounded">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label htmlFor="fam-name" className="block text-xs font-semibold text-[#33433A] mb-1.5">
                姓名 *
              </label>
              <input
                id="fam-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：张桂芳"
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white focus:outline-none focus:border-[#0F6B4B]"
              />
            </div>

            <div>
              <label htmlFor="fam-relation" className="block text-xs font-semibold text-[#33433A] mb-1.5">
                亲友关系 *
              </label>
              <select
                id="fam-relation"
                value={relationLabel}
                onChange={(e) => setRelationLabel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white focus:outline-none focus:border-[#0F6B4B]"
              >
                <option value="配偶">配偶</option>
                <option value="父亲">父亲</option>
                <option value="母亲">母亲</option>
                <option value="子女">子女</option>
                <option value="岳父">岳父</option>
                <option value="岳母">岳母</option>
                <option value="亲属照护人">亲属照护人</option>
              </select>
            </div>

            <div>
              <label htmlFor="fam-sex" className="block text-xs font-semibold text-[#33433A] mb-1.5">
                性别 *
              </label>
              <select
                id="fam-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as 'M' | 'F')}
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white focus:outline-none focus:border-[#0F6B4B]"
              >
                <option value="F">女</option>
                <option value="M">男</option>
              </select>
            </div>

            <div>
              <label htmlFor="fam-age" className="block text-xs font-semibold text-[#33433A] mb-1.5">
                年龄 *
              </label>
              <input
                id="fam-age"
                type="number"
                min={0}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="例如：64"
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white num-tabular focus:outline-none focus:border-[#0F6B4B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="fam-phone" className="block text-xs font-semibold text-[#33433A] mb-1.5">
                联系电话（用于预警短信/电话通知）
              </label>
              <input
                id="fam-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="138-xxxx-xxxx"
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white num-tabular focus:outline-none focus:border-[#0F6B4B]"
              />
            </div>

            <div>
              <label htmlFor="fam-history" className="block text-xs font-semibold text-[#33433A] mb-1.5">
                既往病史 / 过敏备注
              </label>
              <input
                id="fam-history"
                type="text"
                value={medicalNote}
                onChange={(e) => setMedicalNote(e.target.value)}
                placeholder="例如：高血压史 5 年、青霉素过敏"
                className="w-full px-3 py-2 text-sm border border-[#C5D0CA] rounded-md bg-white focus:outline-none focus:border-[#0F6B4B]"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#DDE5E0] flex flex-wrap items-center gap-6 text-sm text-[#33433A]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={receiveCriticalAlerts}
                onChange={(e) => setReceiveCriticalAlerts(e.target.checked)}
                className="accent-[#0F6B4B] w-4 h-4"
              />
              <span>开启危急值自动通知主账号（{primaryMember?.name}）</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={viewFullReport}
                onChange={(e) => setViewFullReport(e.target.checked)}
                className="accent-[#0F6B4B] w-4 h-4"
              />
              <span>授权查看完整体检与评估报告</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={viewPsychSensitive}
                onChange={(e) => setViewPsychSensitive(e.target.checked)}
                className="accent-[#0F6B4B] w-4 h-4"
              />
              <span>授权心理筛查敏感章节（默认关闭，需本人单独同意）</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-sm text-[#4A5850] border border-[#C5D0CA] rounded-md hover:bg-[#F6F9F7] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? '建档保存中...' : '确认建档并关联'}
            </button>
          </div>
        </form>
      )}

      {/* Family Members Health Cards Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between text-xs text-[#5B6A62]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#33433A]">
            <Users className="w-4 h-4 text-[#0F6B4B]" aria-hidden="true" />
            <span>家庭健康监护成员（共 {members.length} 位）</span>
          </span>
          <span>点击任一成员可切换全局档案视角，支持适老化大字模式标识</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {members.map((m) => {
            const sum = computeMemberSummary(m);
            const openAlerts = alerts.filter((a) => a.memberId === m.id && a.status !== 'resolved');
            const isCurrent = m.id === activeMemberId;
            const sbp = m.indicators.find((i) => i.code === 'SBP');
            const fpg = m.indicators.find((i) => i.code === 'FPG');
            const worstStatus =
              sum.counts.critical > 0
                ? 'critical'
                : sum.counts.abnormal > 0
                  ? 'abnormal'
                  : sum.counts.attention > 0
                    ? 'attention'
                    : 'normal';

            return (
              <article
                key={m.id}
                className={`bg-white rounded-lg p-5 border transition-colors flex flex-col justify-between gap-4 ${
                  isCurrent ? 'border-[#0F6B4B] ring-1 ring-[#0F6B4B]/20' : 'border-[#DDE5E0]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#14211B] whitespace-nowrap truncate">
                        {m.name}
                      </h3>
                      <div className="text-xs text-[#0F6B4B] font-medium truncate mt-0.5">
                        {m.relationToPrimary}
                      </div>
                      <div className="text-xs text-[#5B6A62] num-tabular mt-0.5">
                        {m.sex === 'M' ? '男' : '女'} · {m.age} 岁 · 档案 {m.archiveNo}
                      </div>
                    </div>
                    <ClinicalStatusTag status={worstStatus} />
                  </div>

                  {/* Key Vitals Table */}
                  <div className="grid grid-cols-2 gap-3 py-3 border-y border-[#DDE5E0] text-xs">
                    <div>
                      <div className="text-[#5B6A62]">收缩压</div>
                      <div className="text-base font-semibold text-[#14211B] num-tabular mt-0.5">
                        {sbp?.value !== null && sbp?.value !== undefined ? `${sbp.value}` : '—'}{' '}
                        <span className="text-[11px] font-normal text-[#5B6A62]">mmHg</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[#5B6A62]">空腹血糖</div>
                      <div className="text-base font-semibold text-[#14211B] num-tabular mt-0.5">
                        {fpg?.value !== null && fpg?.value !== undefined ? fpg.value.toFixed(1) : '—'}{' '}
                        <span className="text-[11px] font-normal text-[#5B6A62]">mmol/L</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-[#4A5850] space-y-1">
                    <div>
                      关注项：<span className="font-semibold text-[#14211B] num-tabular">{sum.needAttentionCount}</span> 项
                      {openAlerts.length > 0 && (
                        <>
                          {' · '}
                          <span className="font-semibold text-[#A11D2B]">待跟进预警 {openAlerts.length} 条</span>
                        </>
                      )}
                    </div>
                    <div className="text-[11px] text-[#5B6A62]">
                      {m.preferredLargeFont ? '默认适老化大字报告 · ' : ''}最近更新 {m.examDate}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMember(m.id, true)}
                    className={`flex-1 py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#EAF6F0] text-[#0F6B4B]'
                        : 'bg-[#0F6B4B] text-white hover:bg-[#0C5139]'
                    }`}
                  >
                    {isCurrent ? '当前查看中 · 返回总览' : `切换至 ${m.name} 档案`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Kinship Authorization & Emergency Forwarding Matrix */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg overflow-hidden">
        <div className="p-6 border-b border-[#DDE5E0] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-editorial text-lg font-semibold text-[#14211B]">
              亲友授权与隐私隔离矩阵
            </h3>
            <p className="text-xs text-[#5B6A62] mt-1">
              依据个人信息保护与敏感健康数据分级原则：心理量表默认独立隔离；危急值通道支持一键向紧急照护人推送。
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#4A5850]">
            <span className="inline-flex items-center gap-1">
              <BellRing className="w-3.5 h-3.5 text-[#0F6B4B]" aria-hidden="true" />
              危急联动
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-[#8A5A00]" aria-hidden="true" />
              敏感章节单独授权
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#14211B] text-xs font-semibold text-[#4A5850] bg-[#F6F9F7]">
                <th className="py-3 px-5">关联亲友</th>
                <th className="py-3 px-4">关系 / 联系方式</th>
                <th className="py-3 px-4 text-center">基础指标</th>
                <th className="py-3 px-4 text-center">危急预警通知</th>
                <th className="py-3 px-4 text-center">完整报告查看</th>
                <th className="py-3 px-4 text-center">心理敏感授权</th>
                <th className="py-3 px-4 text-center">代约复查随访</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE5E0] text-sm">
              {familyLinks.map((link) => {
                const target = members.find((m) => m.id === link.toMemberId);
                if (!target) return null;

                const permCols: { key: keyof FamilyLinkPermissions; label: string }[] = [
                  { key: 'viewBasicMetrics', label: '基础指标' },
                  { key: 'receiveCriticalAlerts', label: '危急预警通知' },
                  { key: 'viewFullReport', label: '完整报告查看' },
                  { key: 'viewPsychSensitive', label: '心理敏感授权' },
                  { key: 'bookFollowUp', label: '代约复查随访' },
                ];

                return (
                  <tr key={link.id} className="hover:bg-[#F6F9F7]/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#14211B]">{target.name}</div>
                      <div className="text-xs text-[#5B6A62] num-tabular">档案 {target.archiveNo}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-sm text-[#14211B]">{link.relationLabel}</div>
                      <div className="text-xs text-[#5B6A62] num-tabular">{link.contactPhone}</div>
                    </td>
                    {permCols.map((col) => {
                      const active = link.permissions[col.key];
                      const isPsych = col.key === 'viewPsychSensitive';
                      return (
                        <td key={col.key} className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            aria-label={`${target.name} ${col.label}权限`}
                            onClick={() =>
                              onUpdateLinkPermissions(link.id, { [col.key]: !active })
                            }
                            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                              active
                                ? isPsych
                                  ? 'bg-[#FFF4D6] border-[#B87900] text-[#8A5A00]'
                                  : 'bg-[#E8F5EE] border-[#2E9D6F] text-[#1E7A54]'
                                : 'bg-white border-[#C5D0CA] text-[#5B6A62] hover:bg-[#F6F9F7]'
                            }`}
                          >
                            {active ? (
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="w-3.5 h-3.5 opacity-50" aria-hidden="true" />
                            )}
                            <span>{active ? '已开启' : '未授权'}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
