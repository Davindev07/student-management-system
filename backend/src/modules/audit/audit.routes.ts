import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { AuditLogModel } from "../core/models.js";

export function createAuditRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", requirePermission("audit:read"), async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 25));
      const filter: Record<string, unknown> = { institutionId: req.auth!.institutionId };
      if (typeof req.query.outcome === "string" && ["success", "denied", "failure"].includes(req.query.outcome)) {
        filter.outcome = req.query.outcome;
      }

      const [data, totalItems] = await Promise.all([
        AuditLogModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * pageSize)
          .limit(pageSize)
          .lean(),
        AuditLogModel.countDocuments(filter)
      ]);

      res.json({
        data,
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / pageSize))
        }
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
