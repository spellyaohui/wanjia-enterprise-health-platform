# 万佳家庭健康管理档案 · 微信小程序独立前端

本目录为可直接导入 **微信开发者工具** 的原生微信小程序工程（WXML / WXSS / JS），与本项目的 Node.js Express 后端共享同一套健康档案 REST API，并内置离线模拟数据兜底。

## 快速运行步骤

1. 打开 **微信开发者工具**，选择“导入项目”，将目录指向本项目的 `miniprogram/` 文件夹。
2. 如暂未申请正式 AppID，可使用测试号（`project.config.json` 中已预置 `touristappid`）并在详情中勾选“不校验合法域名”。
3. 修改 `miniprogram/app.js` 中的配置：
   - `apiBaseUrl`：填写已部署的本系统 Node.js 后端地址（本地调试默认 `http://localhost:3000`）。
   - `useMockOnly`：设为 `true` 时强制使用 `utils/mockData.js` 离线模拟数据；设为 `false` 时实时读写共享后端，若网络不可达则自动平滑降级至模拟数据。

## 共享后端接口对照

- `GET /api/health-state`：同步家庭成员档案、核心指标、预警与复查日历
- `GET /api/miniprogram/bootstrap`：小程序轻量化首页与亲友聚合视图
- `POST /api/members/:id/measurements`：居家快录血压/血糖（复用五层临床质控与自动预警）
- `POST /api/members/:id/questionnaires`：提交在线问卷并结合体检计算 CDRS 与干预建议
- `PATCH /api/members/:memberId/weekly-tasks/:taskId`：7 天处方行动打卡双向同步
- `POST /api/alerts/:id/action`：危急值一键通知授权紧急亲友
