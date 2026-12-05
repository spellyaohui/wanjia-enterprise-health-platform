const api = require('../../utils/api');

Page({
  data: {
    memberId: '',
    memberName: '',
    exerciseEligible: true,
    exerciseBlockReason: '',
    weeklyTasks: [],
    rechecks: [],
    weekLabels: ['一', '二', '三', '四', '五', '六', '日'],
  },

  onShow() {
    this.loadPlan();
  },

  loadPlan() {
    const app = getApp();
    api.fetchHealthState().then(({ state }) => {
      const m =
        state.members.find((x) => x.id === app.globalData.activeMemberId) || state.members[0];
      const rechecks = (state.rechecks || []).filter((r) => r.memberId === m.id);
      this.setData({
        memberId: m.id,
        memberName: m.name,
        exerciseEligible: m.exercisePrescription ? m.exercisePrescription.eligible : true,
        exerciseBlockReason: (m.exercisePrescription && m.exercisePrescription.blockReason) || '',
        weeklyTasks: m.weeklyTasks || [],
        rechecks,
      });
    });
  },

  onToggleDay(e) {
    const { taskid, day } = e.currentTarget.dataset;
    api.toggleWeeklyTaskDay(this.data.memberId, taskid, Number(day)).then(({ source }) => {
      wx.showToast({
        title: source === 'live' ? '打卡已同步后端' : '模拟打卡已更新',
        icon: 'success',
      });
      this.loadPlan();
    });
  },
});
