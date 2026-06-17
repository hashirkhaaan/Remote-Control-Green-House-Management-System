import { SensorData } from "../models/sensordata.model.js";
import { Device } from "../models/device.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Greenhouse } from "../models/greenhouse.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { isValidObjectId } from "mongoose";
import { processTelemetrySideEffects } from "../utils/telemetryEngine.js";

const logSensorData = asyncHandler(async (req, res) => {

    const hardwareId = req.body?.deviceId?.toString().trim();
    const apiKey = req.headers["x-api-key"]?.toString().trim(); 

    if (!hardwareId || !apiKey) {
        throw new ApiError(400, "Hardware credentials (ID & API Key) are required");
    }

    const device = await Device.findOne({ deviceId: hardwareId }).select("+apiKey status greenhouse type actuators");

    if (!device || !(await device.isApiKeyCorrect(apiKey))) {
        throw new ApiError(401, "Hardware unauthorized: ID or API Key mismatch");
    }

    const parseSensorVal = (val) => {
        const parsed = parseFloat(val);
        return isNaN(parsed) ? undefined : parsed;
    };

    const temperature = parseSensorVal(req.body?.temperature);
    const humidity = parseSensorVal(req.body?.humidity);
    const soilMoisture = parseSensorVal(req.body?.soilMoisture);

    if (temperature === undefined && humidity === undefined && soilMoisture === undefined) {
        throw new ApiError(400, "Invalid sensor data: All values are empty");
    }
    const telemetryPayload = {
        temperature,
        humidity,
        soilMoisture,
    };

    try {
        await SensorData.create({
            device: device._id,
            temperature,
            humidity,
            soilMoisture,
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            throw new ApiError(400, `Data out of bounds: ${error.message}`);
        }
        throw error;
    }
    const now = new Date();
    Device.updateOne(
        { _id: device._id }, 
        { $set: { lastSeen: now, status: "online" } } 
    ).catch(err => console.error("Sync Error:", err));

    // Side-effects should never block telemetry ACK for hardware.
    processTelemetrySideEffects({
        device,
        telemetry: telemetryPayload,
    }).catch((error) => {
        console.error("Telemetry side-effect error:", error?.message || error);
    });

    return res.status(201).json(new ApiResponse(201, {}, "ACK"));
});

const getDeviceSensorHistory = asyncHandler(async (req, res) => {
    const deviceId = req.params.deviceId?.trim();
    const range = req.query.range?.trim() || "24h";
    const timezone = req.query.timezone?.trim() || "Asia/Karachi";

    if (!isValidObjectId(deviceId)) {
        throw new ApiError(400, "Invalid device Id format");
    }

    try {
        Intl.DateTimeFormat(undefined, { timeZone: timezone });
    } catch (error) {
        throw new ApiError(400, "Invalid timezone string provided");
    }

    const device = await Device.findById(deviceId).select("greenhouse").lean();

    if (!device) {
        throw new ApiError(404, "Device not found");
    }

    const hasAccess = await Greenhouse.exists({
        _id: device.greenhouse,
        owner: req.user._id,
    });

    if (!hasAccess) {
        throw new ApiError(403, "Access denied to this device's data");
    }

    const now = new Date();
    let startTime = new Date();
    let truncationUnit = "hour";

    if (range === "1h") {
        startTime.setHours(now.getHours() - 1);
        truncationUnit = "minute";
    } else if (range === "7d") {
        startTime.setDate(now.getDate() - 7);
        truncationUnit = "day";
    } else {
        startTime.setHours(now.getHours() - 24);
        truncationUnit = "hour";
    }

    const history = await SensorData.aggregate([
        {
            $match: {
                device: device._id,
                createdAt: { $gte: startTime },
            },
        },
        {
            $group: {
                _id: {
                    $dateTrunc: {
                        date: "$createdAt",
                        unit: truncationUnit,
                        timezone: timezone,
                    },
                },
                avgTemperature: { $avg: "$temperature" },
                avgHumidity: { $avg: "$humidity" },
                avgSoilMoisture: { $avg: "$soilMoisture" },
            },
        },
        {
            $sort: { _id: 1 },
        },
        {
            $project: {
                _id: 0,
                timestamp: "$_id",
                temperature: { $round: ["$avgTemperature", 2] },
                humidity: { $round: ["$avgHumidity", 2] },
                soilMoisture: { $round: ["$avgSoilMoisture", 2] },
            },
        },
    ]);

    return res
        .status(200)
        .json(
            new ApiResponse(200, history, "Device history fetched successfully")
        );
});

const getLatestSensorData = asyncHandler(async (req, res) => {

    const deviceId = req.params.deviceId?.trim();
    const userId = req.user?._id;

    if (!userId) {
        throw new ApiError(401, "Unauthorized request: Missing user context");
    }

    if (!isValidObjectId(deviceId)) {
        throw new ApiError(400, "Invalid device Id format");
    }

    const device = await Device.findById(deviceId).select("greenhouse").lean();
    
    if (!device) {
        throw new ApiError(404, "Device not found");
    }

    const hasAccess = await Greenhouse.exists({
        _id: device.greenhouse,
        owner: userId
    });

    if (!hasAccess) {
        throw new ApiError(403, "Access denied to this device's data");
    }

    const latestData = await SensorData.findOne({ device: deviceId })
        .sort({ createdAt: -1 })
        .select("temperature humidity soilMoisture createdAt -_id")
        .lean();

    return res.status(200).json(
        new ApiResponse(
            200, 
            latestData || {}, 
            latestData ? "Latest sensor data fetched" : "No data received from device yet"
        )
    );
});

export { 
    logSensorData, 
    getDeviceSensorHistory, 
    getLatestSensorData 
};

