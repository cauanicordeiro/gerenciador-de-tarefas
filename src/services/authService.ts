import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../env";
import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import type { Role } from "../lib/constants";

interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role?: Role;
}

export async function createUser({ name, email, password, role = "member" }: CreateUserInput) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError("E-mail já cadastrado", 409);
  }

  const passwordHash = await bcrypt.hash(password, 8);

  const user = await prisma.user.create({
    data: { name, email, passwordHash, role },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  return user;
}

interface AuthenticateInput {
  email: string;
  password: string;
}

export async function authenticate({ email, password }: AuthenticateInput) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Mensagem genérica de propósito: não revela se o e-mail existe.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError("E-mail ou senha inválidos", 401);
  }

  const token = jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: "7d",
  });

  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token,
  };
}
