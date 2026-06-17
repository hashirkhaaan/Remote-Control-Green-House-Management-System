import { Router } from "express";
import {
    logSensorData,
    getDeviceSensorHistory,
    getLatestSensorData
} from "../controllers/sensordata.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js"; 

const router = Router();
router.route("/").post(logSensorData);
router.use(verifyJWT); 

router.route("/:deviceId/latest").get(getLatestSensorData);
router.route("/:deviceId/history").get(getDeviceSensorHistory);

export default router;
