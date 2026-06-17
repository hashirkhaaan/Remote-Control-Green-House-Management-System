import { Router } from "express";
import {
    getActiveAlerts,
    getAlertHistory,
    resolveAlert,
    resolveAlertsByGreenhouse,
} from "../controllers/alert.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyJWT);
router.route("/active").get(getActiveAlerts);
router.route("/history").get(getAlertHistory);
router.route("/:alertId/resolve").patch(resolveAlert);
router.route("/greenhouse/:greenhouseId/resolve-all").patch(resolveAlertsByGreenhouse);

export default router;
