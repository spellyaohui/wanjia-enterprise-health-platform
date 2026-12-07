# 万佳健康管理平台 · 三端一体化版（Wanjia Enterprise Health Platform）

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x%2F7.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![WeChat Mini Program](https://img.shields.io/badge/WeChat-Mini%20Program-07C160?logo=wechat&logoColor=white)](./miniprogram)
[![Product Brochure](https://img.shields.io/badge/产品白皮书-23页旗舰PDF-15803D)](./public/downloads/wanjia-product-brochure-2026.pdf)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

> **体检机构/医院总控端 × 企业员工健康管理端 × 员工与多代家庭端** — Web 端与微信小程序共用同一套后端服务与统一认证体系，使用不同账号登录即可自动进入对应角色工作台，打通「检前问卷（含职业暴露）→ 体检报告 → 群体阳性脱敏分析 → DeepSeek AI 1对1解读 → 家庭连带监护 → 干预处方与年度履约随访」全周期闭环。

---

## 核心特色与三端视角

本项目基于多代家庭临床健康管理架构全面升级，新增 **企业团检健康管理与 8 项年度 SLA 履约追踪**、**体检机构多租户总控与负责人细粒度配权**、**DeepSeek AI 1对1 报告解读（2 次/人/年）**、**《个人信息保护法》隐私脱敏与 k-匿名防反推保护** 以及 **三端原生微信小程序**：

| 角色视角 | 登录标识 | 数据权限与隐私边界（服务端强校验） | 核心业务能力 |
| :--- | :--- | :--- | :--- |
| **医院 / 体检机构总控端** | `institution_admin` | 全局多企业 + 全量临床档案 + 医疗数据访问审计日志 | 签约企业总览、新建/暂停合作企业、企业脱敏模式开关、向指定企业配发/启停健康负责人与细粒度权限、高危阳性直推、危急值医生接单与报告电子签发、机构端小程序 3 大总控视图 |
| **企业健康管理端** | `enterprise_admin` | 严格隔离至**本企业**聚合统计；**不可读取员工个人临床档案/心理量表**；已检人数 `<5` 人的部门自动触发 k-匿名隐藏；企业被暂停时立即拒绝访问 | 阳性发现排行与脱敏统计、部门阳性率热力矩阵（含 `<5` 人防反推保护）、年度 8 项服务 SLA 看板、年度企业团体报告一键打印 PDF、服务端权限校验 CSV 导出、随访催办、企业端小程序 4 大驾驶舱 |
| **员工与多代家庭端** | `employee` | 仅限**本人及关联家庭成员**；亲友间严格按服务端 `FamilyLink` 5 项权限脱敏隔离（如 `viewPsychSensitive` 关闭时自动剥离 PHQ-9/GAD-7 明细与预警），禁止自助提权与越权签发临床报告 | 健康一页通、多代家庭亲友监护（含父母危急值红灯提醒）、多维慢病监控与 5 层质控、标准版 & 65+ 大字适老版 H5 问卷（含职业暴露）、DeepSeek AI 1对1 报告解读、运动安全门与营养处方打卡、A4 临床报告中心、员工端小程序 4 大页面 |

---

## 安全与合规加固特性

- **严格租户与临床数据隔离**：`enterprise_admin` 无法访问任何其他员工的临床档案（`/api/health-state`、指标录入、预警处理、报告签发与 AI 解读接口均在服务端拒绝）；企业设为 `paused` 后已签发令牌自动失效且禁止重新登录。
- **服务端细粒度权限落库校验**：`viewPositiveStats`、`viewEmployeeFindingDetails`、`exportSummaryReport`、`dispatchFollowUp` 与家庭 `FamilyLink` 5 项授权全部由后端中间件与数据投影层强制执行。
- **《个人信息保护法》隐私保护**：支持企业级脱敏开关，并对已检人数 `< 5` 人的部门热力矩阵实施 k-匿名隐藏，防止反推个人健康信息；CSV 导出由服务端生成并执行公式注入转义。
- **认证与传输加固**：登录接口内置滑动窗口限流与连续失败锁定（5 次失败锁定 15 分钟返回 `429`）；新建/重置密码强制 ≥ 8 位且含字母与数字；会话令牌经 SHA-256 哈希后持久化至 `data/sessions.json`（服务重启不掉线）；内置安全响应头与白名单 CORS。
- **医疗数据访问审计日志**：所有登录、档案读取、阳性查询、报表导出、权限变更及越权拦截事件均写入追加式 JSONL 日志（`data/audit-log.jsonl`），并提供机构管理员只读查询接口 `/api/institution/audit-logs`。
- **原子持久化与回滚保护**：`server/storage.ts` 采用临时文件原子重命名写入，跨 `platform-db.json` 与 `health-db.json` 联动更新失败时自动回滚，防止双库不一致。

---

## 界面实机预览

### 1. 统一登录入口 & 医院/体检机构总控端（Web）

| 统一认证入口（三端共用） | 医院总控端 · 签约企业与全局态势 | 医院总控端 · 企业负责人配权 |
| :---: | :---: | :---: |
| ![统一登录入口](./public/brochure-shots/20-login-portal.png) | ![医院总控概览](./public/brochure-shots/21-inst-overview.png) | ![企业负责人配权](./public/brochure-shots/22-inst-admins.png) |

### 2. 企业健康管理端 · 多维阳性穿透与部门矩阵（Web）

| 阳性发现统计与点击穿透（如脂肪肝检出员工） | 部门阳性率热力矩阵 | 性别 / 年龄 / 风险等级多维分析 |
| :---: | :---: | :---: |
| ![企业阳性统计穿透](./public/brochure-shots/24-ent-findings.png) | ![部门热力矩阵](./public/brochure-shots/25-ent-dept-matrix.png) | ![多维交叉统计](./public/brochure-shots/26-ent-dimensions.png) |

### 3. 员工与家庭健康端 & H5 适老问卷（Web + H5）

| 员工健康一页通（本人 + 家庭档案切换） | 多代家庭监护中心 | 手机 H5 问卷 · 65+ 大字适老版 |
| :---: | :---: | :---: |
| ![员工健康一页通](./public/brochure-shots/28-emp-overview.png) | ![家庭与亲友监护](./public/brochure-shots/02-family.jpg) | ![H5 适老问卷](./public/brochure-shots/07-h5-mobile-elder.jpg) |

### 4. 三端微信小程序真机界面（一套代码 · 账号驱动）

| 医院端 · 机构总览 | 企业端 · 阳性穿透 | 企业端 · 部门排行 | 员工端 · 健康首页 | 员工端 · 亲友监护 |
| :---: | :---: | :---: | :---: | :---: |
| <img src="./public/brochure-shots/31-mp-inst-overview.png" width="165" /> | <img src="./public/brochure-shots/35-mp-ent-findings.png" width="165" /> | <img src="./public/brochure-shots/36-mp-ent-depts.png" width="165" /> | <img src="./public/brochure-shots/39-mp-emp-home.png" width="165" /> | <img src="./public/brochure-shots/13-mp-family.jpg" width="165" /> |

> 完整 **23 页**产品白皮书（含基础版方案履约矩阵、DeepSeek AI 解读、团体报告、全部小程序真机屏及完整临床模块）可直接查阅：[`public/downloads/wanjia-product-brochure-2026.pdf`](./public/downloads/wanjia-product-brochure-2026.pdf)（在生产 Git 仓库维护时建议将约 15MB 的 PDF 二进制移至 GitHub Releases 或使用 Git LFS 管理，保持主仓轻量）。

---

## 系统架构

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    前端展现层（一套后端 · 双端统一认证）                    │
│  ┌──────────────────────────────┐   ┌────────────────────────────────┐  │
│  │ Web 端（React 19 + Vite 8）  │   │ 微信小程序端（miniprogram/）     │  │
│  │ · 医院总控端 / 企业管理端     │   │ · config.js 多环境域名自动切换   │  │
│  │ · 员工家庭端 / H5 适老问卷   │   │ · 企业概览 / 穿透 / 部门 / 催办  │  │
│  │ · 23页交互式产品白皮书中心    │   │ · 员工首页 / 亲友 / 问卷 / 打卡  │  │
│  └──────────────┬───────────────┘   └───────────────┬────────────────┘  │
└─────────────────┼───────────────────────────────────┼───────────────────┘
                  │  Bearer Token（统一 /api/auth/login）│
                  ▼                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│           模块化 Express API 与安全审计层（server.ts + server/）           │
│  · 认证、限流与持久化会话（server/auth.ts + server/security.ts）           │
│  · 模块化路由（server/routes/{auth,enterprisePortal,institution,          │
│                interpretation,health}Routes.ts）                        │
│  · 企业统计、脱敏与 k-匿名引擎（src/core/enterpriseEngine.ts）             │
│  · 临床规则、5层质控、预警与运动安全门引擎（src/core/）                    │
│  · 原子持久化仓库与审计日志（data/platform-db.json、health-db.json、       │
│    sessions.json、audit-log.jsonl；已被 .gitignore 排除）                 │
└─────────────────────────────────────────────────────────────────────────┘
```

> **生产部署与数据库演进建议**：本地演示与单机部署开箱即用 JSON 原子文件仓库（`data/` 目录已在 `.gitignore` 中忽略，不会将真实账号哈希或员工敏感数据误提交至仓库）。当并发或数据规模增长至多进程/集群部署时，推荐将 `server/storage.ts` 替换为 **PostgreSQL** 或 **SQLite（WAL 模式）**，以便直接使用 SQL 完成聚合查询、事务锁与审计归档。

---

## 演示账号速查（内置模拟数据）

首次启动且 `data/` 目录为空时，系统自动初始化 **3 家合作企业**（华智科技、申江智造、明远生物）、多部门员工体检数据、常见阳性发现与多代家庭临床档案：

| 角色 | 账号 | 密码 | 姓名 / 所属机构或企业 | 权限范围说明 |
| :--- | :--- | :--- | :--- | :--- |
| **医院 / 体检机构总控** | `org_admin` | `wanjia123` | 林正华 · 万佳健康管理中心（总院） | 全局最高权限：管理全部企业、分配企业负责人、全局阳性推送、临床签发与审计日志 |
| **企业健康管理员** | `hr_huazhi` | `huazhi123` | 周明远 · 华智科技集团有限公司 | 仅限华智科技：阳性排行、部门热力矩阵（含 `<5` 人 k-匿名）、随访催办、服务端 CSV 导出 |
| **企业健康管理员** | `ehs_shenjiang` | `shenjiang123` | 梁静 · 申江智能制造有限公司 | 仅限申江智造：EHS 职业与慢病阳性统计、部门分析与催办 |
| **企业健康管理员** | `admin_mingyuan` | `mingyuan123` | 沈嘉诚 · 明远生物医药股份有限公司 | 仅限明远生物（示例：关闭“汇总导出”细粒度权限，调用导出接口服务端返回 `403`） |
| **企业员工（含家庭）** | `emp_chen` | `emp123` | 陈惠尔 · 华智科技研发中心（4口之家） | 仅限本人 + 配偶 + 父母（含父亲血压危急监护与心理隐私权限隔离） |
| **企业员工（含家庭）** | `emp_wang` | `emp123` | 王海涛 · 申江智造精密制造部（2人家庭） | 仅限本人 + 关联家庭成员健康与随访档案 |

---

## 快速开始

### 环境要求
- **Node.js** `>= 22.6.0`（`npm start` 直接使用 Node 原生 TypeScript 类型剥离运行 `node server.ts`；若在旧版 Node 20 运行请使用 `npm run dev`）
- **npm** 或 **pnpm**

### 1. 安装依赖并启动 Web + 后端一体化服务

```bash
# 克隆仓库
git clone https://github.com/<your-username>/wanjia-enterprise-health-platform.git
cd wanjia-enterprise-health-platform

# 复制环境变量模板（可选：配置 DEEPSEEK_API_KEY 启用在线 DeepSeek 大模型解读）
cp .env.example .env

# 安装依赖
npm install

# 启动开发环境（Express + Vite 集成，默认监听 http://localhost:3000）
npm run dev
```

打开浏览器访问 `http://localhost:3000` 即可进入统一登录门户。

### 2. 常用脚本

```bash
npm run dev     # 开发模式启动（tsx server.ts，前后端同源 3000 端口）
npm run build   # 生产构建前端静态资源（输出至 dist/）
npm run lint    # TypeScript 全量类型检查（tsc --noEmit）
npm test        # 运行全部领域单测与 API 级 RBAC/安全集成测试
npm start       # 生产模式启动（node server.ts，需 Node >= 22.6）
```

### 3. 微信小程序联调（`miniprogram/`）

1. 使用 **微信开发者工具** 打开 [`miniprogram/`](./miniprogram) 文件夹。
2. 后端域名由 [`miniprogram/config.js`](./miniprogram/config.js) 按运行环境（`develop` / `trial` / `release`）自动切换，也支持调用 `api.setApiBaseUrl('https://your-domain')` 动态覆盖；本地联调时在开发者工具「详情 → 本地设置」中勾选 **不校验合法域名**。
3. 使用上表任意三端账号登录，小程序将根据 `role` 自动切换至医院端、企业端或员工家庭端界面。

---

## 目录结构

```text
wanjia-enterprise-health-platform/
├── server.ts                        # Express + Vite 统一入口服务（导出 createApiApp）
├── server/
│   ├── auth.ts                      # scrypt 密码校验与持久化哈希会话仓库
│   ├── security.ts                  # 登录滑动窗口限流/锁定、强密码校验、安全头与白名单 CORS
│   ├── storage.ts                   # 原子写入 + 跨库回滚持久化仓库（platform-db / health-db）
│   ├── auditLog.ts                  # 医疗数据访问追加式 JSONL 审计日志
│   ├── deepseekService.ts           # DeepSeek AI 1对1 报告解读服务端代理（支持临床降级引擎）
│   ├── routes/                      # 模块化 Express 路由（auth / enterprisePortal / institution / interpretation / health）
│   ├── apiSecurity.test.ts          # 全角色 API 级 RBAC、跨租户隔离、权限与限流集成测试
│   ├── enterpriseSeedData.ts        # 3 家企业、多部门员工及 6 个三端演示账号种子数据
│   └── seedData.ts                  # 多代家庭临床指标、问卷、预警与处方种子数据
├── src/
│   ├── App.tsx                      # 三端角色路由、导航与工作台主壳
│   ├── core/                        # 纯函数领域引擎（阳性多维统计、脱敏/k-匿名、临床规则与单测）
│   ├── views/                       # 医院总控 / 企业多维统计 / AI 解读 / 员工临床 / 23页白皮书视图
│   ├── components/                  # 团体报告、SLA 面板、临床图表、内嵌三端小程序组件
│   ├── services/                    # 前后端 API 封装与内存会话管理
│   └── types/                       # TypeScript 全局领域类型定义
├── miniprogram/                     # 原生微信小程序项目（含 config.js 多环境配置）
├── public/
│   ├── brochure/                    # 23 页 HTML 宽屏产品白皮书源码
│   ├── brochure-shots/              # Web + H5 + 微信小程序全套实机无裁切截图
│   └── downloads/                   # 预生成的 23 页旗舰版 PDF 产品说明书
├── LICENSE                          # Apache License 2.0
└── data/                            # 运行时本地持久化数据目录（已加入 .gitignore）
```

---

## 技术栈

- **前端**：React 19、TypeScript、Vite 8、Tailwind CSS v4、Lucide Icons、Motion
- **后端**：Node.js（`>= 22.6`）、Express 4、TypeScript（tsx）、`crypto.scrypt` 密码哈希、SHA-256 持久化会话与 JSONL 审计日志
- **小程序**：微信小程序原生框架（WXML / WXSS / JS），与 Web 共享同一套 REST API

---

## 致谢与许可

- 本项目在 [`wanjia-health-platform`](https://github.com/spellyaohui/wanjia-health-platform) 家庭临床健康管理体系基础上扩展演进，新增企业团检多维分析、医院多租户总控、DeepSeek AI 专家解读与三端一体化小程序能力。
- 开源协议：详见仓库根目录 [`LICENSE`](./LICENSE)（Apache-2.0）。
