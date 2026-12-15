import { Router } from "express";
import * as c from "./controllers/controllers";
import { ensureAdmin, ensureAuthenticated } from "./middlewares/auth";
import { validate } from "./middlewares/errorHandler";
import {
  addMemberSchema,
  createSessionSchema,
  createTaskSchema,
  createTeamSchema,
  createUserSchema,
  listTasksSchema,
  removeMemberSchema,
  taskIdParamsSchema,
  teamIdParamsSchema,
  updateTaskSchema,
  updateTeamSchema,
} from "./schemas/schemas";

export const routes = Router();

routes.get("/health", (_req, res) => {
  return res.json({ status: "ok", service: "gerenciador-de-tarefas" });
});

// Autenticação
routes.post("/users", validate(createUserSchema), c.createUser);
routes.post("/sessions", validate(createSessionSchema), c.createSession);

routes.use(ensureAuthenticated);

// Times — escrita restrita a admin
routes.post("/teams", ensureAdmin, validate(createTeamSchema), c.createTeam);
routes.get("/teams", c.listTeams);
routes.get("/teams/:id", validate(teamIdParamsSchema), c.getTeam);
routes.put("/teams/:id", ensureAdmin, validate(updateTeamSchema), c.updateTeam);
routes.delete("/teams/:id", ensureAdmin, validate(teamIdParamsSchema), c.deleteTeam);
routes.post("/teams/:id/members", ensureAdmin, validate(addMemberSchema), c.addMember);
routes.delete("/teams/:id/members/:userId", ensureAdmin, validate(removeMemberSchema), c.removeMember);

// Tarefas
routes.post("/tasks", validate(createTaskSchema), c.createTask);
routes.get("/tasks", validate(listTasksSchema), c.listTasks);
routes.get("/tasks/:id", validate(taskIdParamsSchema), c.getTask);
routes.put("/tasks/:id", validate(updateTaskSchema), c.updateTask);
routes.delete("/tasks/:id", validate(taskIdParamsSchema), c.deleteTask);
routes.get("/tasks/:id/history", validate(taskIdParamsSchema), c.getTaskHistory);
