const api = require('../../utils/api');

Page({
  data: {
    dataSource: 'mock',
    useMockOnly: false,
    members: [],
    activeMember: null,
    criticalAlert: null,
    quickSbp: '132',
  },

  onShow() {
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },

  loadData() {
    const app = getApp();
    return api.fetchHealthState().then(({ state, source }) => {
      app.globalData.healthState = state;
      const members = state.members.map((m) => ({
        ...m,
        relationShort: (m.relationToPrimary || '').split('（')[0],
      }));
      const activeMember =
        members.find((m) => m.id === app.globalData.activeMemberId) || members[0];
      const criticalAlert = (state.alerts || []).find(
        (a) =>
          a.memberId === activeMember.id &&
          a.severity === 'critical' &&
          a.status !== 'resolved' &&
          a.indicatorCode !== 'PHQ9'
      );

      this.setData({
        dataSource: source,
        useMockOnly: app.globalData.useMockOnly,
        members,
        activeMember,
        criticalAlert: criticalAlert || null,
      });
    });
  },

  onToggleMockMode() {
    const app = getApp();
    app.globalData.useMockOnly = !app.globalData.useMockOnly;
    this.loadData();
  },

  onSelectMember(e) {
    const id = e.currentTarget.dataset.id;
    const app = getApp();
    app.globalData.activeMemberId = id;
    wx.setStorageSync('hk_active_member_id', id);
    this.loadData();
  },

  onInputSbp(e) {
    this.setData({ quickSbp: e.detail.value });
  },

  onSubmitSbp() {
    const val = Number(this.data.quickSbp);
    if (!Number.isFinite(val) || val < 60 || val > 260) {
      wx.showToast({ title: '请输入合理收缩压', icon: 'none' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    api
      .recordMeasurement(this.data.activeMember.id, {
        code: 'SBP',
        value: val,
        date: today,
        source: '微信小程序快录',
        method: '家用电子血压计',
      })
      .then(({ source }) => {
        wx.showToast({
          title: source === 'live' ? '已同步至共享后端' : '已更新本地模拟库',
          icon: 'success',
        });
        this.loadData();
      });
  },

  onNotifyFamily() {
    if (!this.data.criticalAlert) return;
    api.notifyAlertFamily(this.data.criticalAlert.id).then(() => {
      wx.showToast({ title: '已推送紧急亲友', icon: 'success' });
      this.loadData();
    });
  },
});
