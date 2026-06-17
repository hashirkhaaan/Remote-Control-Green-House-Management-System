import { Router } from "express";
import {
    getAutomationRules,
    createAutomationRule,
    updateAutomationRule,
    deleteAutomationRule,
} from "../controllers/automationrule.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyJWT);
router.route("/").get(getAutomationRules).post(createAutomationRule);
router.route("/:ruleId").patch(updateAutomationRule).delete(deleteAutomationRule);

export default router;
