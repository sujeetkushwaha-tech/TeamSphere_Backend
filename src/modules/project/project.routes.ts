import { Router } from "express";
import {
  getProjects, getProjectById, createProject,
  updateProject, addMembers, removeMember, deleteProject,
} from "../project/project.controller";
import { tenantGuard, requireRole } from "../../common/middlewares/tenant.middleware";

const router = Router();
router.use(tenantGuard);

router.get( "/",    getProjects);
router.post("/",    requireRole("admin", "manager"), createProject);
router.get( "/:id", getProjectById);
router.patch("/:id", requireRole("admin", "manager"), updateProject);
router.delete("/:id", requireRole("admin"),           deleteProject);

router.post(  "/:id/members",         requireRole("admin", "manager"), addMembers);
router.delete("/:id/members/:userId", requireRole("admin", "manager"), removeMember);

export default router;