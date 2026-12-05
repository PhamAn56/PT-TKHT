/**
 * Middleware dùng chung (TV3 hỗ trợ TV4):
 *  - requireRole: đọc X-Role (TECH-05), sai/thiếu → 403
 *  - requireIdempotencyKey: API-04, API-10
 *  - validate: Zod → 400 VALIDATION_ERROR
 *  - errorHandler: mọi lỗi → { error: { code, message } } (mục 5.2)
 */
import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { ERROR_HTTP_STATUS, ROLES, type ErrorCode, type Role } from '../domain/contract.js';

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

export function readRole(req: Request, _res: Response, next: NextFunction) {
  const h = req.header('X-Role');
  if (!h) return next(new AppError('ROLE_REQUIRED', 'Thiếu header X-Role'));
  if (!(ROLES as readonly string[]).includes(h)) return next(new AppError('ROLE_REQUIRED', `X-Role không hợp lệ: ${h}`));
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
  const k = req.header('Idempotency-Key');
  if (!k) return next(new AppError('IDEMPOTENCY_KEY_REQUIRED', 'Thiếu header Idempotency-Key'));
  req.idempotencyKey = k;
  next();
}

export function parseBody<S extends ZodTypeAny>(schema: S, req: Request): z.infer<S> {
  return schema.parse(req.body ?? {});
}

export function parseIdParam(req: Request, name: string): number {
  const v = Number(req.params[name]);
  if (!Number.isInteger(v) || v < 1) throw new AppError('VALIDATION_ERROR', `${name} không hợp lệ`);
  return v;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  if (err instanceof ZodError) {
    const i = err.issues[0];
    return res
      .status(400)
      .json({ error: { code: 'VALIDATION_ERROR', message: `${i.path.join('.') || 'body'}: ${i.message}` } });
  }
  if (err instanceof SyntaxError) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'JSON không hợp lệ' } });
  console.error(err);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Lỗi máy chủ' } });
}
