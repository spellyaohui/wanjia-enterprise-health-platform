import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  KeyRound,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import type { DemoAccountOption, UserAccountPublic } from '../types/enterprise';
import { authApi } from '../services/api';

interface LoginPortalViewProps {
  demoAccounts: DemoAccountOption[];
  onLoginSuccess: (token: string, account: UserAccountPublic) => void;
}

export const LoginPortalView: React.FC<LoginPortalViewProps> = ({
  demoAccounts,
  onLoginSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [quickLoadingUser, setQuickLoadingUser] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function handleCredentialSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('请输入登录账号和密码。');
      return;
    }
    try {
      setSubmitting(true);
      const res = await authApi.login({
        username: username.trim(),
        password,
      });
      onLoginSuccess(res.token, res.account);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查账号密码。');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoSwitch(acc: DemoAccountOption) {
    setError('');
    try {
      setQuickLoadingUser(acc.username);
      const res = await authApi.login({
        username: acc.username,
        demoQuickSwitch: true,
      });
      onLoginSuccess(res.token, res.account);
    } catch (err) {
      setError(err instanceof Error ? err.message : '演示账号登录失败。');
    } finally {
      setQuickLoadingUser(null);
    }
  }

  const groupedAccounts = {
    institution_admin: demoAccounts.filter((a) => a.role === 'institution_admin'),
    enterprise_admin: demoAccounts.filter((a) => a.role === 'enterprise_admin'),
    employee: demoAccounts.filter((a) => a.role === 'employee'),
  };

  return (
    <div className="min-h-screen bg-[#F6F9F7] text-[#14211B] flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="bg-white border-b border-[#DDE5E0] px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <span className="font-editorial text-lg font-bold tracking-tight text-[#0F6B4B] whitespace-nowrap shrink-0">
          万佳健康管理平台
        </span>
        <div className="hidden md:flex items-center gap-6 text-xs text-[#4A5850]">
          <span className="whitespace-nowrap">体检机构总控</span>
          <span aria-hidden="true" className="text-[#C5D0CA]">·</span>
          <span className="whitespace-nowrap">企业员工阳性多维统计</span>
          <span aria-hidden="true" className="text-[#C5D0CA]">·</span>
          <span className="whitespace-nowrap">员工与多代家庭健康监护</span>
          <span aria-hidden="true" className="text-[#C5D0CA]">·</span>
          <span className="whitespace-nowrap">Web 与微信小程序统一账号</span>
        </div>
        <div className="text-xs text-[#5B6A62] whitespace-nowrap shrink-0">
          统一身份认证入口
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Editorial Architecture Overview */}
        <section className="lg:col-span-5 bg-white border border-[#DDE5E0] rounded-lg p-7 lg:p-8 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#0F6B4B]">
                体检机构 × 合作企业 × 员工家庭一体化体系
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#14211B] leading-snug text-balance">
                一套前后端与小程序架构，按账号角色自动切换管理视图
              </h1>
              <p className="text-sm text-[#4A5850] leading-relaxed">
                在原有家庭健康档案基础上，升级接入合作企业团体体检与阳性发现分析模块。不同角色使用同一入口登录，服务端自动校验权限与租户边界。
              </p>
            </div>

            <div className="divide-y divide-[#E4EAE7] border-t border-b border-[#E4EAE7]">
              <div className="py-4 flex items-start gap-3.5">
                <ShieldCheck className="w-5 h-5 text-[#0F6B4B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[#14211B]">体检机构管理端（全局权限）</div>
                  <p className="text-xs text-[#4A5850] leading-relaxed">
                    管理所有合作企业与部门架构、分配或停用企业健康管理负责人账号、回传体检阳性发现、查看跨企业指标对比与全量临床家庭档案。
                  </p>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3.5">
                <Building2 className="w-5 h-5 text-[#2B6CB0] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[#14211B]">企业管理员端（本企业隔离）</div>
                  <p className="text-xs text-[#4A5850] leading-relaxed">
                    管理本企业员工健康数据，支持阳性发现排行、点击任意阳性穿透员工名单、部门阳性率与交叉热力矩阵、年龄/性别/年度多维统计及随访催办。
                  </p>
                </div>
              </div>

              <div className="py-4 flex items-start gap-3.5">
                <Users className="w-5 h-5 text-[#2E9D6F] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[#14211B]">员工与家庭端（本人及亲友）</div>
                  <p className="text-xs text-[#4A5850] leading-relaxed">
                    仅查看本人体检报告与关联家属（父母、配偶、子女）健康档案，包含一页通重点、居家快录质控、在线问卷联合评估、干预处方打卡与隐私保护。
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-5 flex items-center gap-2.5 text-xs text-[#5B6A62]">
            <Smartphone className="w-4 h-4 text-[#0F6B4B] shrink-0" />
            <span>登录后可随时在左侧进入「微信小程序端」实时联调三端移动视图。</span>
          </div>
        </section>

        {/* Right Login Form + Quick Role Switcher */}
        <section className="lg:col-span-7 bg-white border border-[#DDE5E0] rounded-lg p-7 lg:p-8 flex flex-col justify-between space-y-7">
          <div>
            <div className="flex items-baseline justify-between gap-4 pb-5 border-b border-[#E4EAE7]">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#14211B]">账号密码登录</h2>
                <p className="text-xs text-[#5B6A62] mt-1">
                  支持使用下方演示账号，或使用体检机构端新分配的企业管理员账号直接登录
                </p>
              </div>
              <KeyRound className="w-5 h-5 text-[#5B6A62] shrink-0" />
            </div>

            <form onSubmit={handleCredentialSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-5">
                <label htmlFor="login-username" className="block text-xs font-medium text-[#33433A] mb-1.5">
                  登录账号
                </label>
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="例如 hr_huazhi / emp_chen"
                  className="w-full h-10 px-3 text-sm bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] placeholder:text-[#5B6A62]/70 focus:outline-none focus:border-[#0F6B4B] focus:bg-white"
                />
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="login-password" className="block text-xs font-medium text-[#33433A] mb-1.5">
                  登录密码
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  className="w-full h-10 px-3 text-sm bg-[#F6F9F7] border border-[#C5D0CA] rounded-md text-[#14211B] placeholder:text-[#5B6A62]/70 focus:outline-none focus:border-[#0F6B4B] focus:bg-white"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 px-4 text-sm font-medium bg-[#0F6B4B] hover:bg-[#0B533A] disabled:opacity-60 text-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  {submitting ? '验证中...' : '登录系统'}
                </button>
              </div>
            </form>

            {error && (
              <div role="alert" className="mt-3 text-xs text-[#A11D2B] bg-[#FBE3E6] border border-[#F5C2C8] rounded-md px-3.5 py-2.5">
                {error}
              </div>
            )}
          </div>

          {/* Quick Role Demo Access */}
          <div className="space-y-4 pt-2 border-t border-[#E4EAE7]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#14211B]">模拟数据演示账号 · 一键体验三端视角</h3>
              <span className="text-xs text-[#5B6A62]">点击任意行直接进入对应角色工作台</span>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  { key: 'institution_admin', label: '体检机构管理端', list: groupedAccounts.institution_admin },
                  { key: 'enterprise_admin', label: '企业健康管理员端', list: groupedAccounts.enterprise_admin },
                  { key: 'employee', label: '企业员工及家庭端', list: groupedAccounts.employee },
                ] as const
              ).map((group) =>
                group.list.map((acc) => {
                  const isLoading = quickLoadingUser === acc.username;
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={Boolean(quickLoadingUser) || submitting}
                      onClick={() => handleDemoSwitch(acc)}
                      className="w-full text-left px-4 py-3 rounded-md border border-[#DDE5E0] hover:border-[#0F6B4B] hover:bg-[#F6F9F7] transition-colors flex items-center justify-between gap-4 cursor-pointer disabled:opacity-60"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                          <span className="font-semibold text-[#14211B]">{acc.displayName}</span>
                          <span className="text-[#C5D0CA]" aria-hidden="true">·</span>
                          <span className="font-medium text-[#0F6B4B]">{acc.roleLabel}</span>
                          <span className="text-[#C5D0CA]" aria-hidden="true">·</span>
                          <span className="text-[#4A5850] truncate">{acc.orgLabel}</span>
                        </div>
                        <p className="text-xs text-[#5B6A62] leading-relaxed">
                          {acc.scopeSummary}
                        </p>
                        <div className="text-[11px] text-[#5B6A62] num-tabular">
                          账号 {acc.username} / 密码 {acc.demoPasswordHint}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6B4B] whitespace-nowrap shrink-0">
                        <UserCheck className="w-4 h-4" />
                        {isLoading ? '进入中...' : '立即进入'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
