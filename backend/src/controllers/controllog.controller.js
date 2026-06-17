import { ControlLog } from "../models/controllog.model.js";
import { Device } from "../models/device.model.js";
import { Greenhouse } from "../models/greenhouse.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { isValidObjectId } from "mongoose";

const PROCESSING_TIMEOUT_MS = 2 * 60 * 1000;
const DEVICE_OFFLINE_TIMEOUT_MS = 5 * 60 * 1000;
const sendControlCommand = asyncHandler(async (req, res) => {
    const { deviceId, value, message } = req.body;
    const action = String(req.body?.action ?? "").toLowerCase().trim();
    const userId = req.user?._id;

    if (!userId || !isValidObjectId(deviceId)) throw new ApiError(400, "Auth or Device ID missing");

    const validActions = ["start", "stop", "increase", "decrease"];
    if (!validActions.includes(action)) throw new ApiError(400, "Invalid action type");

    if (value !== undefined && typeof value !== 'number') {
        throw new ApiError(400, "Value must be a number");
    }

    const device = await Device.findById(deviceId).select("greenhouse status type lastSeen").lean();
    if (!device) throw new ApiError(404, "Device not found");
    if (device.type === "sensor") throw new ApiError(400, "Sensors cannot receive commands");

    const nowMs = Date.now();
    const lastSeenMs = device.lastSeen ? new Date(device.lastSeen).getTime() : 0;
    const isAlive = lastSeenMs && (nowMs - lastSeenMs) <= DEVICE_OFFLINE_TIMEOUT_MS;

    if (!isAlive || device.status === "offline") {
        if (device.status !== "offline") {
            await Device.updateOne(
                { _id: device._id },
                { $set: { status: "offline" } }
            );
        }

        throw new ApiError(400, "Device is offline");
    }

    const hasAccess = await Greenhouse.exists({ _id: device.greenhouse, owner: userId });
    if (!hasAccess) throw new ApiError(403, "Access denied: Ownership mismatch");

    const log = await ControlLog.create({
        device: deviceId, 
        action,
        value: ["increase", "decrease"].includes(action) ? (value ?? 0) : undefined,
        message: (typeof message === "string" ? message.trim().substring(0, 200) : "") || `Command: ${action}`,
        triggeredBy: "user"
    });

    return res.status(201).json(new ApiResponse(201, log, "Command queued"));
});
const getPendingCommand = asyncHandler(async (req, res) => {
    const hardwareId = String(req.body?.hardwareId ?? "").trim();
    const plainApiKey = String(req.body?.apiKey ?? "").trim();

    if (!hardwareId || !plainApiKey) throw new ApiError(400, "Hardware credentials required");

    const device = await Device.findOne({ deviceId: hardwareId }).select("+apiKey status lastSeen");
    if (!device || !(await device.isApiKeyCorrect(plainApiKey))) {
        throw new ApiError(401, "Hardware unauthorized");
    }

    const now = new Date();
    const lastSeenTime = device.lastSeen ? new Date(device.lastSeen).getTime() : 0;
    
    if (device.status !== "online" || (now.getTime() - lastSeenTime) > 60000) {
        await Device.updateOne(
            { _id: device._id },
            { $set: { status: "online", lastSeen: now } }
        );
    }

    const staleAt = new Date(Date.now() - PROCESSING_TIMEOUT_MS);
    const command = await ControlLog.findOneAndUpdate(
        { 
            device: device._id, 
            $or: [
                { status: "pending" },
                { status: "processing", updatedAt: { $lt: staleAt } }
            ]
        },
        { $set: { status: "processing", updatedAt: now } }, 
        { sort: { createdAt: 1 }, new: true } 
    ).select("_id action value message").lean();

    return res.status(200).json(
        new ApiResponse(200, command || {}, command ? "Task assigned" : "No pending commands")
    );
});
const updateCommandStatus = asyncHandler(async (req, res) => {
    const { logId, message } = req.body;
    const status = String(req.body?.status ?? "").toLowerCase().trim();
    const hardwareId = String(req.body?.hardwareId ?? "").trim();
    const plainApiKey = String(req.body?.apiKey ?? "").trim();

    if (!isValidObjectId(logId) || !hardwareId || !plainApiKey) throw new ApiError(400, "Data missing");
    if (!["success", "failed"].includes(status)) throw new ApiError(400, "Terminal status required");

    const device = await Device.findOne({ deviceId: hardwareId }).select("+apiKey status lastSeen");
    if (!device || !(await device.isApiKeyCorrect(plainApiKey))) {
        throw new ApiError(401, "Hardware verification failed");
    }

    const now = new Date();
    if (device.status !== "online" || (now.getTime() - new Date(device.lastSeen || 0).getTime()) > 60000) {
        await Device.updateOne({ _id: device._id }, { $set: { status: "online", lastSeen: now } });
    }

    const updatePayload = { status, updatedAt: now }; 
    if (typeof message === "string" && message.trim() !== "") {
        updatePayload.message = message.trim().substring(0, 200);
    }

    const updatedLog = await ControlLog.findOneAndUpdate(
        { _id: logId, device: device._id, status: "processing" }, 
        { $set: updatePayload },
        { new: true }
    ).select("_id status").lean();

    if (!updatedLog) throw new ApiError(409, "Sync failed: Already finalized or mismatch");

    return res.status(200).json(new ApiResponse(200, updatedLog, "State synced"));
});
const getDeviceControlHistory = asyncHandler(async (req, res) => {
    const { deviceId } = req.params;
    const userId = req.user?._id;

    if (!userId || !isValidObjectId(deviceId)) throw new ApiError(400, "Invalid context");
    const device = await Device.findById(deviceId).populate("greenhouse", "owner").select("greenhouse").lean();
    if (!device) throw new ApiError(404, "Device not found");
    if (!device.greenhouse || String(device.greenhouse.owner) !== String(userId)) {
        throw new ApiError(403, "Access denied: Unauthorized access to history");
    }
    const logs = await ControlLog.find({ device: deviceId })
        .sort({ createdAt: -1 })
        .limit(20)
        .select("action value status message createdAt triggeredBy")
        .lean();

    return res.status(200).json(new ApiResponse(200, logs, "History fetched"));
});
const logControlAction = asyncHandler(async (req, res) => {
    const { deviceId, action, message } = req.body;

    if (!deviceId || !action) {
        throw new ApiError(400, "Device ID and Action are required for logging");
    }
    const log = await ControlLog.create({
        device: deviceId,
        action: action,
        triggeredBy: "user",
        message: message || `Manual override: ${action}`,
    });

    return res.status(201).json(
        new ApiResponse(201, log, "Action logged successfully")
    );
});
export { 
    sendControlCommand,
    getPendingCommand,
    updateCommandStatus,
    getDeviceControlHistory,
    logControlAction
}
