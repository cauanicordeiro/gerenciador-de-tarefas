import type { NextFunction, Request, Response } from "express";
import { ZodError, type ZodSchema } from "zod";
import { AppError } from "../lib/errors";

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ status: err.statusCode, message: err.message });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      status: 400,
      message: "Erro de validação",
      issues: err.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    });
  }

  console.error(err);
  return res.status(500).json({ status: 500, message: "Erro interno do servidor" });
}

export function validate(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({ body: req.body, params: req.params, query: req.query });
    if (!result.success) {
      throw result.error;
    }
    const parsed = result.data as { body?: unknown; params?: unknown; query?: unknown };
    if (parsed.body) req.body = parsed.body;
    if (parsed.params) req.params = parsed.params as Request["params"];
    if (parsed.query) {
      // req.query do Express é um getter (re-parseia a URL a cada acesso),
      // então a atribuição simples não persiste: definimos a propriedade.
      Object.defineProperty(req, "query", {
        value: parsed.query,
        writable: true,
        configurable: true,
      });
    }
    return next();
  };
}
