import type { HealthMember } from '../src/types/health';
import type {
  EnterpriseEmployee,
  InterpretationSection,
} from '../src/types/enterprise';
import { evaluateExerciseSafety, evaluateIndicatorStatus } from '../src/core/healthEngine';

function getStatus(ind: HealthMember['indicators'][number]) {
  return evaluateIndicatorStatus(ind.code, ind.value, ind.ref, ind.needsReview).status;
}

function formatRefRange(ind: HealthMember['indicators'][number]): string {
  const low = ind.ref.low !== null ? String(ind.ref.low) : '—';
  const high = ind.ref.high !== null ? String(ind.ref.high) : '—';
  return `${low}–${high}`;
}

export interface DeepSeekInterpretationInput {
  member: HealthMember;
  employee?: EnterpriseEmployee;
  focusQuestion?: string;
}

export interface DeepSeekInterpretationOutput {
  engineLabel: string;
  modelUsed: string;
  executiveSummary: string;
  sections: InterpretationSection[];
  followUpAdvice: string;
  usedLiveApi: boolean;
}

function isAllowedDeepSeekBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    // Block loopback, link-local, and private network hosts
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function buildClinicalContextText(input: DeepSeekInterpretationInput): string {
  const { member, employee, focusQuestion } = input;
  const abnormalLines = member.indicators
    .map((ind) => {
      const status = getStatus(ind);
      return `- ${ind.name} (${ind.code}): ${ind.value ?? '—'} ${ind.unit} [参考 ${formatRefRange(ind)}, 状态: ${status}]`;
    })
    .join('\n');

  const findingsLines =
    employee && employee.findings.length > 0
      ? employee.findings
          .map(
            (f) =>
              `- ${f.name} (${f.severity}): ${f.detail}${f.metricText ? ` (${f.metricText})` : ''}，建议复查科室：${f.recheckDept}`
          )
          .join('\n')
      : member.positiveHighlights.map((h) => `- ${h}`).join('\n') || '- 无明显异常阳性发现';

  const latestSurvey = member.questionnaireHistory?.[0];
  const occNote = latestSurvey?.assessment.occupationalHealth
    ? `职业暴露等级：${latestSurvey.assessment.occupationalHealth.level}（${latestSurvey.assessment.occupationalHealth.exposureLabels.join('、') || '无特殊暴露'}），工作时长：${latestSurvey.assessment.occupationalHealth.workHoursLabel}`
    : employee
      ? `岗位类型：${employee.workType}（${employee.departmentName}）`
      : '未填报职业暴露信息';

  return [
    `受检者基本画像：${member.name}，${member.sex === 'M' ? '男' : '女'}，${member.age}岁，${member.enterpriseName ? `${member.enterpriseName} / ${member.departmentName || ''}` : '个人家庭档案'}。`,
    `既往病史：${member.medicalHistory.join('、') || '无明确慢病史'}。`,
    `职业与生活背景：${occNote}。`,
    `核心检验/体格指标：\n${abnormalLines}`,
    `体检阳性发现：\n${findingsLines}`,
    `受检者重点提问：${focusQuestion?.trim() || '请帮我通俗解读本次体检核心异常指标、潜在风险关联，以及未来 90 天具体该怎么吃、怎么动、什么时候复查。'}`,
  ].join('\n\n');
}

function buildDeterministicFallback(
  input: DeepSeekInterpretationInput,
  fallbackReason?: string
): DeepSeekInterpretationOutput {
  const { member, employee, focusQuestion } = input;
  const criticalInds = member.indicators.filter((i) => getStatus(i) === 'critical');
  const abnormalInds = member.indicators.filter((i) => getStatus(i) === 'abnormal');
  const attentionInds = member.indicators.filter((i) => getStatus(i) === 'attention');
  const safetyEval = evaluateExerciseSafety(member.indicators, member.exercisePrescription);
  const findings = employee?.findings || [];
  const latestSurvey = member.questionnaireHistory?.[0];
  const occ = latestSurvey?.assessment.occupationalHealth;

  const urgentLead =
    criticalInds.length > 0
      ? `存在 ${criticalInds.length} 项危急预警指标（${criticalInds.map((i) => `${i.name} ${i.value}${i.unit}`).join('、')}），请优先于 24–48 小时内线下专科复诊。`
      : abnormalInds.length > 0
        ? `本次共监测到 ${abnormalInds.length} 项异常指标（${abnormalInds.slice(0, 3).map((i) => `${i.name} ${i.value}${i.unit}`).join('、')}）与 ${attentionInds.length} 项关注指标，整体处于可逆转、可干预的关键窗口期。`
        : `本次核心量化指标整体平稳，仅有 ${attentionInds.length} 项轻度波动，建议以生活方式巩固与年度定期复评为主。`;

  const questionReply = focusQuestion?.trim()
    ? `针对您重点咨询的「${focusQuestion.trim()}」：建议先结合复查确认基线趋势，再按“饮食减负 → 安全运动 → 定期复评”阶梯推进，切勿自行随意停药或盲目开展高强度训练。`
    : '建议优先聚焦排名前 2 位的可逆代谢/心血管风险因子，通过 12 周持续习惯微调实现指标回落。';

  const executiveSummary = `${member.name}您好，万佳医院健康管理中心 AI 报告解读已完成。${urgentLead}${questionReply}`;

  const indicatorPoints: string[] = [];
  for (const ind of [...criticalInds, ...abnormalInds, ...attentionInds].slice(0, 4)) {
    const status = getStatus(ind);
    const statusCn = status === 'critical' ? '危急' : status === 'abnormal' ? '异常' : '边界关注';
    indicatorPoints.push(
      `【${ind.name} · ${statusCn}】当前 ${ind.value ?? '—'} ${ind.unit}（参考区间 ${formatRefRange(ind)} ${ind.unit}）。提示该系统负荷偏高，建议结合连续 2 周居家自测记录或 1–3 个月专科复检确认波动趋势。`
    );
  }
  if (findings.length > 0) {
    for (const f of findings.slice(0, 2)) {
      indicatorPoints.push(
        `【体检阳性 · ${f.name}】${f.detail}${f.metricText ? `（${f.metricText}）` : ''}，建议按计划于 ${f.recheckTimeframe} 内前往「${f.recheckDept}」完成针对性复查。`
      );
    }
  }
  if (indicatorPoints.length === 0) {
    indicatorPoints.push(
      '本次血糖、血压、血脂及肝肾核心指标均位于临床理想区间，继续保持均衡饮食与规律运动即可。'
    );
  }

  const synergyPoints: string[] = [
    `综合代谢/心血管风险协同：${
      abnormalInds.length >= 2
        ? '多项指标呈“代谢综合征”聚集特征，控制腹围与餐后血糖峰值往往可同步带动血脂、尿酸与脂肪肝改善。'
        : '目前风险因子相对单一，聚焦单一靶点干预即可获得显著收益。'
    }`,
    occ
      ? `岗位职业暴露关联（${occ.level}）：您存在「${occ.exposureLabels.join('、') || '常规办公负荷'}」（${occ.workHoursLabel}），${occ.synergyAdvice}`
      : `职场作息与岗位关联：${employee ? `结合「${employee.departmentName} · ${employee.workType}」常见久坐与脑力高压特征，` : ''}建议每连续工作 50 分钟起身拉伸 3–5 分钟，避免夜宵与久坐叠加诱发代谢紊乱。`,
    safetyEval.eligible
      ? `运动安全评估已通过：可按每周 ≥150 分钟中等强度有氧 + 每周 2 次抗阻训练循序渐进执行。`
      : `【安全红灯闸提醒】${safetyEval.blockReason || '当前血压偏高，暂缓中高强度运动，待专科控压平稳后再重启运动处方。'}`,
  ];

  const actionPoints: string[] = [
    `膳食调整（目标热量 ${member.dietPrescription.kcalBand[0]}–${member.dietPrescription.kcalBand[1]} kcal/日）：优先执行「${member.dietPrescription.variant}」，增加深色蔬菜与全谷物占比至 1/3 以上，每日食盐严格控制在 5g 以内。`,
    `日常监测节奏：每周固定记录 2–3 次早晚居家血压/空腹指标并通过微信小程序同步，系统自动完成 5 层质控与趋势追踪。`,
    `90 天阶段目标：聚焦「${member.weeklyTasks[0]?.goalTitle || '核心代谢改善'}」完成每周打卡 ≥5 天，3 个月后参与年度/阶段复评以验证风险降级成效。`,
  ];

  const primaryDept =
    findings[0]?.recheckDept ||
    (criticalInds.length > 0 ? '心血管内科 / 急诊评估' : '万佳医院健康管理中心慢病门诊');
  const followUpAdvice =
    criticalInds.length > 0
      ? `请务必于 24–48 小时内前往「${primaryDept}」复核危急指标；本次解读已自动同步至您的个人电子健康档案与万佳医师工作站，如需进一步人工答疑，可由主管医师进行二次复核或电话随访。`
      : `建议于 1–3 个月内前往「${primaryDept}」复查关键异常项；本年度剩余 1 对 1 报告解读额度可在下次复查出报告后使用，形成“初评 → 干预 → 复评”完整闭环。`;

  return {
    engineLabel: fallbackReason
      ? `DeepSeek AI 临床结构化引擎（${fallbackReason}）`
      : 'DeepSeek AI 临床结构化引擎（配置 DEEPSEEK_API_KEY 后直连实时大模型）',
    modelUsed: process.env.DEEPSEEK_MODEL || 'deepseek-chat (structured-fallback)',
    executiveSummary,
    sections: [
      { title: '一、核心异常指标与阳性发现逐项解读', points: indicatorPoints },
      { title: '二、风险因子与岗位职业暴露关联分析', points: synergyPoints },
      { title: '三、一人一策 · 未来 90 天可执行行动清单', points: actionPoints },
    ],
    followUpAdvice,
    usedLiveApi: false,
  };
}

export async function generateDeepSeekInterpretation(
  input: DeepSeekInterpretationInput
): Promise<DeepSeekInterpretationOutput> {
  const apiKey = (process.env.DEEPSEEK_API_KEY || '').trim();
  const baseUrlRaw = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').trim();
  const model = (process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();

  if (!apiKey || apiKey === 'MY_DEEPSEEK_API_KEY') {
    return buildDeterministicFallback(input);
  }

  const safeOrigin = isAllowedDeepSeekBaseUrl(baseUrlRaw);
  if (!safeOrigin) {
    return buildDeterministicFallback(input, '已拦截非 HTTPS 或非法推理域名');
  }

  const contextText = buildClinicalContextText(input);
  const systemPrompt = [
    '你是万佳医院健康管理中心的首席健康管理专家，正在为企业员工提供“年度 1 对 1 体检报告深度解读”。',
    '要求：',
    '1. 严谨遵循中国最新慢病防治与体检检后管理指南，不做替代急诊/确诊处方药剂量的承诺，危急值必须明确提示尽快线下就医。',
    '2. 语言通俗温和、条理清晰，必须结合受检者的具体体检数值、阳性发现、职业暴露与提问作针对性回答。',
    '3. 严格返回合法 JSON 对象，结构必须为：',
    '{"executiveSummary":"120字以内总体结论","sections":[{"title":"一、核心指标逐项解读","points":["..."]},{"title":"二、风险因子与职业生活关联","points":["..."]},{"title":"三、90天一人一策行动建议","points":["..."]}],"followUpAdvice":"复查科室、时间窗与就医/随访提醒"}',
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(`${safeOrigin}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 1400,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: contextText },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return buildDeterministicFallback(input, `DeepSeek 服务暂不可用 HTTP ${response.status}，已自动降级`);
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return buildDeterministicFallback(input, '模型返回为空，已自动降级');
    }

    const parsed = JSON.parse(content) as {
      executiveSummary?: unknown;
      sections?: unknown;
      followUpAdvice?: unknown;
    };

    const executiveSummary =
      typeof parsed.executiveSummary === 'string' && parsed.executiveSummary.trim()
        ? parsed.executiveSummary.trim().slice(0, 600)
        : '';
    const followUpAdvice =
      typeof parsed.followUpAdvice === 'string' && parsed.followUpAdvice.trim()
        ? parsed.followUpAdvice.trim().slice(0, 500)
        : '';
    const sections: InterpretationSection[] = Array.isArray(parsed.sections)
      ? parsed.sections
          .map((s: unknown) => {
            if (!s || typeof s !== 'object') return null;
            const obj = s as { title?: unknown; points?: unknown };
            const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 80) : '';
            const points = Array.isArray(obj.points)
              ? obj.points
                  .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
                  .map((p) => p.trim().slice(0, 400))
                  .slice(0, 6)
              : [];
            return title && points.length > 0 ? { title, points } : null;
          })
          .filter((x): x is InterpretationSection => x !== null)
          .slice(0, 5)
      : [];

    if (!executiveSummary || sections.length === 0) {
      return buildDeterministicFallback(input, '模型格式异常，已自动降级');
    }

    return {
      engineLabel: `DeepSeek 实时大模型 (${model})`,
      modelUsed: model,
      executiveSummary,
      sections,
      followUpAdvice:
        followUpAdvice || '建议按体检复查计划于 1–3 个月内完成专科复查，并持续在小程序记录居家指标。',
      usedLiveApi: true,
    };
  } catch {
    return buildDeterministicFallback(input, '网络超时或连接受限，已自动启用临床结构化兜底');
  } finally {
    clearTimeout(timer);
  }
}
