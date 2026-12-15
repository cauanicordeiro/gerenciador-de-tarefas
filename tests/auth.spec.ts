import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { resetDatabase } from "./helpers";

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Autenticação", () => {
  it("cadastra um usuário e não expõe a senha", async () => {
    const response = await request(app)
      .post("/users")
      .send({ name: "Cauani", email: "cauani@caucode.dev", password: "123456" });

    expect(response.status).toBe(201);
    expect(response.body.email).toBe("cauani@caucode.dev");
    expect(response.body.role).toBe("member");
    expect(response.body.passwordHash).toBeUndefined();
  });

  it("rejeita e-mail duplicado com 409", async () => {
    await request(app)
      .post("/users")
      .send({ name: "Cauani", email: "cauani@caucode.dev", password: "123456" });

    const response = await request(app)
      .post("/users")
      .send({ name: "Outra", email: "cauani@caucode.dev", password: "123456" });

    expect(response.status).toBe(409);
  });

  it("valida os dados de entrada com Zod", async () => {
    const response = await request(app)
      .post("/users")
      .send({ name: "C", email: "nao-e-email", password: "123" });

    expect(response.status).toBe(400);
    expect(response.body.issues.length).toBeGreaterThan(0);
  });

  it("faz login e retorna um token JWT", async () => {
    await request(app)
      .post("/users")
      .send({ name: "Cauani", email: "cauani@caucode.dev", password: "123456", role: "admin" });

    const response = await request(app)
      .post("/sessions")
      .send({ email: "cauani@caucode.dev", password: "123456" });

    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user.role).toBe("admin");
  });

  it("rejeita senha errada com 401", async () => {
    await request(app)
      .post("/users")
      .send({ name: "Cauani", email: "cauani@caucode.dev", password: "123456" });

    const response = await request(app)
      .post("/sessions")
      .send({ email: "cauani@caucode.dev", password: "senha-errada" });

    expect(response.status).toBe(401);
  });

  it("bloqueia rotas protegidas sem token", async () => {
    const response = await request(app).get("/teams");
    expect(response.status).toBe(401);
  });

  it("responde o health check", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });
});
