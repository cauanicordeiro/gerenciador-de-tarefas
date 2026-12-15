import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";

export async function resetDatabase() {
  await prisma.taskHistory.deleteMany();
  await prisma.task.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.user.deleteMany();
}

interface TestUser {
  id: string;
  email: string;
  token: string;
}

export async function createUserAndLogin(
  overrides: { name?: string; email?: string; password?: string; role?: string } = {},
): Promise<TestUser> {
  const email = overrides.email ?? `user-${Math.random().toString(36).slice(2, 8)}@caucode.dev`;
  const password = overrides.password ?? "123456";

  const created = await request(app)
    .post("/users")
    .send({ name: overrides.name ?? "Usuário Teste", email, password, role: overrides.role ?? "member" });

  const session = await request(app).post("/sessions").send({ email, password });

  return { id: created.body.id, email, token: session.body.token };
}

export async function createTeamAsAdmin(adminToken: string, name = "Time Teste") {
  const response = await request(app)
    .post("/teams")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name, description: "Time criado nos testes" });
  return response.body;
}

export async function addMember(adminToken: string, teamId: string, userId: string) {
  return request(app)
    .post(`/teams/${teamId}/members`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ userId });
}
