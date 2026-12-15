import type { Request, Response } from "express";
import * as authService from "../services/authService";
import * as teamsService from "../services/teamsService";
import * as tasksService from "../services/tasksService";

export async function createUser(req: Request, res: Response) {
  const user = await authService.createUser(req.body);
  return res.status(201).json(user);
}

export async function createSession(req: Request, res: Response) {
  const result = await authService.authenticate(req.body);
  return res.json(result);
}

export async function createTeam(req: Request, res: Response) {
  const team = await teamsService.createTeam(req.body);
  return res.status(201).json(team);
}

export async function listTeams(req: Request, res: Response) {
  const teams = await teamsService.listTeams(req.user);
  return res.json(teams);
}

export async function getTeam(req: Request, res: Response) {
  const team = await teamsService.getTeam(req.params.id, req.user);
  return res.json(team);
}

export async function updateTeam(req: Request, res: Response) {
  const team = await teamsService.updateTeam(req.params.id, req.body);
  return res.json(team);
}

export async function deleteTeam(req: Request, res: Response) {
  await teamsService.deleteTeam(req.params.id);
  return res.status(204).send();
}

export async function addMember(req: Request, res: Response) {
  const member = await teamsService.addMember(req.params.id, req.body.userId);
  return res.status(201).json(member);
}

export async function removeMember(req: Request, res: Response) {
  await teamsService.removeMember(req.params.id, req.params.userId);
  return res.status(204).send();
}

export async function createTask(req: Request, res: Response) {
  const task = await tasksService.createTask(req.body, req.user);
  return res.status(201).json(task);
}

export async function listTasks(req: Request, res: Response) {
  const tasks = await tasksService.listTasks(req.query, req.user);
  return res.json(tasks);
}

export async function getTask(req: Request, res: Response) {
  const task = await tasksService.getTask(req.params.id, req.user);
  return res.json(task);
}

export async function updateTask(req: Request, res: Response) {
  const task = await tasksService.updateTask(req.params.id, req.body, req.user);
  return res.json(task);
}

export async function deleteTask(req: Request, res: Response) {
  await tasksService.deleteTask(req.params.id, req.user);
  return res.status(204).send();
}

export async function getTaskHistory(req: Request, res: Response) {
  const history = await tasksService.getTaskHistory(req.params.id, req.user);
  return res.json(history);
}
