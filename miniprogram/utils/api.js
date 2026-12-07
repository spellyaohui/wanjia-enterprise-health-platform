// 万佳健康平台 · 微信小程序统一后端 API 封装（与 Web 端共享同一套账号、RBAC 权限与数据）
const mockData = require('./mockData');
const config = require('../config');

let authToken = '';
let currentAccount = null;

function getConfig() {
  const app = typeof getApp === 'function' ? getApp() : null;
  return {
    apiBaseUrl:
      (app && app.globalData && app.globalData.apiBaseUrl) || config.getApiBaseUrl(),
    dataMode: (app && app.globalData && app.globalData.dataMode) || 'live',
  };
}

function setApiBaseUrl(url) {
  const next = config.setApiBaseUrl(url);
  const app = typeof getApp === 'function' ? getApp() : null;
  if (app && app.globalData) {
    app.globalData.apiBaseUrl = next;
  }
  return next;
}

function setSession(token, account) {
  authToken = token || '';
  currentAccount = account || null;
}

function getCurrentAccount() {
  return currentAccount;
}

function request(path, method, data) {
  const { apiBaseUrl } = getConfig();
  return new Promise((resolve, reject) => {
    const header = { 'Content-Type': 'application/json' };
    if (authToken) {
      header.Authorization = `Bearer ${authToken}`;
    }
    wx.request({
      url: `${apiBaseUrl}${path}`,
      method: method || 'GET',
      data,
      header,
      timeout: 8000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          reject(new Error((res.data && res.data.error) || `HTTP ${res.statusCode}`));
        }
      },
      fail(err) {
        reject(err);
      },
    });
  });
}

// 统一三端账号登录（employee / enterprise_admin / institution_admin）
async function login(username, password) {
  const res = await request('/api/auth/login', 'POST', { username, password });
  setSession(res.token, res.account);
  return res;
}

async function logout() {
  try {
    await request('/api/auth/logout', 'POST');
  } finally {
    setSession('', null);
  }
}

async function getHealthState() {
  const { dataMode } = getConfig();
  if (dataMode === 'mock') {
    return mockData.getMockState();
  }
  return request('/api/health-state', 'GET');
}

async function getEnterprisePortal(filters) {
  const params = [];
  if (filters && filters.enterpriseId) params.push(`enterpriseId=${encodeURIComponent(filters.enterpriseId)}`);
  if (filters && filters.departmentId) params.push(`departmentId=${encodeURIComponent(filters.departmentId)}`);
  const qs = params.length ? `?${params.join('&')}` : '';
  return request(`/api/enterprise/portal${qs}`, 'GET');
}

async function updateFindingFollowUp(employeeId, findingId, status, note) {
  return request(
    `/api/enterprise/findings/${encodeURIComponent(employeeId)}/${encodeURIComponent(findingId)}/followup`,
    'POST',
    { status, note }
  );
}

async function getInstitutionPortal() {
  return request('/api/institution/portal', 'GET');
}

async function recordMeasurement(memberId, payload) {
  const { dataMode } = getConfig();
  if (dataMode === 'mock') {
    return { state: mockData.recordMockMeasurement(memberId, payload) };
  }
  return request(`/api/members/${encodeURIComponent(memberId)}/measurements`, 'POST', payload);
}

async function toggleWeeklyTask(memberId, taskId, dayIndex) {
  const { dataMode } = getConfig();
  if (dataMode === 'mock') {
    return { state: mockData.toggleMockWeeklyDay(memberId, taskId, dayIndex) };
  }
  return request(
    `/api/members/${encodeURIComponent(memberId)}/weekly-tasks/${encodeURIComponent(taskId)}`,
    'PATCH',
    { dayIndex }
  );
}

module.exports = {
  login,
  logout,
  setSession,
  getCurrentAccount,
  getApiBaseUrl: config.getApiBaseUrl,
  setApiBaseUrl,
  getHealthState,
  getEnterprisePortal,
  updateFindingFollowUp,
  getInstitutionPortal,
  recordMeasurement,
  toggleWeeklyTask,
};
