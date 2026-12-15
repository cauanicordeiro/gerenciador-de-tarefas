import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "../lib/constants";

export const createUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, "Nome deve ter ao menos 2 caracteres"),
    email: z.string().trim().toLowerCase().email("E-mail inválido"),
    password: z.string().min(6, "Senha deve ter ao menos 6 caracteres"),
    role: z.enum(["admin", "member"]).optional().default("member"),
  }),
});

export const createSessionSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email("E-mail inválido"),
    password: z.string().min(1, "Senha é obrigatória"),
  }),
});

export const createTeamSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, "Nome do time deve ter ao menos 2 caracteres"),
    description: z.string().trim().optional(),
  }),
});

export const updateTeamSchema = z.object({
  params: z.object({ id: z.string().uuid("ID inválido") }),
  body: z.object({
    name: z.string().trim().min(2).optional(),
    description: z.string().trim().nullable().optional(),
  }),
});

export const teamIdParamsSchema = z.object({
  params: z.object({ id: z.string().uuid("ID inválido") }),
});

export const addMemberSchema = z.object({
  params: z.object({ id: z.string().uuid("ID inválido") }),
  body: z.object({ userId: z.string().uuid("ID de usuário inválido") }),
});

export const removeMemberSchema = z.object({
  params: z.object({
    id: z.string().uuid("ID inválido"),
    userId: z.string().uuid("ID de usuário inválido"),
  }),
});

export const createTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2, "Título deve ter ao menos 2 caracteres"),
    description: z.string().trim().optional(),
    status: z.enum(TASK_STATUSES).optional().default("pending"),
    priority: z.enum(TASK_PRIORITIES).optional().default("medium"),
    teamId: z.string().uuid("ID de time inválido"),
    assignedToId: z.string().uuid("ID de usuário inválido").nullable().optional(),
  }),
});

export const updateTaskSchema = z.object({
  params: z.object({ id: z.string().uuid("ID inválido") }),
  body: z
    .object({
      title: z.string().trim().min(2).optional(),
      description: z.string().trim().nullable().optional(),
      status: z.enum(TASK_STATUSES).optional(),
      priority: z.enum(TASK_PRIORITIES).optional(),
      assignedToId: z.string().uuid().nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "Informe ao menos um campo para atualizar",
    }),
});

export const taskIdParamsSchema = z.object({
  params: z.object({ id: z.string().uuid("ID inválido") }),
});

export const listTasksSchema = z.object({
  query: z.object({
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    teamId: z.string().uuid().optional(),
    assignedToId: z.string().uuid().optional(),
  }),
});
