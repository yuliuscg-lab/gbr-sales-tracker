import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { productController } from "../controllers/product.controller";
import { validate } from "../middlewares/validate.middleware";
import { createProductSchema, updateProductSchema } from "../validation/product.validator";

const router = Router();

router.use(authenticate);
router.post("/mass-upload", productController.massUpload);
router.get("/", productController.getAll);
router.get("/cost-alerts", productController.getCostAlerts);
router.get("/:id", productController.getById);
router.post("/", validate(createProductSchema), productController.create);
router.put("/:id", validate(updateProductSchema), productController.update);
router.delete("/:id", productController.delete);
router.post("/cost-alerts/dismiss", productController.dismissCostAlerts);

export default router;