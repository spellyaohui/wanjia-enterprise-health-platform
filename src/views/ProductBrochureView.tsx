import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  HeartPulse,
  Layers,
  Loader2,
  Printer,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  Users,
} from 'lucide-react';
import type { HealthMember } from '../types/health';
import type { AccountRole } from '../types/enterprise';

export type BrochureJumpTab =
  | 'institution_console'
  | 'enterprise_dashboard'
  | 'overview'
  | 'family'
  | 'monitoring'
  | 'questionnaire'
  | 'alerts'
  | 'prescriptions'
  | 'report'
  | 'ai_interpretation'
  | 'miniprogram';

type PerspectiveKey = 'all' | 'hospital' | 'enterprise' | 'employee' | 'miniprogram';

interface BrochureSlideMeta {
  page: string;
  perspective: 'unified' | 'hospital' | 'enterprise' | 'employee';
  isMiniProgramShowcase?: boolean;
  perspectiveLabel: string;
  section: string;
  title: string;
  subtitle: string;
  highlights: string[];
  shots: { src: string; caption: string; mobile?: boolean }[];
  jumpTab?: BrochureJumpTab;
  jumpLabel?: string;
  allowedRoles?: AccountRole[];
  sampleMemberName?: string;
}

const PDF_FILENAME = '万佳健康管理平台_三端一体化产品说明书_2026.pdf';

const BROCHURE_SLIDES: BrochureSlideMeta[] = [
  {
    page: '01',
    perspective: 'unified',
    perspectiveLabel: '总览篇',
    section: '封面 · 三端旗舰版',
    title: '万佳健康管理平台 · 三端一体化产品说明白皮书（2026）',
    subtitle:
      '全面覆盖医院 / 体检机构总控 × 企业脱敏合规、年度团体报告与 8 项 SLA 履约 × 员工多代家庭与 DeepSeek AI 1 对 1 报告解读，收录 30 张无裁切实机截屏',
    highlights: [
      '医院 / 体检机构视角（P04–P07）：跨企业运营与脱敏合规治理、企业负责人分配授权、阳性实时回传与机构 3 屏小程序',
      '企业健康管理视角（P08–P13）：阳性穿透、部门热力矩阵、多维趋势、脱敏模式与年度团体报告（1份/年）、8 项合同 SLA 与慢病 4/8 次随访、企业 4 屏小程序',
      '个人员工与家庭视角（P14–P23）：健康一页通、多代家属建档、5 层质控监控、GBZ188 职业暴露问卷与 H5 适老、预警、运动安全闸、A4 报告、DeepSeek AI 1 对 1 解读及员工 4 屏小程序',
    ],
    shots: [
      { src: '/brochure-shots/20-login-portal.png', caption: '统一身份认证入口（三端同源）' },
      { src: '/brochure-shots/42b-emp-ai-deepseek-card.png', caption: 'DeepSeek AI 专家 1 对 1 体检报告解读' },
    ],
    jumpTab: 'miniprogram',
    jumpLabel: '体验三端联动小程序',
    allowedRoles: ['institution_admin', 'enterprise_admin', 'employee'],
  },
  {
    page: '02',
    perspective: 'unified',
    perspectiveLabel: '总览篇',
    section: '产品优势与对比',
    title: '六大核心产品优势与传统体检软件能力深度对比',
    subtitle: '从「静态纸质/PDF 团检报告」跃迁至「医院—企业—家庭可脱敏合规、可量化履约、可 AI 解读闭环」的临床级运营平台',
    highlights: [
      '三端同源 + 《个保法》脱敏合规：医院可按企业合同独立配置「实名协同 / 脱敏合规」模式，脱敏态自动生成年度团体健康报告（1份/年）且零泄漏明细',
      '8 项合同 SLA 量化履约：内置 4 次常规 / 8 次高危慢病随访追踪与初评→复评风险降级台账，把年度健康管理协议变成可核验数据资产',
      'DeepSeek AI 专家 1 对 1 解读（2次/年）+ 双重隐私墙：结合体检指标与问卷生成结构化临床解读并支持医师复核签章，同时保留 5 层质控与运动安全红灯闸',
    ],
    shots: [
      { src: '/brochure-shots/21-inst-overview.png', caption: '医院全局总控台与脱敏合规治理' },
      { src: '/brochure-shots/40b-ent-group-report-body.png', caption: '企业年度团体健康分析报告（A4）' },
    ],
    jumpTab: 'enterprise_dashboard',
    jumpLabel: '查看企业多维驾驶舱',
    allowedRoles: ['institution_admin', 'enterprise_admin'],
  },
  {
    page: '03',
    perspective: 'unified',
    perspectiveLabel: '总览篇',
    section: '技术架构与权限矩阵',
    title: '四层统一技术架构、六步自动化闭环与三端权限隔离矩阵',
    subtitle: 'Node.js + Express + TypeScript 单一可信业务中台，服务端强校验角色权限、企业租户 ID 与家庭户籍边界',
    highlights: [
      '六步闭环：体检/居家采集 → 5 层质控防误报 → 多维统计与联合建模 → 分级预警与催办 → 处方打卡与安全闸 → 复查闭环签发',
      '医院端拥有全局企业与负责人分配权限；企业端服务端强锁本企业 enterpriseId；员工端按家庭 householdId 严格隔离',
      'Web 端与原生微信小程序工程（miniprogram/）共用同一套 Bearer Token 鉴权与 REST API 契约',
    ],
    shots: [
      { src: '/brochure-shots/20-login-portal.png', caption: '同一登录入口按账号角色自动分流' },
    ],
    jumpTab: 'miniprogram',
    jumpLabel: '查看共享接口与权限范围',
    allowedRoles: ['institution_admin', 'enterprise_admin', 'employee'],
  },
  {
    page: '04',
    perspective: 'hospital',
    perspectiveLabel: '医院 / 体检机构视角',
    section: '医院视角 · 01',
    title: '体检机构全局总控台：跨企业运营总盘与横向对比',
    subtitle: '纯净全局管理侧栏（无冗余个人档案切换），一屏掌握全部签约企业的参检率、阳性率、高危人群与家属建档规模',
    highlights: [
      '四大全院 KPI 实时聚合：签约企业数（3/3 家）、总参检率（91.7%）、全机构阳性率（75.8%）及延伸家属建档总数（48 位）',
      '跨企业横向对比与合规治理：呈现各企业套餐规格、最高发阳性与负责人，并支持按企业一键切换「实名协同模式 / 脱敏合规模式」',
      '点击任意企业「查看该企业统计」一键穿透进入该企业多维阳性驾驶舱、年度团体报告与 8 项 SLA 履约台账',
    ],
    shots: [
      { src: '/brochure-shots/21-inst-overview.png', caption: '体检机构全局总控台（含企业脱敏合规模式治理）' },
    ],
    jumpTab: 'institution_console',
    jumpLabel: '进入体检机构总控台',
    allowedRoles: ['institution_admin'],
  },
  {
    page: '05',
    perspective: 'hospital',
    perspectiveLabel: '医院 / 体检机构视角',
    section: '医院视角 · 02',
    title: '合作企业建档与对方企业健康负责人分配治理',
    subtitle: '在线新增合作企业及部门架构，指派、调整或停用对方企业健康管理负责人账号并配置 4 项精细数据权限',
    highlights: [
      '在线创建企业管理员账号与初始密码（服务端加盐哈希），提交后即刻生效可在 Web 与微信小程序同步登录',
      '4 项精细权限独立开关：阳性多维统计、查看阳性员工明细、发起复查随访催办、导出统计报表（CSV）',
      '支持随时调整负责人归属企业或一键停用离职/到期账号，实时阻断 Web 与小程序访问',
    ],
    shots: [
      { src: '/brochure-shots/22-inst-admins.png', caption: '企业健康负责人分配与 4 项精细权限治理' },
    ],
    jumpTab: 'institution_console',
    jumpLabel: '体验企业负责人分配',
    allowedRoles: ['institution_admin'],
  },
  {
    page: '06',
    perspective: 'hospital',
    perspectiveLabel: '医院 / 体检机构视角',
    section: '医院视角 · 03',
    title: '体检阳性实时回传、员工建档与三端数据秒级联动',
    subtitle: '医院总检医师推送标准化阳性结论后，自动刷新对应企业统计矩阵、员工复查日程与机构危急预警池',
    highlights: [
      '内置 12 类标准化体检阳性词典（脂肪肝、甲状腺结节、高血压、血脂、血糖、肺结节等）及危急/高危/中危/轻度四级分级',
      '阳性回传保存瞬间自动重算企业阳性发现率、部门检出热力矩阵与小程序端榜单，彻底告别人工 Excel 汇总',
      '支持企业新参检员工快速建档，并为关联个人档案的员工自动生成待复查日程',
    ],
    shots: [
      { src: '/brochure-shots/23-inst-push.png', caption: '医院端体检阳性回传与员工建档工作台' },
    ],
    jumpTab: 'institution_console',
    jumpLabel: '体验体检阳性回传',
    allowedRoles: ['institution_admin'],
  },
  {
    page: '07',
    perspective: 'hospital',
    isMiniProgramShowcase: true,
    perspectiveLabel: '医院 / 体检机构视角',
    section: '医院视角 · 微信小程序',
    title: '医院 / 体检机构端微信小程序：3 大移动总控界面真机展示',
    subtitle: '使用 org_admin 登录微信小程序自动进入机构移动工作台，随时随地掌握全院合作企业与高危阳性动态',
    highlights: [
      'Tab 01 机构总览：手机端实时展示签约合作企业数、全局阳性率、纳管家属总数与各企业参检对比',
      'Tab 02 企业负责人：随时核查已指派的各企业健康负责人账号、联系电话与启用状态',
      'Tab 03 全局阳性：掌上查看跨企业高发阳性排行与高危待管人群，方便外出拜访客户现场汇报',
    ],
    shots: [
      { src: '/brochure-shots/31-mp-inst-overview.png', caption: '机构总览与企业对比', mobile: true },
      { src: '/brochure-shots/32-mp-inst-admins.png', caption: '企业健康负责人台账', mobile: true },
      { src: '/brochure-shots/33-mp-inst-findings.png', caption: '全机构跨企业高发阳性', mobile: true },
    ],
    jumpTab: 'miniprogram',
    jumpLabel: '体验机构端微信小程序',
    allowedRoles: ['institution_admin'],
  },
  {
    page: '08',
    perspective: 'enterprise',
    perspectiveLabel: '企业健康管理视角',
    section: '企业端视角 · 01',
    title: '企业阳性发现排行与受检员工名单一键穿透',
    subtitle: '严格限定在本企业范围内，按检出率排序展示高发阳性项目，点击任意阳性即刻穿透查看受检员工明细',
    highlights: [
      '自动统计脂肪肝（35.3%）、甲状腺结节（29.4%）、高血压（23.5%）等阳性检出人数、检出率、同比增减及待复查项次',
      '点击左侧任意阳性项目，右侧实时列出受检员工姓名、工号、部门、体检所见、建议复查科室与随访状态',
      '支持单人流转（发送提醒 / 登记已预约 / 复查闭环）及「一键批量催办复查」生成企业专项随访计划',
    ],
    shots: [
      { src: '/brochure-shots/24-ent-findings.png', caption: '华智科技 · 阳性发现排行与受检员工穿透' },
    ],
    jumpTab: 'enterprise_dashboard',
    jumpLabel: '进入企业阳性统计驾驶舱',
    allowedRoles: ['institution_admin', 'enterprise_admin'],
  },
  {
    page: '09',
    perspective: 'enterprise',
    perspectiveLabel: '企业健康管理视角',
    section: '企业端视角 · 02',
    title: '部门阳性发现率统计与「部门 × 阳性项目」交叉热力矩阵',
    subtitle: '横向对比各部门体检参检率与阳性检出率，通过可点击交叉热力矩阵精准锁定高风险业务部门',
    highlights: [
      '各部门阳性发现率排行榜：清晰对比市场销售部、研发中心、产品设计部、运营支持部阳性率与高危重点人数',
      '部门 × Top 6 阳性项目交叉热力矩阵：用色阶深浅直观呈现久坐研发脂肪肝、高压岗位甲状腺结节等职业健康特征',
      '点击矩阵中任意非零单元格，自动带入「部门 + 阳性项目」双重筛选并下钻至对应受检员工催办名单',
    ],
    shots: [
      { src: '/brochure-shots/25-ent-dept-matrix.png', caption: '各部门阳性率统计与可点击热力矩阵' },
    ],
    jumpTab: 'enterprise_dashboard',
    jumpLabel: '体验部门阳性率与热力矩阵',
    allowedRoles: ['institution_admin', 'enterprise_admin'],
  },
  {
    page: '10',
    perspective: 'enterprise',
    perspectiveLabel: '企业健康管理视角',
    section: '企业端视角 · 03',
    title: '年龄 / 性别 / 系统 / 3 年趋势多维分析与花名册导出',
    subtitle: '多维组合筛选联动全屏 KPI 与图表，完整支持 2024–2026 连续三年纵向趋势追踪与安全 CSV 导出',
    highlights: [
      '支持「部门 × 性别 × 年龄段（<30 / 30-39 / 40-49 / 50+）× 风险级别 × 关键字」实时组合过滤分析',
      '多维可视化呈现 4 档年龄段阳性率、男女检出对比、临床系统占比及 2024–2026 连续三年演变趋势',
      '提供员工花名册随访闭环台账、家属建档覆盖度统计（零泄漏家属隐私）及防公式注入的统计 CSV 一键导出',
    ],
    shots: [
      { src: '/brochure-shots/26-ent-dimensions.png', caption: '年龄段 / 性别 / 临床系统与 3 年趋势分析' },
    ],
    jumpTab: 'enterprise_dashboard',
    jumpLabel: '体验多维分析与导出',
    allowedRoles: ['institution_admin', 'enterprise_admin'],
  },
  {
    page: '11',
    perspective: 'enterprise',
    perspectiveLabel: '企业健康管理视角',
    section: '企业端视角 · 04',
    title: '企业数据脱敏合规模式与年度团体健康分析报告（1份/年）',
    subtitle: '严格遵循《个人信息保护法》《数据安全法》，支持企业脱敏合规展示并一键生成 A4 出版级年度团体健康分析报告',
    highlights: [
      '脱敏合规模式下自动隐藏员工个人姓名、工号及个体隐私明细，顶部亮显合规提示横幅，企业 HR 仅查看群体统计、部门分布与团体建议',
      '内置年度团体健康分析报告（1份/年）：涵盖 4 项执行摘要 KPI、Top 6 高发阳性趋势、2024–2026 三年群体演变及 Top 3 高风险部门画像',
      '自动按高发阳性生成可落地的企业健康改善建议（工间操、慢病讲座、食堂减盐等），支持浏览器一键 A4 打印或另存 PDF 汇报管理层',
    ],
    shots: [
      { src: '/brochure-shots/40-ent-group-report.png', caption: '企业脱敏合规模式横幅与年度团体报告入口' },
      { src: '/brochure-shots/40b-ent-group-report-body.png', caption: '年度团体健康分析报告（A4 执行摘要与趋势表）' },
    ],
    jumpTab: 'enterprise_dashboard',
    jumpLabel: '查看年度团体分析报告',
    allowedRoles: ['institution_admin', 'enterprise_admin'],
  },
  {
    page: '12',
    perspective: 'enterprise',
    perspectiveLabel: '企业健康管理视角',
    section: '企业端视角 · 05',
    title: '年度 8 项合同履约看板与慢病分级随访（4次/8次 + 初复评降级）',
    subtitle: '完整对齐《企业员工健康管理实行方案》8 大服务交付标准，量化追踪常规 4 次 / 高危 8 次慢病随访及年度风险降级成效',
    highlights: [
      '8 项合同服务交付标准逐项对表：平台账号、健康问卷、个人档案动态更新 ≥4 次、双维度解读、初复评、慢病专项、定期双通道提醒与一人一策',
      '慢病专项分级随访工作台：严格区分中危常规随访（4次/人/年）与高危重点随访（8次/人/年），支持「+1 随访」实时记录与进度条追踪',
      '初评 → 年度复评风险降级追踪：一键登记年度复评结果并自动统计风险降级转化率，为企业续约评估提供硬核量化依据',
    ],
    shots: [
      { src: '/brochure-shots/41-ent-sla-fulfillment.png', caption: '年度 8 项服务标准履约进度总览' },
      { src: '/brochure-shots/41b-ent-sla-table.png', caption: '慢病 4次/8次分级随访与初复评风险降级台账' },
    ],
    jumpTab: 'enterprise_dashboard',
    jumpLabel: '查看年度 SLA 履约看板',
    allowedRoles: ['institution_admin', 'enterprise_admin'],
  },
  {
    page: '13',
    perspective: 'enterprise',
    isMiniProgramShowcase: true,
    perspectiveLabel: '企业健康管理视角',
    section: '企业端视角 · 微信小程序',
    title: '企业健康管理端微信小程序：4 大核心页面真机全展示',
    subtitle: '使用企业管理员账号（hr_huazhi / ehs_shenjiang）登录微信小程序自动进入本企业专属移动驾驶舱',
    highlights: [
      'Tab 01 企业概览 + Tab 02 阳性穿透：掌上看本企业四大 KPI 与高发阳性 Top 4，点击「脂肪肝」直达 6 名受检员工并一键催办',
      'Tab 03 部门统计：随时对比研发、销售、设计等部门阳性率与首要高发项目',
      'Tab 04 随访催办：实时跟踪企业专项随访计划覆盖人数与触达进度，操作结果毫秒同步 Web 端',
    ],
    shots: [
      { src: '/brochure-shots/34-mp-ent-overview.png', caption: 'Tab 01 · 企业健康概览', mobile: true },
      { src: '/brochure-shots/35-mp-ent-findings.png', caption: 'Tab 02 · 阳性穿透与催办', mobile: true },
      { src: '/brochure-shots/36-mp-ent-depts.png', caption: 'Tab 03 · 部门阳性排行', mobile: true },
      { src: '/brochure-shots/37-mp-ent-campaigns.png', caption: 'Tab 04 · 随访催办计划', mobile: true },
    ],
    jumpTab: 'miniprogram',
    jumpLabel: '体验企业端微信小程序',
    allowedRoles: ['enterprise_admin'],
  },
  {
    page: '14',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 01',
    title: '员工健康一页通：30 秒读懂核心结论与三档行动优先级',
    subtitle: '员工登录后仅见本人与所属家庭档案，先给明确结论与最需优先处理的三件事，再下钻循证指标标尺',
    highlights: [
      '状态环汇总与生理系统自动聚类，将复杂异常指标转化为「优先处理 / 持续改善 / 保持良好」三档清晰优先级',
      '核心代谢指标采用临床参考区间标尺直观展示数值落点与较上次趋势方向，杜绝纯数字体检表焦虑',
      '呈现未来 10 年慢病风险对比同龄均值与理想值，量化减重、控盐等可控因素改善收益',
    ],
    shots: [
      { src: '/brochure-shots/28-emp-overview.png', caption: '员工端健康一页通实机界面' },
    ],
    jumpTab: 'overview',
    jumpLabel: '体验健康一页通',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '陈惠尔',
  },
  {
    page: '15',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 02',
    title: '员工家属多代建档与 5 维亲友隐私授权矩阵',
    subtitle: '一人企业团检延伸全家健康守护，支持纳管父母、配偶与子女，兼顾远程危急监护与企业零可见隐私墙',
    highlights: [
      '左侧家庭监护列表一键切换本人（陈惠尔）、父亲（陈建国 · 危急高血压）、配偶（林婉清）与母亲（周秀兰 · 适老）',
      '支持为每位亲友独立开关 5 项隐私授权：基础体征、危急预警通知、完整报告、代约复查、心理敏感项（默认关闭）',
      '员工家属全部个人临床详情及本人心理问卷受双重隐私墙保护，企业管理员与同事完全不可查阅',
    ],
    shots: [
      { src: '/brochure-shots/02-family.jpg', caption: '家庭成员关系网络与 5 维隐私授权矩阵' },
    ],
    jumpTab: 'family',
    jumpLabel: '体验家庭与亲友监护',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '陈惠尔',
  },
  {
    page: '16',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 03',
    title: '多维健康数据监控、多期趋势与 5 层质控防误报',
    subtitle: '六大临床系统分群视图 + 多期历史趋势折线 + 生理硬边界与一致性校验防手误报警',
    highlights: [
      '按糖代谢、血压、血脂、体格代谢、肝肾功能等六大临床系统自动归类，点击指标即看纵向演变曲线',
      '录入居家血压/血糖时自动执行 5 层生理极限与一致性校验（如 SBP<DBP 拦截、极端离群软提示），绝不因误录触发假危急报警',
      '保留测量方法与数据来源标签，支持与员工微信小程序居家快录双向实时同步',
    ],
    shots: [
      { src: '/brochure-shots/03-monitor.jpg', caption: '多维指标监控与 5 层数据质控' },
    ],
    jumpTab: 'monitoring',
    jumpLabel: '体验多维数据监控',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '陈惠尔',
  },
  {
    page: '17',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 04',
    title: '健康问卷（含 GBZ188 职业暴露）× 体检联合评估与医护代录',
    subtitle: '新增第 6 步 GBZ188 职业暴露与岗位负荷评估，融合 CDRS / IPAQ / PSQI / PHQ-9 标准量表与体检结果交叉建模',
    highlights: [
      '自动融合中国糖尿病风险评分（CDRS 0–51 分）、体力活动、睡眠与情绪量表，与最新体检指标交叉计算协同风险',
      '全新集成「06. 职业暴露与岗位负荷（GBZ188）」：采集夜班轮班频次、视屏时长、噪声/粉尘/化学/辐射暴露及颈腰劳损，自动生成护眼护颈与职卫复查建议',
      '支持患者扫码自填与「医护后台代录」双通道，PHQ-9 第 9 题阳性走独立心理保护通道',
    ],
    shots: [
      { src: '/brochure-shots/04-questionnaire-report.jpg', caption: '问卷 × 体检联合风险评估报告' },
      { src: '/brochure-shots/43-emp-occupational-survey.png', caption: '第 6 步 · GBZ188 职业暴露与岗位负荷评估' },
    ],
    jumpTab: 'questionnaire',
    jumpLabel: '体验健康问卷与职业暴露评估',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '陈惠尔',
  },
  {
    page: '18',
    perspective: 'employee',
    isMiniProgramShowcase: true,
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 05（H5 适老）',
    title: '独立手机 H5 健康问卷：标准版与 65+ 大字适老版双形态',
    subtitle: '微信内即点即填、6 步进度引导，专为员工高龄父母定制高对比度超大字体与防误触点击区',
    highlights: [
      'H5 标准版支持员工单手拇指流畅勾选，6 步向导清晰展示填报进度与预计耗时，3 分钟完成',
      '65+ 大字适老版（如母亲周秀兰）自动放大字号与按钮热区、去除视觉干扰，大幅提升高龄老人自主完成率',
      '提交后毫秒回传后端自动融合体检指标生成联合评估，员工在自己账号下即可实时关注父母健康变化',
    ],
    shots: [
      { src: '/brochure-shots/06-h5-mobile-std.jpg', caption: 'H5 手机端 · 标准版自填', mobile: true },
      { src: '/brochure-shots/07-h5-mobile-elder.jpg', caption: 'H5 手机端 · 65+ 大字适老版', mobile: true },
    ],
    jumpTab: 'questionnaire',
    jumpLabel: '体验手机 H5 问卷',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '周秀兰',
  },
  {
    page: '19',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 06',
    title: '自动化预警引擎、亲友危急通知与复查随访日历',
    subtitle: '危急指标自动派单、亲友紧急联系人路由通知全留痕，并联动 1 周至 12 个月复查随访日历',
    highlights: [
      '陈建国（父亲）收缩压达 184 mmHg 时自动生成危急预警工单，清晰呈现触发值、建议科室与「通知亲友 / 医师跟进 / 闭环」按钮',
      '体检机构端可自定义配置、启停临床预警阈值规则，确保高危事件零漏报',
      '员工复查日历自动同步医院阳性回传与企业复查催办任务，完成打卡后实时提升企业随访闭环率',
    ],
    shots: [
      { src: '/brochure-shots/08-alerts.jpg', caption: '危急预警工单处置、规则库与复查日历' },
    ],
    jumpTab: 'alerts',
    jumpLabel: '体验预警与随访中心',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '陈建国',
  },
  {
    page: '20',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 07',
    title: '个性化干预处方打卡与危急血压「运动安全红灯闸」',
    subtitle: '膳食餐盘交换份 + 12 周阶梯运动处方 + 收缩压 ≥ 160 mmHg 强制运动红灯安全拦截',
    highlights: [
      '为轻中度代谢异常员工（如陈惠尔）生成每日热量带、膳食交换份、中医调养与 7 日可执行打卡清单',
      '当高龄父母或员工收缩压 ≥ 160 mmHg（如陈建国 SBP 184）时强制触发运动安全红灯闸，屏蔽高强度运动计划并引导先控压',
      '每日打卡进度与员工端微信小程序双向实时同步，养成可持续的健康生活方式',
    ],
    shots: [
      { src: '/brochure-shots/09-interventions.jpg', caption: '陈惠尔 · 膳食交换份与 12 周运动处方' },
      { src: '/brochure-shots/09b-interventions-gate.jpg', caption: '陈建国 · 危急血压运动安全红灯拦截' },
    ],
    jumpTab: 'prescriptions',
    jumpLabel: '体验处方打卡与安全闸',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '陈建国',
  },
  {
    page: '21',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 08',
    title: 'A4 临床健康报告输出中心与主管医师电子签发',
    subtitle: '所见即所得多页 A4 医疗出版级排版、草稿/签发版本锁控，浏览器一键高精度打印与 PDF 留存',
    highlights: [
      '完整涵盖专属档案封面、核心异常摘要、参考区间标尺表、生活方式联合评估、中医体质辨识与饮食运动处方',
      '支持主管医师电子签发锁定当前版本号，修订自动递增版本并留存完整审计轨迹',
      '无需安装客户端或插件，一键唤起 A4 分页打印与另存 PDF，便于员工线下复诊携带',
    ],
    shots: [
      { src: '/brochure-shots/10-report-studio.jpg', caption: 'A4 多页临床健康报告排版与电子签发中心' },
    ],
    jumpTab: 'report',
    jumpLabel: '体验 A4 报告输出中心',
    allowedRoles: ['institution_admin', 'employee'],
    sampleMemberName: '陈惠尔',
  },
  {
    page: '22',
    perspective: 'employee',
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 09（AI 解读）',
    title: 'DeepSeek AI 专家 1 对 1 体检报告解读（2次/年 · 医师复核签章）',
    subtitle: '服务端安全代理 DeepSeek-Chat 大模型（无密钥内置临床规则引擎无缝兜底），严格管控每人每年 2 次解读配额与医师复核闭环',
    highlights: [
      '自动汇入员工最新异常体检指标、历年趋势与问卷风险画像，支持快捷提问芯片或自由描述症状，一键发起 1 对 1 专属报告深度解读',
      '输出结构化 3 栏临床解读卡：核心结论摘要、逐项指标通俗释义（含建议科室与紧急度）、饮食/运动/作息个性化改善路径与复查路线图',
      '支持医院医师复核签章留痕，解读记录永久回写员工个人电子健康档案，并自动扣减年度 2 次免费服务配额，完美履约甲方核心条款',
    ],
    shots: [
      { src: '/brochure-shots/42-emp-ai-deepseek.png', caption: 'DeepSeek AI 1 对 1 解读工作台与 2次/年配额卡' },
      { src: '/brochure-shots/42b-emp-ai-deepseek-card.png', caption: '3 栏结构化临床解读卡、复查路径与医师签章' },
    ],
    jumpTab: 'ai_interpretation',
    jumpLabel: '体验 DeepSeek AI 1对1解读',
    allowedRoles: ['employee', 'institution_admin'],
    sampleMemberName: '陈惠尔',
  },
  {
    page: '23',
    perspective: 'employee',
    isMiniProgramShowcase: true,
    perspectiveLabel: '个人员工与家庭视角',
    section: '员工与家庭 · 微信小程序',
    title: '员工与家庭端微信小程序 4 大页面真机展示与三端演示账号',
    subtitle: '使用员工账号（emp_chen / emp_wang）登录微信小程序，随时查看本人与父母危急提醒、填问卷与每日打卡',
    highlights: [
      'Tab 01 首页危急拦截 + Tab 02 多代亲友监护：置顶提示父亲 SBP 184 危急警报，一键切换全家 4 人档案且严格隔离心理隐私',
      'Tab 03 移动健康问卷 + Tab 04 打卡与安全闸：微信内完成 CDRS/生活习惯评估，每日打卡同步运动安全红灯拦截',
      '附全套三端演示账号速查：org_admin（医院）、hr_huazhi / ehs_shenjiang / admin_mingyuan（脱敏企业）、emp_chen / emp_wang（员工家庭）',
    ],
    shots: [
      { src: '/brochure-shots/12-mp-home-critical.jpg', caption: 'Tab 01 · 首页危急拦截', mobile: true },
      { src: '/brochure-shots/13-mp-family.jpg', caption: 'Tab 02 · 多代亲友监护', mobile: true },
      { src: '/brochure-shots/38-mp-emp-survey.png', caption: 'Tab 03 · 移动健康问卷', mobile: true },
      { src: '/brochure-shots/14-mp-plan-gate.jpg', caption: 'Tab 04 · 打卡与安全闸', mobile: true },
    ],
    jumpTab: 'miniprogram',
    jumpLabel: '体验员工端微信小程序',
    allowedRoles: ['employee', 'institution_admin'],
    sampleMemberName: '陈建国',
  },
];

interface RoleScenarioCard {
  key: 'hospital' | 'enterprise' | 'employee';
  title: string;
  subtitle: string;
  accounts: string;
  scope: string;
  highlights: string;
  accentBorder: string;
  badgeBg: string;
  badgeText: string;
  targetRole: AccountRole;
  targetTab: BrochureJumpTab;
}

const ROLE_SCENARIOS: RoleScenarioCard[] = [
  {
    key: 'hospital',
    title: '医院 / 体检机构视角（P04–P07）',
    subtitle: '全局总控 · 脱敏治理 · 3 屏小程序',
    accounts: 'org_admin / wanjia123（林正华 · 万佳总院）',
    scope: '跨企业团检运营对比、按企业配置实名/脱敏合规模式、指派/停用负责人、回传阳性发现，并拥有独立 3 Tab 机构小程序',
    highlights: '推荐验收：切换企业脱敏合规模式 → 指派负责人 → 阳性回传 → 机构端小程序',
    accentBorder: 'border-l-[#0F6B4B]',
    badgeBg: 'bg-[#EAF6F0]',
    badgeText: 'text-[#0F6B4B]',
    targetRole: 'institution_admin',
    targetTab: 'institution_console',
  },
  {
    key: 'enterprise',
    title: '企业健康管理端视角（P08–P13）',
    subtitle: '脱敏合规 · 团体报告 · 8项SLA',
    accounts: 'hr_huazhi / huazhi123 · ehs_shenjiang / shenjiang123 · admin_mingyuan（默认脱敏）',
    scope: '强锁定本企业员工数据：阳性穿透与部门热力图、脱敏模式与年度团体报告（1份/年）、8 项 SLA 履约与慢病 4/8 次随访及 4 Tab 小程序',
    highlights: '推荐验收：年度团体报告 A4 打印 → 8 项 SLA 与慢病随访 → 部门热力下钻 → 企业小程序',
    accentBorder: 'border-l-[#244F7A]',
    badgeBg: 'bg-[#EDF4FA]',
    badgeText: 'text-[#244F7A]',
    targetRole: 'enterprise_admin',
    targetTab: 'enterprise_dashboard',
  },
  {
    key: 'employee',
    title: '个人员工与家庭视角（P14–P23）',
    subtitle: 'GBZ188 问卷 · DeepSeek AI · 4 屏小程序',
    accounts: 'emp_chen / emp123（4口之家） · emp_wang / emp123（2人家庭）',
    scope: '仅见本人与所属家庭：健康一页通、亲友 5 维隐私墙、GBZ188 职业暴露问卷与 H5 适老、DeepSeek AI 1 对 1 报告解读（2次/年）与运动安全闸',
    highlights: '推荐验收：DeepSeek AI 1 对 1 解读 → GBZ188 问卷 → 父亲危急拦截 → 员工 4 Tab 小程序',
    accentBorder: 'border-l-[#9E4A16]',
    badgeBg: 'bg-[#FEF5ED]',
    badgeText: 'text-[#9E4A16]',
    targetRole: 'employee',
    targetTab: 'overview',
  },
];

function isValidPdfBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 30000) return false;
  const header = new Uint8Array(buffer, 0, 5);
  return (
    header[0] === 0x25 &&
    header[1] === 0x50 &&
    header[2] === 0x44 &&
    header[3] === 0x46 &&
    header[4] === 0x2d
  );
}

interface ProductBrochureViewProps {
  currentRole: AccountRole;
  members: HealthMember[];
  onJumpToPage: (tab: BrochureJumpTab, memberId?: string) => void;
  onSwitchAccount: () => void;
}

export const ProductBrochureView: React.FC<ProductBrochureViewProps> = ({
  currentRole,
  members,
  onJumpToPage,
  onSwitchAccount,
}) => {
  const [viewMode, setViewMode] = useState<'guided' | 'full_brochure'>('guided');
  const [perspectiveFilter, setPerspectiveFilter] = useState<PerspectiveKey>('all');
  const [activeSlidePage, setActiveSlidePage] = useState<string>('01');
  const embedContainerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [embedScale, setEmbedScale] = useState(0.75);
  const [pdfMeta, setPdfMeta] = useState<{ sizeMb: string; available: boolean } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const filteredSlides = useMemo(() => {
    if (perspectiveFilter === 'all') return BROCHURE_SLIDES;
    if (perspectiveFilter === 'miniprogram') {
      return BROCHURE_SLIDES.filter((s) => s.isMiniProgramShowcase);
    }
    return BROCHURE_SLIDES.filter(
      (s) => s.perspective === perspectiveFilter || s.perspective === 'unified'
    );
  }, [perspectiveFilter]);

  const activeIndex = useMemo(() => {
    const idx = filteredSlides.findIndex((s) => s.page === activeSlidePage);
    return idx >= 0 ? idx : 0;
  }, [filteredSlides, activeSlidePage]);

  const currentSlide = filteredSlides[activeIndex] ?? filteredSlides[0] ?? BROCHURE_SLIDES[0];

  useEffect(() => {
    let active = true;
    fetch('/api/product-brochure/meta', { credentials: 'same-origin', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.sizeMb === 'string') {
          setPdfMeta({ sizeMb: data.sizeMb, available: Boolean(data.available) });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (viewMode !== 'full_brochure') return;
    const el = embedContainerRef.current;
    if (!el) return;

    const updateScale = () => {
      const available = el.clientWidth - 24;
      if (available > 0) {
        setEmbedScale(Math.min(1, Math.max(0.42, available / 1312)));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewMode]);

  function handleSelectPerspective(next: PerspectiveKey) {
    setPerspectiveFilter(next);
    if (next === 'hospital') setActiveSlidePage('04');
    else if (next === 'enterprise') setActiveSlidePage('08');
    else if (next === 'employee') setActiveSlidePage('14');
    else if (next === 'miniprogram') setActiveSlidePage('07');
    else setActiveSlidePage('01');
  }

  async function handleDownloadPdf() {
    if (downloading) return;
    setDownloading(true);
    setDownloadStatus(null);
    try {
      const endpoints = [
        `/api/product-brochure/download?t=${Date.now()}`,
        `/downloads/wanjia-product-brochure-2026.pdf?t=${Date.now()}`,
      ];

      let validBuffer: ArrayBuffer | null = null;
      for (const url of endpoints) {
        try {
          const res = await fetch(url, {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
          });
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          if (isValidPdfBuffer(buf)) {
            validBuffer = buf;
            break;
          }
        } catch {
          // Try next endpoint
        }
      }

      if (!validBuffer) {
        setDownloadStatus({
          type: 'err',
          text: '未能校验到完整 PDF 文件，请切换「原版 23 页全册预览」并点击「浏览器打印 / 另存 PDF」导出。',
        });
        return;
      }

      const blob = new Blob([validBuffer], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = PDF_FILENAME;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);

      const mb = (validBuffer.byteLength / (1024 * 1024)).toFixed(2);
      setDownloadStatus({
        type: 'ok',
        text: `已校验 23 页旗舰版说明书 PDF 完整性并触发本地下载（${mb} MB，共 23 页）。`,
      });
    } finally {
      setDownloading(false);
    }
  }

  function handlePrintBrochure() {
    if (viewMode !== 'full_brochure') {
      setViewMode('full_brochure');
      setTimeout(() => {
        iframeRef.current?.contentWindow?.print();
      }, 750);
    } else {
      iframeRef.current?.contentWindow?.print();
    }
  }

  function resolveMemberIdByName(name?: string): string | undefined {
    if (!name) return undefined;
    return members.find((m) => m.name === name)?.id;
  }

  function getPerspectiveBadgeClass(p: BrochureSlideMeta['perspective']): string {
    if (p === 'hospital') return 'bg-[#EAF6F0] text-[#0F6B4B] border border-[#C5E2D4]';
    if (p === 'enterprise') return 'bg-[#EDF4FA] text-[#244F7A] border border-[#C4D8EC]';
    if (p === 'employee') return 'bg-[#FEF5ED] text-[#9E4A16] border border-[#F2D2B6]';
    return 'bg-[#EEF2F0] text-[#3A4B42] border border-[#CFDAD4]';
  }

  const canJumpDirectly = Boolean(
    currentSlide.jumpTab &&
      (!currentSlide.allowedRoles || currentSlide.allowedRoles.includes(currentRole))
  );

  return (
    <div className="space-y-6">
      {/* Executive Header & Perspective Filter */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F6B4B] tracking-wide">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>厂商级产品说明白皮书 · 2026 三端旗舰完整版</span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-[26px] font-semibold text-[#14211B] tracking-tight leading-snug">
              万佳健康管理平台 · 三视角产品说明书（23 页完整实机版）
            </h1>
            <p className="text-sm text-[#4A5850] leading-relaxed">
              完整整合六大核心优势与竞品对比、医院 / 体检机构全局总控与企业脱敏合规治理、企业阳性穿透、年度团体健康分析报告（1份/年）、8 项合同 SLA 履约与慢病 4/8 次随访、GBZ188 职业暴露问卷、<strong>DeepSeek AI 专家 1 对 1 体检报告解读（2次/年）</strong>以及<strong>三端微信小程序 11 张真机 + H5 适老双屏</strong>，全部无裁切铺满页面。
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-[#5B6A62]">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#0F6B4B]" aria-hidden="true" />
                23 页满版白皮书（16:9 零白边）
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#0F6B4B]" aria-hidden="true" />
                30 张无裁切实机 + 三端小程序 11 屏
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-[#0F6B4B]" aria-hidden="true" />
                医院端 4 页 · 企业端 6 页 · 员工家庭端 10 页
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F6B4B]" aria-hidden="true" />
                {pdfMeta ? `PDF 约 ${pdfMeta.sizeMb} MB · 咨询：0431-8056-2700` : '咨询：0431-8056-2700'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#0F6B4B] text-white rounded-md hover:bg-[#0C5139] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
            >
              {downloading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{downloading ? '正在校验并下载 PDF...' : '下载 23 页旗舰说明书 PDF'}</span>
            </button>

            <div className="inline-flex border border-[#C5D0CA] rounded-md overflow-hidden bg-[#F6F9F7]">
              <button
                type="button"
                onClick={() => setViewMode('guided')}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'guided'
                    ? 'bg-white text-[#0F6B4B] font-semibold'
                    : 'text-[#4A5850] hover:text-[#14211B]'
                }`}
              >
                按视角逐页导览
              </button>
              <button
                type="button"
                onClick={() => setViewMode('full_brochure')}
                className={`px-3.5 py-1.5 text-xs font-medium border-l border-[#C5D0CA] transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'full_brochure'
                    ? 'bg-white text-[#0F6B4B] font-semibold'
                    : 'text-[#4A5850] hover:text-[#14211B]'
                }`}
              >
                原版 23 页全册预览
              </button>
            </div>
          </div>
        </div>

        {/* Perspective + Mini Program Filter Bar */}
        {viewMode === 'guided' && (
          <div className="pt-4 border-t border-[#EDF2EF] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#5B6A62] mr-1">视角筛选：</span>
              <button
                type="button"
                onClick={() => handleSelectPerspective('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  perspectiveFilter === 'all'
                    ? 'bg-[#14211B] text-white border-[#14211B]'
                    : 'bg-white text-[#33433A] border-[#DDE5E0] hover:bg-[#F6F9F7]'
                }`}
              >
                全部完整版（23 页）
              </button>
              <button
                type="button"
                onClick={() => handleSelectPerspective('hospital')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  perspectiveFilter === 'hospital'
                    ? 'bg-[#0F6B4B] text-white border-[#0F6B4B]'
                    : 'bg-white text-[#0F6B4B] border-[#C5E2D4] hover:bg-[#EAF6F0]'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
                医院 / 体检机构视角
              </button>
              <button
                type="button"
                onClick={() => handleSelectPerspective('enterprise')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  perspectiveFilter === 'enterprise'
                    ? 'bg-[#244F7A] text-white border-[#244F7A]'
                    : 'bg-white text-[#244F7A] border-[#C4D8EC] hover:bg-[#EDF4FA]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                企业健康管理端视角
              </button>
              <button
                type="button"
                onClick={() => handleSelectPerspective('employee')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  perspectiveFilter === 'employee'
                    ? 'bg-[#9E4A16] text-white border-[#9E4A16]'
                    : 'bg-white text-[#9E4A16] border-[#F2D2B6] hover:bg-[#FEF5ED]'
                }`}
              >
                <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
                个人员工与家庭视角
              </button>
              <button
                type="button"
                onClick={() => handleSelectPerspective('miniprogram')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  perspectiveFilter === 'miniprogram'
                    ? 'bg-[#0C5139] text-white border-[#0C5139]'
                    : 'bg-white text-[#0C5139] border-[#B8DFCE] hover:bg-[#EAF6F0]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                微信小程序 / H5 真机合集
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrintBrochure}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#33433A] hover:text-[#0F6B4B] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>打印 / 浏览器另存 PDF</span>
            </button>
          </div>
        )}

        {downloadStatus && (
          <div
            role="status"
            className={`px-4 py-2.5 rounded-md text-xs font-medium flex items-center gap-2 ${
              downloadStatus.type === 'ok'
                ? 'bg-[#EAF6F0] text-[#0F6B4B] border border-[#B8E5D0]'
                : 'bg-[#FEF2F2] text-[#A11D2B] border border-[#FECACA]'
            }`}
          >
            {downloadStatus.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{downloadStatus.text}</span>
          </div>
        )}
      </section>

      {/* Mode 1: Interactive 20-Page Guided Viewer */}
      {viewMode === 'guided' && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Directory */}
          <div className="xl:col-span-4 bg-white border border-[#DDE5E0] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DDE5E0] bg-[#F6F9F7] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#14211B]">
                说明书目录（当前 {filteredSlides.length} 页）
              </span>
              <span className="text-[11px] text-[#5B6A62] num-tabular">
                第 {currentSlide.page} / 23 页
              </span>
            </div>
            <div className="divide-y divide-[#EDF2EF] max-h-[660px] overflow-y-auto">
              {filteredSlides.map((slide) => {
                const isSelected = slide.page === currentSlide.page;
                return (
                  <button
                    key={slide.page}
                    type="button"
                    onClick={() => setActiveSlidePage(slide.page)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EAF6F0] border-l-3 border-l-[#0F6B4B]'
                        : 'hover:bg-[#F6F9F7] border-l-3 border-l-transparent'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold num-tabular mt-0.5 shrink-0 ${
                        isSelected ? 'text-[#0F6B4B]' : 'text-[#7A8A81]'
                      }`}
                    >
                      P{slide.page}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${getPerspectiveBadgeClass(
                            slide.perspective
                          )}`}
                        >
                          {slide.perspectiveLabel}
                        </span>
                        <span className="text-[11px] text-[#5B6A62]">{slide.section}</span>
                      </div>
                      <div
                        className={`text-xs sm:text-[13px] leading-snug mt-1 ${
                          isSelected ? 'font-semibold text-[#0F6B4B]' : 'font-medium text-[#14211B]'
                        }`}
                      >
                        {slide.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Active Slide Detail */}
          <div className="xl:col-span-8 bg-white border border-[#DDE5E0] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE5E0] bg-[#F6F9F7] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-[#0F6B4B] bg-[#EAF6F0] px-2 py-0.5 rounded num-tabular">
                  PAGE {currentSlide.page}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded ${getPerspectiveBadgeClass(
                    currentSlide.perspective
                  )}`}
                >
                  {currentSlide.perspectiveLabel}
                </span>
                <span className="text-xs text-[#5B6A62] hidden sm:inline">{currentSlide.section}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => {
                    const prev = filteredSlides[activeIndex - 1];
                    if (prev) setActiveSlidePage(prev.page);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#C5D0CA] rounded bg-white text-[#14211B] disabled:opacity-40 hover:bg-[#F6F9F7] cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>上一页</span>
                </button>
                <button
                  type="button"
                  disabled={activeIndex === filteredSlides.length - 1}
                  onClick={() => {
                    const next = filteredSlides[activeIndex + 1];
                    if (next) setActiveSlidePage(next.page);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#C5D0CA] rounded bg-white text-[#14211B] disabled:opacity-40 hover:bg-[#F6F9F7] cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>下一页</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <h2 className="font-editorial text-xl font-semibold text-[#14211B] leading-snug">
                    {currentSlide.title}
                  </h2>
                  <p className="text-sm text-[#4A5850] leading-relaxed">{currentSlide.subtitle}</p>
                </div>

                {currentSlide.jumpTab && (
                  <button
                    type="button"
                    onClick={() => {
                      if (canJumpDirectly) {
                        onJumpToPage(
                          currentSlide.jumpTab!,
                          resolveMemberIdByName(currentSlide.sampleMemberName)
                        );
                      } else {
                        onSwitchAccount();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F6B4B] bg-[#EAF6F0] border border-[#B8E5D0] rounded-md hover:bg-[#D9EFE4] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {canJumpDirectly
                        ? currentSlide.jumpLabel || '实机体验此页面'
                        : `切换至${currentSlide.perspectiveLabel}体验`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="bg-[#F6F9F7] border border-[#DDE5E0] rounded-lg p-4">
                <div
                  className={`grid gap-4 items-start ${
                    currentSlide.shots.length === 1
                      ? 'grid-cols-1'
                      : currentSlide.shots.length === 2
                      ? 'grid-cols-1 md:grid-cols-2'
                      : currentSlide.shots.length === 3
                      ? 'grid-cols-1 sm:grid-cols-3'
                      : 'grid-cols-2 lg:grid-cols-4'
                  }`}
                >
                  {currentSlide.shots.map((shot) => (
                    <figure
                      key={shot.src}
                      className="bg-white border border-[#DDE5E0] rounded-md overflow-hidden flex flex-col"
                    >
                      <div className="bg-[#F6F9F7] flex items-center justify-center p-2">
                        <img
                          src={shot.src}
                          alt={shot.caption}
                          loading="lazy"
                          className={`block object-contain rounded-xs ${
                            shot.mobile ? 'max-h-[360px] w-auto' : 'w-full max-h-[420px]'
                          }`}
                        />
                      </div>
                      <figcaption className="px-3 py-2 text-xs text-[#4A5850] border-t border-[#EDF2EF] bg-white flex items-center justify-between gap-2">
                        <span className="truncate">{shot.caption}</span>
                        <span className="text-[11px] text-[#7A8A81] shrink-0">
                          {shot.mobile ? '真机截屏' : '完整实机'}
                        </span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#5B6A62]">本页核心功能与验收要点</div>
                <ul className="space-y-2">
                  {currentSlide.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-[#24332B] leading-relaxed"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-[#0F6B4B] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Mode 2: Full 23-Page Printable Layout Preview */}
      {viewMode === 'full_brochure' && (
        <section className="bg-white border border-[#DDE5E0] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDE5E0] bg-[#F6F9F7] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#14211B] font-semibold">
              <Eye className="w-4 h-4 text-[#0F6B4B]" aria-hidden="true" />
              <span>原版 23 页 16:9 三视角旗舰产品说明书全册预览（与下载 PDF 排版 1:1 满版一致，零白边无裁切）</span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handlePrintBrochure}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#33433A] hover:text-[#0F6B4B] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>浏览器打印 / 另存 PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6B4B] hover:underline cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>下载高清 PDF 文件</span>
              </button>
            </div>
          </div>
          <div
            ref={embedContainerRef}
            className="bg-[#DCE4DF] p-3 overflow-y-auto overflow-x-hidden"
            style={{ height: '740px' }}
          >
            <div
              className="mx-auto origin-top"
              style={{
                width: `${Math.round(1312 * embedScale)}px`,
                height: `${Math.round(17160 * embedScale)}px`,
              }}
            >
              <iframe
                ref={iframeRef}
                src="/brochure/product-brochure.html"
                title="万佳健康管理平台23页旗舰产品说明书全册预览"
                className="border-0 bg-transparent block origin-top-left"
                style={{
                  width: '1312px',
                  height: '17160px',
                  transform: `scale(${embedScale})`,
                }}
              />
            </div>
          </div>
        </section>
      )}

      {/* Bottom Three-Perspective Quick Scenario Cards */}
      <section className="bg-white border border-[#DDE5E0] rounded-lg p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#14211B] inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0F6B4B]" aria-hidden="true" />
              <span>说明书配套三视角实机演示账号 · 一键切入体验</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#5B6A62] mt-0.5">
              本说明书全部 23 页截图均取自运行中的系统，使用以下三类账号即可在同一套 Web 与微信小程序中体验对应视角。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {ROLE_SCENARIOS.map((item) => {
            const canDirect =
              currentRole === 'institution_admin' || currentRole === item.targetRole;
            return (
              <div
                key={item.key}
                className={`bg-[#F6F9F7] border border-[#DDE5E0] border-l-4 ${item.accentBorder} rounded-md p-4 flex flex-col justify-between gap-3`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#14211B]">{item.title}</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded ${item.badgeBg} ${item.badgeText}`}
                    >
                      {item.subtitle}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#33433A] bg-white border border-[#E2EAE5] rounded px-2.5 py-1.5">
                    {item.accounts}
                  </div>
                  <p className="text-xs text-[#33433A] leading-relaxed">{item.scope}</p>
                  <p className="text-[11px] text-[#5B6A62] leading-relaxed">{item.highlights}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E4ECE7]">
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('guided');
                      handleSelectPerspective(item.key);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-medium text-[#4A5850] hover:text-[#14211B] cursor-pointer"
                  >
                    定位该视角章节
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (canDirect) {
                        onJumpToPage(item.targetTab);
                      } else {
                        onSwitchAccount();
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6B4B] hover:underline cursor-pointer"
                  >
                    <span>{canDirect ? '直接进入工作台' : '切换账号体验'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
