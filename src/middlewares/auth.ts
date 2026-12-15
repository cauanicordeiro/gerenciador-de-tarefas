import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";
import { AppError } from "../lib/errors";
import type { Role } from "../lib/constants";

interface TokenPayload {
  sub: string;
  role: Role;
}

export function ensureAuthenticated(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    throw new AppError("Token de autenticação não informado", 401);
  }

  const [, token] = authHeader.split(" ");

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch {
    throw new AppError("Token de autenticação inválido", 401);
  }
}

export function ensureAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user.role !== "admin") {
    throw new AppError("Apenas administradores podem realizar esta ação", 403);
  }
  return next();
}
