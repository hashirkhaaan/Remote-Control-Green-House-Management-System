import { Router } from "express";
import {
    addDevice,
    getGreenhouseDevices,
    getGreenhouseDeviceHealth,
    updateDevice,
    deleteDevice,
    getDeviceById,
    getDeviceStateForHardware,
    toggleActuatorState,
    updateStateFromHardware
} from "../controllers/device.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();
router.route("/hardware/:deviceId/state").get(getDeviceStateForHardware);
router.route("/hardware/:deviceId/actuator/:actuatorId").patch(updateStateFromHardware);
router.use(verifyJWT);
router.route("/").post(addDevice);
router.route("/greenhouse/:greenhouseId").get(getGreenhouseDevices);
router.route("/health/greenhouse/:greenhouseId").get(getGreenhouseDeviceHealth);
router
    .route("/:deviceId")
    .get(getDeviceById)
    .patch(updateDevice)
    .delete(deleteDevice);
router.route("/:deviceId/actuator/:actuatorId").put(toggleActuatorState);

export default router;
