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

describe("Times", () => {
  it("admin cria um time", async () => {
    const admin = await createUserAndLogin({ role: "admin" });

    const response = await request(app)
      .post("/teams")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Time caucode_", description: "Time principal" });

    expect(response.status).toBe(201);
    expect(response.body.name).toBe("Time caucode_");
  });

  it("member NÃO pode criar time (403)", async () => {
    const member = await createUserAndLogin({ role: "member" });

    const response = await request(app)
      .post("/teams")
      .set("Authorization", `Bearer ${member.token}`)
      .send({ name: "Time proibido" });

    expect(response.status).toBe(403);
  });

  it("admin adiciona e remove membros", async () => {
    const admin = await createUserAndLogin({ role: "admin" });
    const member = await createUserAndLogin();
    const team = await createTeamAsAdmin(admin.token);

    const added = await addMember(admin.token, team.id, member.id);
    expect(added.status).toBe(201);

    const duplicated = await addMember(admin.token, team.id, member.id);
    expect(duplicated.status).toBe(409);

    const removed = await request(app)
      .delete(`/teams/${team.id}/members/${member.id}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(removed.status).toBe(204);

    const removedAgain = await request(app)
      .delete(`/teams/${team.id}/members/${member.id}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(removedAgain.status).toBe(404);
  });

  it("member só lista os times dos quais participa", async () => {
    const admin = await createUserAndLogin({ role: "admin" });
    const member = await createUserAndLogin();
    const teamA = await createTeamAsAdmin(admin.token, "Time A");
    await createTeamAsAdmin(admin.token, "Time B");
    await addMember(admin.token, teamA.id, member.id);

    const asMember = await request(app).get("/teams").set("Authorization", `Bearer ${member.token}`);
    expect(asMember.body).toHaveLength(1);
    expect(asMember.body[0].id).toBe(teamA.id);

    const asAdmin = await request(app).get("/teams").set("Authorization", `Bearer ${admin.token}`);
    expect(asAdmin.body).toHaveLength(2);
  });

  it("member não acessa time do qual não participa (403)", async () => {
    const admin = await createUserAndLogin({ role: "admin" });
    const outsider = await createUserAndLogin();
    const team = await createTeamAsAdmin(admin.token);

    const response = await request(app)
      .get(`/teams/${team.id}`)
      .set("Authorization", `Bearer ${outsider.token}`);

    expect(response.status).toBe(403);
  });

  it("admin atualiza e exclui um time", async () => {
    const admin = await createUserAndLogin({ role: "admin" });
    const team = await createTeamAsAdmin(admin.token);

    const updated = await request(app)
      .put(`/teams/${team.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Time renomeado" });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe("Time renomeado");

    const deleted = await request(app)
      .delete(`/teams/${team.id}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(deleted.status).toBe(204);

    const afterDelete = await request(app)
      .get(`/teams/${team.id}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(afterDelete.status).toBe(404);
  });
});
