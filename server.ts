import 'dotenv/config';
import express, { type Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { SessionStore } from './server/auth';
import { AuditLogger } from './server/auditLog';
import { DataRepository } from './server/storage';
import {
  LoginRateLimiter,
  securityHeadersMiddleware,
  strictCorsMiddleware,
} from './server/security';
import { createRouteContext } from './server/routes/context';
import { createAuthRouter } from './server/routes/authRoutes';
import { createEnterprisePortalRouter } from './server/routes/enterprisePortalRoutes';
import { createInstitutionRouter } from './server/routes/institutionRoutes';
import { createInterpretationRouter } from './server/routes/interpretationRoutes';
import { createHealthRouter } from './server/routes/healthRoutes';

export interface CreateAppOptions {
  dataDir?: string;
  loginRateLimit?: {
    maxAccountFailures?: number;
    windowMs?: number;
    lockoutMs?: number;
    maxIpAttempts?: number;
  };
}

export function createApiApp(options: CreateAppOptions = {}): {
  app: Express;
  repo: DataRepository;
  sessions: SessionStore;
  audit: AuditLogger;
} {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(securityHeadersMiddleware);
  app.use(strictCorsMiddleware);
  app.use(express.json({ limit: '1mb' }));

  const repo = new DataRepository(options.dataDir);
  const sessions = new SessionStore(repo.dataDir);
  const audit = new AuditLogger(repo.dataDir);
  const loginLimiter = new LoginRateLimiter(options.loginRateLimit);
  const ctx = createRouteContext(repo, sessions, audit, loginLimiter);

  // Modular API routers
  app.use('/api/auth', createAuthRouter(ctx));
  app.use('/api/enterprise', createEnterprisePortalRouter(ctx));
  app.use('/api/institution', createInstitutionRouter(ctx));
  app.use('/api/interpretations', createInterpretationRouter(ctx));
  app.use('/api', createHealthRouter(ctx));

  // Static product brochure assets & downloadable 23-page PDF
  const publicDir = path.resolve(process.cwd(), 'public');
  const brochurePdfPath = path.join(publicDir, 'downloads', 'wanjia-product-brochure-2026.pdf');
  app.use('/brochure', express.static(path.join(publicDir, 'brochure')));
  app.use('/brochure-shots', express.static(path.join(publicDir, 'brochure-shots')));
  app.use(
    '/downloads',
    express.static(path.join(publicDir, 'downloads'), {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.pdf')) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-Content-Type-Options', 'nosniff');
        }
      },
    })
  );

  app.get('/api/product-brochure/meta', (_req, res) => {
    if (!fs.existsSync(brochurePdfPath)) {
      res.status(404).json({ available: false, sizeBytes: 0, sizeMb: '0.0' });
      return;
    }
    const stat = fs.statSync(brochurePdfPath);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      available: true,
      fileName: '万佳健康管理平台_三端一体化产品说明书_2026.pdf',
      sizeBytes: stat.size,
      sizeMb: (stat.size / (1024 * 1024)).toFixed(1),
      pageCount: 23,
    });
  });

  app.get('/api/product-brochure/download', (_req, res) => {
    if (!fs.existsSync(brochurePdfPath)) {
      res.status(404).json({ error: '产品说明 PDF 尚未生成，请稍后重试。' });
      return;
    }
    const pdfBuffer = fs.readFileSync(brochurePdfPath);
    const chineseName = encodeURIComponent('万佳健康管理平台_三端一体化产品说明书_2026.pdf');
    res.status(200);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(pdfBuffer.byteLength));
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="wanjia-product-brochure-2026.pdf"; filename*=UTF-8''${chineseName}`
    );
    res.end(pdfBuffer);
  });

  return { app, repo, sessions, audit };
}

async function startServer() {
  const { app } = createApiApp();

  // Mount Vite dev server in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`万佳健康管理平台服务已启动: http://localhost:${PORT}`);
  });
}

// Only start listening when executed directly (allows createApiApp() to be imported by integration tests)
const isDirectExecution =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectExecution) {
  startServer();
}
