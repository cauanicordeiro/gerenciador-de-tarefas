import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function main() {
  const passwordHash = await bcrypt.hash("123456", 8);

  const admin = await prisma.user.upsert({
    where: { email: "admin@caucode.dev" },
    update: {},
    create: { name: "Cauani (admin)", email: "admin@caucode.dev", passwordHash, role: "admin" },
  });

  const member1 = await prisma.user.upsert({
    where: { email: "ana@caucode.dev" },
    update: {},
    create: { name: "Ana Dev", email: "ana@caucode.dev", passwordHash, role: "member" },
  });

  const member2 = await prisma.user.upsert({
    where: { email: "bruno@caucode.dev" },
    update: {},
    create: { name: "Bruno Dev", email: "bruno@caucode.dev", passwordHash, role: "member" },
  });

  const existingTeam = await prisma.team.findFirst({ where: { name: "Time caucode_" } });
  const team =
    existingTeam ??
    (await prisma.team.create({
      data: { name: "Time caucode_", description: "Time de exemplo do seed" },
    }));

  for (const user of [admin, member1, member2]) {
    await prisma.teamMember.upsert({
      where: { teamId_userId: { teamId: team.id, userId: user.id } },
      update: {},
      create: { teamId: team.id, userId: user.id },
    });
  }

  const taskCount = await prisma.task.count({ where: { teamId: team.id } });
  if (taskCount === 0) {
    const tasks = [
      { title: "Configurar o repositório", status: "completed", priority: "high", assignedToId: member1.id },
      { title: "Criar a tela de login", status: "in_progress", priority: "high", assignedToId: member1.id },
      { title: "Escrever testes da API", status: "pending", priority: "medium", assignedToId: member2.id },
      { title: "Revisar o README", status: "pending", priority: "low", assignedToId: null },
    ];

    for (const data of tasks) {
      const task = await prisma.task.create({
        data: { ...data, teamId: team.id, createdById: admin.id },
      });
      await prisma.taskHistory.create({
        data: { taskId: task.id, field: "created", newValue: task.title, changedById: admin.id },
      });
    }
  }

  console.log("Seed concluído:");
  console.log("  admin@caucode.dev / 123456 (admin)");
  console.log("  ana@caucode.dev / 123456 (member)");
  console.log("  bruno@caucode.dev / 123456 (member)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
