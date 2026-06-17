import crypto from "crypto";
import { isValidObjectId } from "mongoose";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Device } from "../models/device.model.js";
import { Greenhouse } from "../models/greenhouse.model.js";
import { SensorData } from "../models/sensordata.model.js";
import { ControlLog } from "../models/controllog.model.js";

const HEALTHY_HEARTBEAT_WINDOW_MS = 60 * 1000;
const OFFLINE_TIMEOUT_MS = 5 * 60 * 1000;

const getDefaultActuator = (actuatorId = "pump-1") => ({
    actuatorId,
    label: "Water Pump",
    status: "off"
});

const getDeviceRuntimeHealth = (device, nowMs = Date.now()) => {
    const lastSeenMs = device?.lastSeen ? new Date(device.lastSeen).getTime() : 0;
    const offlineMinutes = lastSeenMs ? Math.max(0, Math.floor((nowMs - lastSeenMs) / 60000)) : null;

    if (device?.status !== "online" || !lastSeenMs) {
        return {
            runtimeStatus: "offline",
            heartbeat: "offline",
            offlineMinutes,
        };
    }

    const elapsedMs = Math.max(0, nowMs - lastSeenMs);

    if (elapsedMs <= HEALTHY_HEARTBEAT_WINDOW_MS) {
        return {
            runtimeStatus: "online",
            heartbeat: "healthy",
            offlineMinutes,
        };
    }

    if (elapsedMs <= OFFLINE_TIMEOUT_MS) {
        return {
            runtimeStatus: "online",
            heartbeat: "stale",
            offlineMinutes,
        };
    }

    return {
        runtimeStatus: "offline",
        heartbeat: "offline",
        offlineMinutes,
    };
};

const validateOwnershipByDeviceId = async (customDeviceId, userId) => {
    const lookupValue = String(customDeviceId ?? "").trim();
    const query = isValidObjectId(lookupValue)
        ? { $or: [{ _id: lookupValue }, { deviceId: lookupValue.toLowerCase() }] }
        : { deviceId: lookupValue.toLowerCase() };

    const device = await Device.findOne(query).populate("greenhouse", "owner");
    
    if (!device) {
        throw new ApiError(404, "Device not found with this ID");
    }
    
    if (!device.greenhouse || device.greenhouse.owner.toString() !== userId.toString()) {
        throw new ApiError(403, "Access Denied: You do not own this device");
    }
    return device;
};
const addDevice = asyncHandler(async (req, res) => {
    const { deviceId, name, type, greenhouseId } = req.body;

    const normalizedDeviceId = typeof deviceId === "string" ? deviceId.trim().toLowerCase() : "";
    const normalizedName = typeof name === "string" ? name.trim() : "";
    const normalizedType = typeof type === "string" ? type.trim().toLowerCase() : "";
    const normalizedGreenhouseId =
        typeof greenhouseId === "string"
            ? greenhouseId.trim()
            : String(greenhouseId ?? "").trim();

    if (!normalizedDeviceId || !normalizedName || !normalizedType || !normalizedGreenhouseId) {
        throw new ApiError(400, "All fields (deviceId, name, type, greenhouseId) are required");
    }

    if (!isValidObjectId(normalizedGreenhouseId)) throw new ApiError(400, "Invalid greenhouse Id format");

    const validTypes = ["sensor", "actuator", "hybrid"];
    if (!validTypes.includes(normalizedType)) {
        throw new ApiError(400, `Type must be one of: ${validTypes.join(", ")}`);
    }

    const greenhouseOwner = await Greenhouse.exists({ _id: normalizedGreenhouseId, owner: req.user._id });
    if (!greenhouseOwner) throw new ApiError(403, "Unauthorized: Greenhouse not found or not owned by you");

    const plainApiKey = crypto.randomBytes(20).toString("hex");

    try {
        const device = await Device.create({
            deviceId: normalizedDeviceId,
            type: normalizedType,
            name: normalizedName,
            actuators: normalizedType === "sensor" ? [] : [getDefaultActuator()],
            apiKey: plainApiKey,
            greenhouse: normalizedGreenhouseId,
        });

        const responseData = device.toObject();
        delete responseData.apiKey;
        responseData.plainApiKey = plainApiKey;

        return res.status(201).json(new ApiResponse(201, responseData, "Device added. Save your API key!"));
    } catch (error) {
        if (error.code === 11000) throw new ApiError(400, "Hardware ID already registered");
        throw error;
    }
});
const getGreenhouseDevices = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.params;
    if (!isValidObjectId(greenhouseId)) throw new ApiError(400, "Invalid greenhouse Id");

    const greenhouseExists = await Greenhouse.exists({ _id: greenhouseId, owner: req.user._id });
    if (!greenhouseExists) throw new ApiError(404, "Greenhouse not found or unauthorized");

    const nowMs = Date.now();
    const devices = await Device.find({ greenhouse: greenhouseId }).select("-apiKey").sort({ createdAt: -1 }).lean();

    const statusUpdates = [];
    const normalizedDevices = devices.map((device) => {
        const health = getDeviceRuntimeHealth(device, nowMs);
        if (device.status !== health.runtimeStatus) {
            statusUpdates.push({ _id: device._id, status: health.runtimeStatus });
        }

        return {
            ...device,
            status: health.runtimeStatus,
            heartbeat: health.heartbeat,
            offlineMinutes: health.offlineMinutes,
        };
    });

    if (statusUpdates.length > 0) {
        await Promise.all(
            statusUpdates.map((update) =>
                Device.updateOne(
                    { _id: update._id },
                    { $set: { status: update.status } }
                )
            )
        );
    }

    return res.status(200).json(new ApiResponse(200, normalizedDevices, "Devices fetched"));
});

const getGreenhouseDeviceHealth = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.params;
    if (!isValidObjectId(greenhouseId)) throw new ApiError(400, "Invalid greenhouse Id");

    const greenhouseExists = await Greenhouse.exists({ _id: greenhouseId, owner: req.user._id });
    if (!greenhouseExists) throw new ApiError(404, "Greenhouse not found or unauthorized");

    const nowMs = Date.now();
    const devices = await Device.find({ greenhouse: greenhouseId })
        .select("name deviceId type status lastSeen")
        .sort({ createdAt: -1 })
        .lean();

    const statusUpdates = [];
    const healthDevices = devices.map((device) => {
        const health = getDeviceRuntimeHealth(device, nowMs);
        if (device.status !== health.runtimeStatus) {
            statusUpdates.push({ _id: device._id, status: health.runtimeStatus });
        }

        return {
            ...device,
            status: health.runtimeStatus,
            offlineMinutes: health.offlineMinutes,
            heartbeat: health.heartbeat,
        };
    });

    if (statusUpdates.length > 0) {
        await Promise.all(
            statusUpdates.map((update) =>
                Device.updateOne(
                    { _id: update._id },
                    { $set: { status: update.status } }
                )
            )
        );
    }

    const summary = healthDevices.reduce(
        (acc, device) => {
            if (device.heartbeat === "healthy") acc.healthy += 1;
            else if (device.heartbeat === "stale") acc.stale += 1;
            else acc.offline += 1;
            return acc;
        },
        { total: healthDevices.length, healthy: 0, stale: 0, offline: 0 }
    );

    return res.status(200).json(
        new ApiResponse(200, { summary, devices: healthDevices }, "Device health fetched")
    );
});
const updateDevice = asyncHandler(async (req, res) => {
    const { deviceId } = req.params;
    const { name, configuration } = req.body;
    const device = await validateOwnershipByDeviceId(deviceId, req.user._id);

    if (name) device.name = name.trim();
    if (configuration) {
        const { minThreshold, maxThreshold, updateInterval } = configuration;
        if (updateInterval >= 10) device.configuration.updateInterval = updateInterval;
        
        const newMin = minThreshold ?? device.configuration.minThreshold;
        const newMax = maxThreshold ?? device.configuration.maxThreshold;
        if (newMin >= newMax) throw new ApiError(400, "Logic Conflict: Min >= Max");

        if (minThreshold !== undefined) device.configuration.minThreshold = minThreshold;
        if (maxThreshold !== undefined) device.configuration.maxThreshold = maxThreshold;
    }

    await device.save();
    return res.status(200).json(new ApiResponse(200, device, "Updated via deviceId"));
});
const deleteDevice = asyncHandler(async (req, res) => {
    const { deviceId } = req.params;
    const device = await validateOwnershipByDeviceId(deviceId, req.user._id);

    await Promise.all([
        SensorData.deleteMany({ device: device._id }),
        ControlLog.deleteMany({ device: device._id }),
        device.deleteOne()
    ]);

    return res.status(200).json(new ApiResponse(200, {}, "Device deleted"));
});
const getDeviceById = asyncHandler(async (req, res) => {
    const { deviceId } = req.params;
    const lookupValue = String(deviceId ?? "").trim();

    const query = isValidObjectId(lookupValue)
        ? { $or: [{ _id: lookupValue }, { deviceId: lookupValue.toLowerCase() }] }
        : { deviceId: lookupValue.toLowerCase() };

    const device = await Device.findOne(query)
        .select("-apiKey")
        .populate("greenhouse", "name owner status")
        .lean();

    if (!device || device.greenhouse.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(404, "Device not found or unauthorized");
    }

    const health = getDeviceRuntimeHealth(device);
    if (device.status !== health.runtimeStatus) {
        await Device.updateOne(
            { _id: device._id },
            { $set: { status: health.runtimeStatus } }
        );
    }

    const normalizedDevice = {
        ...device,
        status: health.runtimeStatus,
        heartbeat: health.heartbeat,
        offlineMinutes: health.offlineMinutes,
    };

    return res.status(200).json(new ApiResponse(200, normalizedDevice, "Fetched via deviceId"));
});
const getDeviceStateForHardware = asyncHandler(async (req, res) => {
    const hardwareId = req.params.deviceId?.trim();
    const apiKey = req.headers["x-api-key"]?.trim();

    if (!hardwareId || !apiKey) throw new ApiError(400, "Credentials required");

    const device = await Device.findOne({ deviceId: hardwareId }).select("+apiKey actuators");
    
    if (!device || !(await device.isApiKeyCorrect(apiKey))) {
        throw new ApiError(401, "Hardware unauthorized");
    }

    return res.status(200).json(new ApiResponse(200, { actuators: device.actuators }, "State fetched"));
});
const toggleActuatorState = asyncHandler(async (req, res) => {
    const { deviceId, actuatorId } = req.params;
    const { status } = req.body;

    if (!["on", "off"].includes(status)) throw new ApiError(400, "Invalid status");
    const ownedDevice = await validateOwnershipByDeviceId(deviceId, req.user._id);
    if (ownedDevice.type === "sensor") throw new ApiError(400, "Sensor-only nodes have no actuator controls");

    const normalizedActuatorId = String(actuatorId ?? "").trim();
    if (!normalizedActuatorId) throw new ApiError(400, "Actuator ID is required");

    let device = await Device.findOneAndUpdate(
        { _id: ownedDevice._id, "actuators.actuatorId": normalizedActuatorId },
        { $set: { "actuators.$.status": status } },
        { new: true }
    );

    // Backfill legacy nodes that were created without any actuator entries.
    if (!device && (!Array.isArray(ownedDevice.actuators) || ownedDevice.actuators.length === 0)) {
        device = await Device.findByIdAndUpdate(
            ownedDevice._id,
            {
                $push: {
                    actuators: {
                        ...getDefaultActuator(normalizedActuatorId),
                        status
                    }
                }
            },
            { new: true }
        );
    }

    if (!device) throw new ApiError(404, "Actuator not found");

    return res.status(200).json(new ApiResponse(200, {}, `Actuator ${normalizedActuatorId} set to ${status}`));
});

const updateStateFromHardware = asyncHandler(async (req, res) => {
    const { deviceId, actuatorId } = req.params;
    const { status } = req.body;
    const apiKey = req.headers["x-api-key"]?.trim();

    if (!deviceId || !apiKey || !actuatorId || !status) {
        throw new ApiError(400, "Missing credentials or status data");
    }

    const device = await Device.findOne({ deviceId }).select("+apiKey actuators");

    if (!device || !(await device.isApiKeyCorrect(apiKey))) {
        throw new ApiError(401, "Hardware unauthorized");
    }

    let updatedDevice = await Device.findOneAndUpdate(
        { deviceId: deviceId, "actuators.actuatorId": actuatorId },
        { 
            $set: { "actuators.$.status": status, status: "online", lastSeen: new Date() } 
        },
        { new: true }
    );

    if (!updatedDevice && (!Array.isArray(device.actuators) || device.actuators.length === 0)) {
        updatedDevice = await Device.findOneAndUpdate(
            { _id: device._id },
            {
                $set: { status: "online", lastSeen: new Date() },
                $push: {
                    actuators: {
                        ...getDefaultActuator(actuatorId),
                        status
                    }
                }
            },
            { new: true }
        );
    }

    if (!updatedDevice) throw new ApiError(404, "Actuator not found");

    return res.status(200).json(new ApiResponse(200, {}, "Hardware state synced"));
});

export {
    addDevice,
    getGreenhouseDevices,
    getGreenhouseDeviceHealth,
    updateDevice,
    deleteDevice,
    getDeviceById,
    getDeviceStateForHardware,
    toggleActuatorState,
    updateStateFromHardware,
};
