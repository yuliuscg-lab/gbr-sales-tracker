import { Router } from "express";
import { materialController } from "../controllers/material.controller";
import { authenticate } from "../middlewares/auth.middleware";

const router = Router();

router.use(authenticate);

router.put("/bulk-prices", materialController.bulkUpdatePrices);
router.get("/", materialController.getAll);
router.get("/:id", materialController.getById);
router.post("/", materialController.create);
router.put("/:id", materialController.update);
router.delete("/:id", materialController.delete);

export default router;