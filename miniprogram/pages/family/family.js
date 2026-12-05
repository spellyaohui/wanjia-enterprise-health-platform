const api = require('../../utils/api');

Page({
  data: {
    members: [],
  },

  onShow() {
    api.fetchHealthState().then(({ state }) => {
      const members = state.members.map((m) => {
        const sbp = (m.indicators || []).find((i) => i.code === 'SBP');
        const fpg = (m.indicators || []).find((i) => i.code === 'FPG');
        const hasCritical = (m.indicators || []).some((i) => i.status === 'critical');
        return {
          ...m,
          relationShort: (m.relationToPrimary || '').split('（')[0],
          hasCritical,
          summaryLine: `最近体检 ${m.examDate}${sbp ? ` · 收缩压 ${sbp.value} mmHg` : ''}${fpg ? ` · 血糖 ${fpg.value} mmol/L` : ''}`,
        };
      });
      this.setData({ members });
    });
  },

  onSwitchToMember(e) {
    const id = e.currentTarget.dataset.id;
    const app = getApp();
    app.globalData.activeMemberId = id;
    wx.setStorageSync('hk_active_member_id', id);
    wx.switchTab({ url: '/pages/home/home' });
  },
});
