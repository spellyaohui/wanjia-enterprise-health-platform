/**
 * 微信小程序本地离线模拟数据（数据结构与 Node.js 共享后端 /api/health-state 保持完全一致）
 * 当未配置正式 HTTPS 域名或处于离线体验模式时自动启用
 */
function createMockHealthState() {
  return {
    org: {
      name: '万佳健康管理中心（小程序模拟库）',
      consultPhone: '0431-8056-2700',
    },
    members: [
      {
        id: 'mem-chen-huier',
        archiveNo: '100012',
        name: '陈惠尔',
        sex: 'M',
        age: 41,
        relationToPrimary: '本人（家庭主档案）',
        examDate: '2026-11-18',
        preferredLargeFont: false,
        indicators: [
          { code: 'FPG', name: '空腹血糖', unit: 'mmol/L', value: 6.8, status: 'abnormal', ref: { low: 3.9, high: 6.1 } },
          { code: 'SBP', name: '收缩压', unit: 'mmHg', value: 146, status: 'abnormal', ref: { low: 90, high: 139 } },
          { code: 'DBP', name: '舒张压', unit: 'mmHg', value: 92, status: 'abnormal', ref: { low: 60, high: 89 } },
          { code: 'BMI', name: '体重指数 (BMI)', unit: 'kg/m²', value: 27.4, status: 'abnormal', ref: { low: 18.5, high: 23.9 } },
        ],
        exercisePrescription: {
          eligible: true,
          currentWeek: 3,
          weeklyMinutesTarget: 150,
        },
        weeklyTasks: [
          { id: 'wt-1', goalTitle: '餐后 30 分钟快走 20 分钟', actionText: '每日晚餐后完成中等强度步行', days: [true, true, false, true, false, false, false] },
          { id: 'wt-2', goalTitle: '低钠饮食控盐 ≤5g', actionText: '减少外卖酱料与腌制品摄入', days: [true, true, true, false, false, false, false] },
        ],
        questionnaireHistory: [
          {
            id: 'qsub-mock-1',
            submittedAt: '2026-11-20 09:40',
            assessment: {
              cdrs: { score: 37, isHighRisk: true, levelLabel: '极高风险（需立即筛查）' },
              cardiometabolic: { stratumLabel: '高危' },
              interventions: [
                { title: '启动糖尿病高危两步法精准筛查（OGTT + HbA1c）', targetDept: '内分泌科' },
                { title: 'DASH 得舒低钠饮食与餐盘重构', targetDept: '营养科' },
              ],
            },
          },
        ],
      },
      {
        id: 'mem-chen-jianguo',
        archiveNo: '100018',
        name: '陈建国',
        sex: 'M',
        age: 68,
        relationToPrimary: '父亲',
        examDate: '2026-12-02',
        preferredLargeFont: true,
        indicators: [
          { code: 'SBP', name: '收缩压', unit: 'mmHg', value: 184, status: 'critical', ref: { low: 90, high: 139 } },
          { code: 'DBP', name: '舒张压', unit: 'mmHg', value: 104, status: 'abnormal', ref: { low: 60, high: 89 } },
          { code: 'FPG', name: '空腹血糖', unit: 'mmol/L', value: 8.4, status: 'abnormal', ref: { low: 3.9, high: 6.1 } },
        ],
        exercisePrescription: {
          eligible: false,
          blockReason: '当前收缩压 184 mmHg 显著升高（≥160 mmHg），未通过运动前心血管安全筛查。',
          currentWeek: 1,
          weeklyMinutesTarget: 0,
        },
        weeklyTasks: [
          { id: 'wt-jg-1', goalTitle: '早晚静坐测压并记录', actionText: '早 7:00 与晚 20:00 各静坐 5 分钟测量血压', days: [true, true, true, true, false, false, false] },
        ],
        questionnaireHistory: [],
      },
      {
        id: 'mem-lin-wanqing',
        archiveNo: '100021',
        name: '林婉清',
        sex: 'F',
        age: 39,
        relationToPrimary: '配偶',
        examDate: '2026-11-18',
        preferredLargeFont: false,
        indicators: [
          { code: 'SBP', name: '收缩压', unit: 'mmHg', value: 114, status: 'normal', ref: { low: 90, high: 139 } },
          { code: 'FPG', name: '空腹血糖', unit: 'mmol/L', value: 4.9, status: 'normal', ref: { low: 3.9, high: 6.1 } },
          { code: 'BMI', name: '体重指数 (BMI)', unit: 'kg/m²', value: 21.2, status: 'normal', ref: { low: 18.5, high: 23.9 } },
        ],
        exercisePrescription: {
          eligible: true,
          currentWeek: 6,
          weeklyMinutesTarget: 150,
        },
        weeklyTasks: [
          { id: 'wt-lwq-1', goalTitle: '保持规律有氧与深色蔬果', actionText: '每周 4 次瑜伽或慢跑 35 分钟', days: [true, false, true, true, false, true, false] },
        ],
        questionnaireHistory: [],
      },
    ],
    alerts: [
      {
        id: 'alert-mock-bp',
        memberId: 'mem-chen-jianguo',
        memberName: '陈建国',
        indicatorCode: 'SBP',
        indicatorName: '收缩压',
        valueText: '184 mmHg',
        severity: 'critical',
        status: 'pending',
        recommendedAction: '请于 24 小时内联系心血管内科调整降压方案，并通知紧急照护亲友。',
      },
    ],
    rechecks: [
      { id: 'rc-m-1', memberId: 'mem-chen-huier', timeframe: '1周', dueDate: '2026-12-10', item: '连续 7 日家庭血压汇总复诊', dept: '心血管内科', status: 'pending' },
      { id: 'rc-m-2', memberId: 'mem-chen-jianguo', timeframe: '1周', dueDate: '2026-12-06', item: '高血压危急值心内科急诊/门诊复评', dept: '心血管内科', status: 'pending' },
    ],
  };
}

module.exports = {
  createMockHealthState,
};
