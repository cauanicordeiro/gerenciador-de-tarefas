import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { addMember, createTeamAsAdmin, createUserAndLogin, resetDatabase } from "./helpers";

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function setupTeamWithMembers() {
  const admin = await createUserAndLogin({ role: "admin" });
  const member = await createUserAndLogin();
  const outsider = await createUserAndLogin();
  const team = await createTeamAsAdmin(admin.token);
  await addMember(admin.token, team.id, member.id);
  return { admin, member, outsider, team };
}

async function createTask(token: string, teamId: string, overrides: Record<string, unknown> = {}) {
  return request(app)
    .post("/tasks")
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Tarefa de teste", teamId, ...overrides });
}

describe("Tarefas", () => {
  it("membro cria uma tarefa e o histórico registra a criação", async () => {
    const { member, team } = await setupTeamWithMembers();

    const created = await createTask(member.token, team.id, { priority: "high" });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe("pending");

    const history = await request(app)
      .get(`/tasks/${created.body.id}/history`)
      .set("Authorization", `Bearer ${member.token}`);

    expect(history.body).toHaveLength(1);
    expect(history.body[0].field).toBe("created");
    expect(history.body[0].changedBy.id).toBe(member.id);
  });

  it("quem não é do time não cria nem vê tarefas (403)", async () => {
    const { member, outsider, team } = await setupTeamWithMembers();

    const created = await createTask(outsider.token, team.id);
    expect(created.status).toBe(403);

    const task = await createTask(member.token, team.id);
    const fetched = await request(app)
      .get(`/tasks/${task.body.id}`)
      .set("Authorization", `Bearer ${outsider.token}`);
    expect(fetched.status).toBe(403);
  });

  it("não permite atribuir tarefa a quem não é membro do time", async () => {
    const { member, outsider, team } = await setupTeamWithMembers();

    const response = await createTask(member.token, team.id, { assignedToId: outsider.id });
    expect(response.status).toBe(400);
  });

  it("atualizar status e prioridade gera histórico com valores antigos e novos", async () => {
    const { member, team } = await setupTeamWithMembers();
    const task = await createTask(member.token, team.id);

    const updated = await request(app)
      .put(`/tasks/${task.body.id}`)
      .set("Authorization", `Bearer ${member.token}`)
      .send({ status: "in_progress", priority: "high" });
    expect(updated.status).toBe(200);

    const history = await request(app)
      .get(`/tasks/${task.body.id}/history`)
      .set("Authorization", `Bearer ${member.token}`);

    const fields = history.body.map((h: { field: string }) => h.field);
    expect(fields).toContain("status");
    expect(fields).toContain("priority");

    const statusChange = history.body.find((h: { field: string }) => h.field === "status");
    expect(statusChange.oldValue).toBe("pending");
    expect(statusChange.newValue).toBe("in_progress");
  });

  it("atualizar sem mudar nada não gera histórico novo", async () => {
    const { member, team } = await setupTeamWithMembers();
    const task = await createTask(member.token, team.id);

    await request(app)
      .put(`/tasks/${task.body.id}`)
      .set("Authorization", `Bearer ${member.token}`)
      .send({ status: "pending" });

    const history = await request(app)
      .get(`/tasks/${task.body.id}/history`)
      .set("Authorization", `Bearer ${member.token}`);
    expect(history.body).toHaveLength(1); // só o "created"
  });

  it("filtra tarefas por status, prioridade, time e responsável", async () => {
    const { admin, member, team } = await setupTeamWithMembers();
    const otherTeam = await createTeamAsAdmin(admin.token, "Outro time");
    await addMember(admin.token, otherTeam.id, member.id);

    await createTask(member.token, team.id, { title: "Tarefa A", status: "pending", priority: "high", assignedToId: member.id });
    await createTask(member.token, team.id, { title: "Tarefa B", status: "completed", priority: "low" });
    await createTask(member.token, otherTeam.id, { title: "Tarefa C", status: "pending", priority: "high" });

    const byStatus = await request(app)
      .get("/tasks?status=completed")
      .set("Authorization", `Bearer ${member.token}`);
    expect(byStatus.body).toHaveLength(1);
    expect(byStatus.body[0].title).toBe("Tarefa B");

    const byPriorityAndTeam = await request(app)
      .get(`/tasks?priority=high&teamId=${team.id}`)
      .set("Authorization", `Bearer ${member.token}`);
    expect(byPriorityAndTeam.body).toHaveLength(1);
    expect(byPriorityAndTeam.body[0].title).toBe("Tarefa A");

    const byAssignee = await request(app)
      .get(`/tasks?assignedToId=${member.id}`)
      .set("Authorization", `Bearer ${member.token}`);
    expect(byAssignee.body).toHaveLength(1);

    const all = await request(app).get("/tasks").set("Authorization", `Bearer ${member.token}`);
    expect(all.body).toHaveLength(3);
  });

  it("member não vê tarefas de times dos quais não participa na listagem", async () => {
    const { admin, member, outsider, team } = await setupTeamWithMembers();
    await createTask(member.token, team.id);

    const asOutsider = await request(app).get("/tasks").set("Authorization", `Bearer ${outsider.token}`);
    expect(asOutsider.body).toHaveLength(0);

    const asAdmin = await request(app).get("/tasks").set("Authorization", `Bearer ${admin.token}`);
    expect(asAdmin.body).toHaveLength(1);
  });

  it("exclui uma tarefa", async () => {
    const { member, team } = await setupTeamWithMembers();
    const task = await createTask(member.token, team.id);

    const deleted = await request(app)
      .delete(`/tasks/${task.body.id}`)
      .set("Authorization", `Bearer ${member.token}`);
    expect(deleted.status).toBe(204);

    const afterDelete = await request(app)
      .get(`/tasks/${task.body.id}`)
      .set("Authorization", `Bearer ${member.token}`);
    expect(afterDelete.status).toBe(404);
  });

  it("rejeita status inválido com 400", async () => {
    const { member, team } = await setupTeamWithMembers();
    const response = await createTask(member.token, team.id, { status: "fazendo" });
    expect(response.status).toBe(400);
  });
});
