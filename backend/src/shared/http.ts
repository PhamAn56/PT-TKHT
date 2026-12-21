/**
 * Middleware & HTTP utilities dùng chung cho toàn bộ backend:
 *  - readRole: đọc header X-Role (TECH-05), thiếu/sai → 403 ROLE_REQUIRED
 *  - requireRole: kiểm tra quyền endpoint → 403 FORBIDDEN_ROLE
 *  - requireIdempotencyKey: API-04, API-10 — thiếu/blank → 400 IDEMPOTENCY_KEY_REQUIRED; >128 ký tự → 400 VALIDATION_ERROR
 *  - parseIdParam / parseBody: validate param INTEGER và Zod body → 400 VALIDATION_ERROR
 *  - errorHandler: chuẩn hóa mọi lỗi về { error: { code, message } }
 */
import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { isDatabaseUnavailable } from './db-errors.js';
import {
  ERROR_HTTP_STATUS,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_INT32,
  ROLES,
  type ErrorCode,
  type Role,
} from './contract.js';

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
  get status() {
    return ERROR_HTTP_STATUS[this.code];
  }
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      role: Role;
      idempotencyKey?: string;
    }
  }
}

export type AsyncRouteHandler = (req: Request, res: Response) => Promise<unknown>;
export const wrapAsync =
  (handler: AsyncRouteHandler) => (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };

export function readRole(req: Request, _res: Response, next: NextFunction) {
  const h = req.header('X-Role');
  if (!h) return next(new AppError('ROLE_REQUIRED', 'Thiếu header X-Role'));
  if (!(ROLES as readonly string[]).includes(h)) {
    return next(new AppError('ROLE_REQUIRED', `X-Role không hợp lệ: ${h}`));
  }
  req.role = h as Role;
  next();
}

export const requireRole =
  (...allowed: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) =>
    allowed.includes(req.role)
      ? next()
      : next(new AppError('FORBIDDEN_ROLE', `Vai trò ${req.role} không được gọi API này`));

export function requireIdempotencyKey(req: Request, _res: Response, next: NextFunction) {
  const raw = req.header('Idempotency-Key');
  const trimmed = raw?.trim();
  if (!trimmed) {
    return next(new AppError('IDEMPOTENCY_KEY_REQUIRED', 'Thiếu header Idempotency-Key'));
  }
  if (trimmed.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    return next(
      new AppError(
        'VALIDATION_ERROR',
        `Idempotency-Key không được vượt quá ${MAX_IDEMPOTENCY_KEY_LENGTH} ký tự`,
      ),
    );
  }
  req.idempotencyKey = trimmed;
  next();
}

export function parseBody<S extends ZodTypeAny>(schema: S, req: Request): z.infer<S> {
  return schema.parse(req.body ?? {});
}

export function parseIdParam(req: Request, name: string): number {
  const raw = req.params[name];
  if (!raw || !/^\d+$/.test(raw)) {
    throw new AppError('VALIDATION_ERROR', `${name} không hợp lệ`);
  }
  const v = Number(raw);
  if (!Number.isSafeInteger(v) || v < 1 || v > MAX_INT32) {
    throw new AppError('VALIDATION_ERROR', `${name} vượt phạm vi INTEGER hợp lệ`);
  }
  return v;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  if (err instanceof ZodError) {
    const i = err.issues[0];
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: `${i.path.join('.') || 'body'}: ${i.message}` },
    });
  }
  if (err instanceof SyntaxError) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'JSON không hợp lệ' } });
  }
  // Lỗi hạ tầng (C10): không lộ chi tiết nội bộ ra client, chỉ log phía máy chủ
  if (isDatabaseUnavailable(err)) {
    console.error('[503] PostgreSQL không sẵn sàng:', err);
    return res
      .status(503)
      .json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Cơ sở dữ liệu tạm thời không sẵn sàng' } });
  }
  console.error('[500]', err);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' } });
}

/** Endpoint không tồn tại → 404 ENDPOINT_NOT_FOUND (lỗi hạ tầng, không phải *_NOT_FOUND nghiệp vụ) */
export function endpointNotFound(_req: Request, res: Response) {
  res.status(404).json({ error: { code: 'ENDPOINT_NOT_FOUND', message: 'Không có endpoint' } });
}
