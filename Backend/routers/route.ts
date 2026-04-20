import express from "express";
import {
  getCurrentUser,
  login,
  register,
} from "../controllers/auth.controller.js";
import { getDashboard } from "../controllers/dashboard.controller.js";
import { streamEvents } from "../controllers/events.controller.js";
import {
  addTeamMember,
  createTeam,
  listTeams,
} from "../controllers/team.controller.js";
import {
  createTask,
  listTasks,
  updateTask,
} from "../controllers/task.controller.js";
import { listUsers } from "../controllers/user.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const route = express.Router();

route.post("/auth/register", register);
route.post("/auth/login", login);
route.get("/events", streamEvents);

route.use(requireAuth);

route.get("/auth/me", getCurrentUser);
route.get("/users", listUsers);
route.get("/teams", listTeams);
route.post("/teams", requireRole("ADMIN"), createTeam);
route.post("/teams/:teamId/members", requireRole("ADMIN"), addTeamMember);

route.get("/tasks", listTasks);
route.post("/tasks", requireRole("ADMIN"), createTask);
route.patch("/tasks/:taskId", updateTask);

route.get("/dashboard", getDashboard);

export default route;
