import { Router } from "express";
import { exportGreenhouseTelemetryCsv, getReportSummary } from "../controllers/report.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(verifyJWT);
router.route("/greenhouse/:greenhouseId/telemetry.csv").get(exportGreenhouseTelemetryCsv);
router.route("/greenhouse/:greenhouseId/summary").get(getReportSummary);

export default router;
