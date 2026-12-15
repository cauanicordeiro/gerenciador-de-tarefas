import { prisma } from "../lib/prisma";
import { AppError } from "../lib/errors";
import type { Role } from "../lib/constants";

interface Requester {
  id: string;
  role: Role;
}

const teamInclude = {
  members: {
    include: { user: { select: { id: true, name: true, email: true, role: true } } },
  },
  _count: { select: { tasks: true } },
} as const;

export async function createTeam(input: { name: string; description?: string }) {
  return prisma.team.create({ data: input, include: teamInclude });
}

export async function listTeams(requester: Requester) {
  // Admin enxerga todos os times; member, apenas os times dos quais participa.
  const where =
    requester.role === "admin"
      ? {}
      : { members: { some: { userId: requester.id } } };

  return prisma.team.findMany({ where, include: teamInclude, orderBy: { createdAt: "asc" } });
}

export async function getTeam(id: string, requester: Requester) {
  const team = await prisma.team.findUnique({ where: { id }, include: teamInclude });
  if (!team) throw new AppError("Time não encontrado", 404);

  assertTeamAccess(team.members.map((m) => m.userId), requester);
  return team;
}

export async function updateTeam(id: string, input: { name?: string; description?: string | null }) {
  await ensureTeamExists(id);
  return prisma.team.update({ where: { id }, data: input, include: teamInclude });
}

export async function deleteTeam(id: string) {
  await ensureTeamExists(id);
  await prisma.team.delete({ where: { id } });
}

export async function addMember(teamId: string, userId: string) {
  await ensureTeamExists(teamId);

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError("Usuário não encontrado", 404);

  const existing = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
  });
  if (existing) throw new AppError("Usuário já é membro deste time", 409);

  return prisma.teamMember.create({
    data: { teamId, userId },
    include: { user: { select: { id: true, name: true, email: true, role: true } } },
  });
}

export async function removeMember(teamId: string, userId: string) {
  await ensureTeamExists(teamId);

  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
  });
  if (!membership) throw new AppError("Usuário não é membro deste time", 404);

  await prisma.teamMember.delete({ where: { id: membership.id } });
}

async function ensureTeamExists(id: string) {
  const team = await prisma.team.findUnique({ where: { id } });
  if (!team) throw new AppError("Time não encontrado", 404);
  return team;
}

export function assertTeamAccess(memberIds: string[], requester: Requester) {
  if (requester.role !== "admin" && !memberIds.includes(requester.id)) {
    throw new AppError("Você não tem acesso a este time", 403);
  }
}

export async function assertUserBelongsToTeam(teamId: string, userId: string, requester: Requester) {
  if (requester.role === "admin") return;
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
  });
  if (!membership) throw new AppError("Você não tem acesso a este time", 403);
}
