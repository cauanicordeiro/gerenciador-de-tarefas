import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import { assertUserBelongsToTeam } from "./teamsService";
import type { Role, TaskPriority, TaskStatus } from "../lib/constants";

interface Requester {
  id: string;
  role: Role;
}

const taskInclude = {
  team: { select: { id: true, name: true } },
  assignedTo: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true, email: true } },
} as const;

interface CreateTaskInput {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  teamId: string;
  assignedToId?: string | null;
}

export async function createTask(input: CreateTaskInput, requester: Requester) {
  const team = await prisma.team.findUnique({ where: { id: input.teamId } });
  if (!team) throw new AppError("Time não encontrado", 404);

  await assertUserBelongsToTeam(input.teamId, requester.id, requester);
  if (input.assignedToId) {
    await assertAssigneeIsMember(input.teamId, input.assignedToId);
  }

  return prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: { ...input, createdById: requester.id },
      include: taskInclude,
    });

    await tx.taskHistory.create({
      data: {
        taskId: task.id,
        field: "created",
        oldValue: null,
        newValue: task.title,
        changedById: requester.id,
      },
    });

    return task;
  });
}

interface ListTasksFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
  teamId?: string;
  assignedToId?: string;
}

export async function listTasks(filters: ListTasksFilters, requester: Requester) {
  // Member só enxerga tarefas dos times dele; admin enxerga tudo.
  const teamFilter =
    requester.role === "admin"
      ? filters.teamId
        ? { teamId: filters.teamId }
        : {}
      : {
          team: { members: { some: { userId: requester.id } } },
          ...(filters.teamId ? { teamId: filters.teamId } : {}),
        };

  return prisma.task.findMany({
    where: {
      ...teamFilter,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.priority ? { priority: filters.priority } : {}),
      ...(filters.assignedToId ? { assignedToId: filters.assignedToId } : {}),
    },
    include: taskInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function getTask(id: string, requester: Requester) {
  const task = await prisma.task.findUnique({ where: { id }, include: taskInclude });
  if (!task) throw new AppError("Tarefa não encontrada", 404);

  await assertUserBelongsToTeam(task.teamId, requester.id, requester);
  return task;
}

interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignedToId?: string | null;
}

const TRACKED_FIELDS = ["title", "description", "status", "priority", "assignedToId"] as const;

export async function updateTask(id: string, input: UpdateTaskInput, requester: Requester) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw new AppError("Tarefa não encontrada", 404);

  await assertUserBelongsToTeam(task.teamId, requester.id, requester);
  if (input.assignedToId) {
    await assertAssigneeIsMember(task.teamId, input.assignedToId);
  }

  // Registra no histórico apenas os campos que realmente mudaram.
  const changes = TRACKED_FIELDS.filter(
    (field) => input[field] !== undefined && input[field] !== task[field],
  ).map((field) => ({
    taskId: task.id,
    field: field === "assignedToId" ? "assignedTo" : field,
    oldValue: task[field] ?? null,
    newValue: input[field] ?? null,
    changedById: requester.id,
  }));

  return prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id },
      data: input,
      include: taskInclude,
    });

    if (changes.length > 0) {
      await tx.taskHistory.createMany({ data: changes });
    }

    return updated;
  });
}

export async function deleteTask(id: string, requester: Requester) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw new AppError("Tarefa não encontrada", 404);

  await assertUserBelongsToTeam(task.teamId, requester.id, requester);
  await prisma.task.delete({ where: { id } });
}

export async function getTaskHistory(id: string, requester: Requester) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw new AppError("Tarefa não encontrada", 404);

  await assertUserBelongsToTeam(task.teamId, requester.id, requester);

  return prisma.taskHistory.findMany({
    where: { taskId: id },
    include: { changedBy: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });
}

async function assertAssigneeIsMember(teamId: string, userId: string) {
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
  });
  if (!membership) {
    throw new AppError("O responsável precisa ser membro do time da tarefa", 400);
  }
}
