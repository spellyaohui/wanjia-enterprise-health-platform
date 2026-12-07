const config = require('./config');

App({
  globalData: {
    // 切换为 true 时强制使用本地模拟数据；设为 false 将请求共享 Node.js 后端并在断网时自动降级到模拟数据
    useMockOnly: false,
    apiBaseUrl: config.getApiBaseUrl(),
    activeMemberId: 'mem-chen-huier',
    largeFont: false,
    healthState: null,
  },

  onLaunch() {
    this.globalData.apiBaseUrl = config.getApiBaseUrl();
    const savedMember = wx.getStorageSync('hk_active_member_id');
    if (savedMember) {
      this.globalData.activeMemberId = savedMember;
    }
  },
});
