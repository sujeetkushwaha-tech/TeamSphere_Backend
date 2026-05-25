import { Router } from "express";

const router = Router();

/**
 * @swagger
 * /auth/test:
 *   get:
 *     summary: Test API
 *     tags:
 *       - Auth
 *     responses:
 *       200:
 *         description: API Working
 */

router.get("/test", (req, res) => {
  res.json({
    message: "Auth Route Working"
  });
});

export default router;