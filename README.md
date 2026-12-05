# 万佳健康管理平台 · 三端一体化版（Wanjia Enterprise Health Platform）

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x%2F7.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![WeChat Mini Program](https://img.shields.io/badge/WeChat-Mini%20Program-07C160?logo=wechat&logoColor=white)](./miniprogram)
[![Product Brochure](https://img.shields.io/badge/产品白皮书-20页旗舰PDF-15803D)](./public/downloads/wanjia-product-brochure-2026.pdf)

> **体检机构/医院总控端 × 企业员工健康管理端 × 员工与多代家庭端** — Web 端与微信小程序共用同一套后端服务与统一认证体系，使用不同账号登录即可自动进入对应角色工作台，打通「检前问卷 → 体检报告 → 群体阳性穿透 → 家庭连带监护 → 干预处方与随访」全周期闭环。

---

## 核心特色与三端视角

本项目基于原家庭健康管理架构全面升级，新增 **企业团检健康管理**、**体检机构多租户总控与负责人配权** 以及 **三端原生微信小程序**：

| 角色视角 | 登录标识 | 数据权限边界 | 核心业务能力 |
| :--- | :--- | :--- | :--- |
| **医院 / 体检机构总控端** | `institution_admin` | 全局多企业 + 全量临床数据（无左侧个人档案切换干扰） | 签约企业总览、新建合作企业、向指定企业配发/启停健康负责人与细粒度权限、高危阳性直推与全局追踪、机构端小程序 3 大总控视图 |
| **企业健康管理端** | `enterprise_admin` | 严格隔离至**本企业**员工与部门统计（不可越权查看其他企业，不可窥探员工家属隐私） | 阳性发现排行与点击穿透至具体检出员工、部门阳性率热力矩阵、按性别/年龄段/高危等级/部门多维交叉统计、发起复查随访催办活动、企业端小程序 4 大驾驶舱 |
| **员工与多代家庭端** | `employee` | 仅限**本人及关联家庭成员**（配偶、父母、子女） | 健康一页通、多代家庭亲友监护（含父母危急值红灯提醒）、多维慢病监控与 5 层质控、标准版 & 65+ 大字适老版 H5 问卷、风险预警引擎、运动安全门与营养处方打卡、A4 临床报告中心、员工端小程序 4 大页面 |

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

> 完整 20 页产品白皮书（含六大优势对比、四层架构图、全部 11 张小程序真机屏及完整临床模块）可直接查阅：[`public/downloads/wanjia-product-brochure-2026.pdf`](./public/downloads/wanjia-product-brochure-2026.pdf)，或在系统内点击左侧 **「产品说明PDF」** 菜单按视角筛选浏览与下载。

---

## 系统架构

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    前端展现层（一套后端 · 双端统一认证）                    │
│  ┌──────────────────────────────┐   ┌────────────────────────────────┐  │
│  │ Web 端（React 19 + Vite 8）  │   │ 微信小程序端（miniprogram/）     │  │
│  │ · 医院总控端 / 企业管理端     │   │ · 机构总览 / 负责人 / 全局阳性   │  │
│  │ · 员工家庭端 / H5 适老问卷   │   │ · 企业概览 / 穿透 / 部门 / 催办  │  │
│  │ · 20页交互式产品白皮书中心    │   │ · 员工首页 / 亲友 / 问卷 / 打卡  │  │
│  └──────────────┬───────────────┘   └───────────────┬────────────────┘  │
└─────────────────┼───────────────────────────────────┼───────────────────┘
                  │  Bearer Token（统一 /api/auth/login）│
                  ▼                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│             Express API 与领域引擎层（server.ts + server/）               │
│  · RBAC 鉴权与租户隔离中间件（server/auth.ts，scrypt 哈希 + 会话校验）      │
│  · 企业多维统计引擎（src/core/enterpriseEngine.ts）                       │
│  · 临床规则、5层质控、预警与运动安全门引擎（src/core/）                    │
│  · 本地 JSON 持久化仓库（data/enterprise-db.json & health-db.json）       │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 演示账号速查（内置模拟数据）

系统启动后已预置 **3 家合作企业**（华智科技、申江智造、明远生物）、多部门员工体检数据、常见阳性发现与多代家庭临床档案。可直接使用以下账号登录 Web 端或微信小程序体验不同权限（登录页亦提供一键快捷切换）：

| 角色 | 账号 | 密码 | 姓名 / 所属机构或企业 | 权限范围说明 |
| :--- | :--- | :--- | :--- | :--- |
| **医院 / 体检机构总控** | `org_admin` | `wanjia123` | 林正华 · 万佳健康管理中心（总院） | 全局最高权限：管理全部企业、分配企业负责人、全局阳性与高危推送 |
| **企业健康管理员** | `hr_huazhi` | `huazhi123` | 周明远 · 华智科技集团有限公司 | 仅限华智科技：阳性排行与穿透、部门热力矩阵、随访催办、导出汇总 |
| **企业健康管理员** | `ehs_shenjiang` | `shenjiang123` | 梁静 · 申江智能制造有限公司 | 仅限申江智造：EHS 职业与慢病阳性统计、部门分析与催办 |
| **企业健康管理员** | `admin_mingyuan` | `mingyuan123` | 沈嘉诚 · 明远生物医药股份有限公司 | 仅限明远生物（示例：关闭“汇总导出”细粒度权限） |
| **企业员工（含家庭）** | `emp_chen` | `emp123` | 陈惠尔 · 华智科技研发中心（4口之家） | 仅限本人 + 配偶 + 父母（含父亲血压危急监护演示） |
| **企业员工（含家庭）** | `emp_wang` | `emp123` | 王海涛 · 申江智造精密制造部（2人家庭） | 仅限本人 + 关联家庭成员健康与随访档案 |

---

## 快速开始

### 环境要求
- **Node.js** `>= 20.x`
- **npm** 或 **pnpm**

### 1. 安装依赖并启动 Web + 后端一体化服务

```bash
# 克隆仓库
git clone https://github.com/<your-username>/wanjia-enterprise-health-platform.git
cd wanjia-enterprise-health-platform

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
npm start       # 生产模式启动（node server.ts）
```

### 3. 运行单元测试

```bash
node --import tsx --test src/core/enterpriseEngine.test.ts
```

### 4. 微信小程序联调（`miniprogram/`）

1. 使用 **微信开发者工具** 打开本仓库根目录下的 [`miniprogram/`](./miniprogram) 文件夹。
2. 在 [`miniprogram/utils/api.js`](./miniprogram/utils/api.js) 中确认后端地址指向本地或线上服务（默认 `http://localhost:3000`），并在开发者工具「详情 → 本地设置」中勾选 **不校验合法域名**。
3. 使用上表任意三端账号登录，小程序将根据 `role` 自动切换至医院端、企业端或员工家庭端界面。详细说明见 [`miniprogram/README.md`](./miniprogram/README.md)。
4. 也可直接在 Web 端点击左侧 **「微信小程序端」** 进行内嵌交互预览或全屏打开独立小程序视图。

---

## 目录结构

```text
wanjia-enterprise-health-platform/
├── server.ts                        # Express + Vite 统一入口服务（端口 3000）
├── server/
│   ├── auth.ts                      # 统一认证、scrypt 密码校验与 RBAC 中间件
│   ├── enterpriseRoutes.ts          # 医院总控 / 企业统计 / 催办 / 员工范围 API
│   ├── enterpriseSeedData.ts        # 3 家企业、多部门员工及 6 个三端演示账号种子数据
│   └── seedData.ts                  # 多代家庭临床指标、问卷、预警与处方种子数据
├── src/
│   ├── App.tsx                      # 三端角色路由、导航与工作台主壳
│   ├── core/                        # 纯函数领域引擎（阳性多维统计、临床规则与单测）
│   ├── views/                       # 医院总控 / 企业多维统计 / 员工临床 / 20页白皮书视图
│   ├── miniprogram/                 # Web 内嵌与独立全屏三端微信小程序体验模块
│   ├── services/                    # 前后端 API 封装与会话管理
│   └── types/                       # TypeScript 全局领域类型定义
├── miniprogram/                     # 原生微信小程序项目（可直接导入微信开发者工具）
├── public/
│   ├── brochure/                    # 20 页 HTML 宽屏产品白皮书源码
│   ├── brochure-shots/              # Web + H5 + 微信小程序全套实机无裁切截图
│   └── downloads/                   # 预生成的 20 页旗舰版 PDF 产品说明书
└── data/                            # 运行时本地 JSON 持久化数据目录
```

---

## 技术栈

- **前端**：React 19、TypeScript、Vite 8、Tailwind CSS v4、Lucide Icons、Motion
- **后端**：Node.js、Express 4、TypeScript（tsx）、`crypto.scrypt` 密码哈希与 Bearer Token 认证
- **小程序**：微信小程序原生框架（WXML / WXSS / JS），与 Web 共享同一套 REST API

---

## 致谢与许可

- 本项目在 [`wanjia-health-platform`](https://github.com/spellyaohui/wanjia-health-platform) 家庭临床健康管理体系基础上扩展演进，新增企业团检多维分析、医院多租户总控与三端一体化小程序能力。
- 开源协议：Apache-2.0（请按实际发布需求补充 `LICENSE` 文件）。
