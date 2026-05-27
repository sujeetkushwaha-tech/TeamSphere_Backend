
import { Router } from "express";
import {
  getTasks, getTaskById, createTask, updateTask, deleteTask,
  addComment, deleteComment,
} from "../task/task.controller";
import { tenantGuard, requireRole } from "../../common/middlewares/tenant.middleware"

/**
 * Mounted at: /api/projects/:projectId/tasks
 * mergeParams: true — req.params.projectId available in controller
 */
const router = Router({ mergeParams: true });

router.use(tenantGuard);

router.get( "/",    getTasks);
router.post("/",    requireRole("admin", "manager"), createTask);
router.get( "/:id", getTaskById);
router.patch("/:id", updateTask);  // role check is inside controller (employee = status only)
router.delete("/:id", requireRole("admin", "manager"), deleteTask);

// Comments — all roles
router.post(  "/:id/comments",             addComment);
router.delete("/:id/comments/:commentId",  deleteComment);

export default router;