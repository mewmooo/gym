import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

export const validate =
  (schema: ZodTypeAny, source: 'body' | 'query' | 'params' = 'body'): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(result.error);
    if (source === 'body') req.body = result.data;
    else if (source === 'query') Object.assign(req.query, result.data);
    else Object.assign(req.params, result.data);
    next();
  };
