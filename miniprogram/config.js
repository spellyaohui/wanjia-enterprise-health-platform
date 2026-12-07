// 万佳健康平台 · 微信小程序环境与接口域名配置
// 支持按微信运行环境（develop / trial / release）自动选择后端地址，并支持通过本地缓存动态覆盖。

const ENV_API_BASE_URLS = {
  // 微信开发者工具本地联调地址（生产发布前请配置正式 HTTPS 域名并在微信公众平台加入 request 合法域名白名单）
  develop: 'http://localhost:3000',
  // 体验版测试环境（请替换为实际 HTTPS 预发域名）
  trial: 'https://staging-health.wanjia-hospital.example.com',
  // 正式版生产环境（必须为 HTTPS 且完成 ICP 备案）
  release: 'https://health.wanjia-hospital.example.com',
};

const STORAGE_KEY_API_BASE = 'wj_api_base_url';

function detectEnvVersion() {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getAccountInfoSync === 'function') {
      const info = wx.getAccountInfoSync();
      const env = info && info.miniProgram && info.miniProgram.envVersion;
      if (env && ENV_API_BASE_URLS[env]) {
        return env;
      }
    }
  } catch {
    // 开发者工具或基础库较低版本降级至 develop
  }
  return 'develop';
}

function getApiBaseUrl() {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
      const custom = wx.getStorageSync(STORAGE_KEY_API_BASE);
      if (typeof custom === 'string' && /^https?:\/\/.+/.test(custom.trim())) {
        return custom.trim().replace(/\/+$/, '');
      }
    }
  } catch {
    // ignore storage errors
  }
  const envVersion = detectEnvVersion();
  return ENV_API_BASE_URLS[envVersion] || ENV_API_BASE_URLS.develop;
}

function setApiBaseUrl(url) {
  const cleaned = typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
  if (!/^https?:\/\/.+/.test(cleaned)) {
    throw new Error('请输入以 http:// 或 https:// 开头的有效后端服务地址');
  }
  if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
    wx.setStorageSync(STORAGE_KEY_API_BASE, cleaned);
  }
  return cleaned;
}

function resetApiBaseUrl() {
  if (typeof wx !== 'undefined' && typeof wx.removeStorageSync === 'function') {
    wx.removeStorageSync(STORAGE_KEY_API_BASE);
  }
  return getApiBaseUrl();
}

module.exports = {
  ENV_API_BASE_URLS,
  detectEnvVersion,
  getApiBaseUrl,
  setApiBaseUrl,
  resetApiBaseUrl,
};
