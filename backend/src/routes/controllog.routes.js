import { Router } from "express";
import {
    sendControlCommand,
    getPendingCommand,
    updateCommandStatus,
    getDeviceControlHistory,
    logControlAction
} from "../controllers/controllog.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/poll").post(getPendingCommand);
router.route("/acknowledge").patch(updateCommandStatus);
router.use(verifyJWT); 
router.route("/").post(logControlAction);
router.route("/execute").post(sendControlCommand);
router.route("/history/:deviceId").get(getDeviceControlHistory);

export default router;
