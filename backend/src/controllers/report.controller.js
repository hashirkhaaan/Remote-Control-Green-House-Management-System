import { isValidObjectId } from "mongoose";
import { Device } from "../models/device.model.js";
import { Greenhouse } from "../models/greenhouse.model.js";
import { SensorData } from "../models/sensordata.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const getRangeStart = (range) => {
    const now = new Date();
    const start = new Date(now);

    switch (range) {
        case "1h":
            start.setHours(now.getHours() - 1);
            break;
        case "7d":
            start.setDate(now.getDate() - 7);
            break;
        case "30d":
            start.setDate(now.getDate() - 30);
            break;
        case "24h":
        default:
            start.setHours(now.getHours() - 24);
            break;
    }

    return start;
};

const escapeCsv = (value) => {
    if (value === undefined || value === null) return "";

    const str = String(value);
    if (str.includes(",") || str.includes("\n") || str.includes("\"")) {
        return `"${str.replace(/\"/g, '""')}"`;
    }

    return str;
};

const exportGreenhouseTelemetryCsv = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.params;
    const range = String(req.query.range || "24h").trim();

    if (!isValidObjectId(greenhouseId)) {
        throw new ApiError(400, "Invalid greenhouse Id");
    }

    const greenhouse = await Greenhouse.findOne({ _id: greenhouseId, owner: req.user._id })
        .select("name")
        .lean();
    if (!greenhouse) {
        throw new ApiError(404, "Greenhouse not found or unauthorized");
    }

    const devices = await Device.find({ greenhouse: greenhouseId })
        .select("_id deviceId name type")
        .lean();

    const header = [
        "timestamp",
        "greenhouse",
        "deviceId",
        "deviceName",
        "deviceType",
        "temperature",
        "humidity",
        "soilMoisture",
    ];

    if (!devices.length) {
        const csvEmpty = `${header.join(",")}\n`;
        return res
            .status(200)
            .setHeader("Content-Type", "text/csv; charset=utf-8")
            .setHeader(
                "Content-Disposition",
                `attachment; filename=\"greenhouse-${greenhouseId}-${range}-report.csv\"`
            )
            .send(csvEmpty);
    }

    const startDate = getRangeStart(range);
    const deviceIds = devices.map((device) => device._id);

    const records = await SensorData.find({
        device: { $in: deviceIds },
        createdAt: { $gte: startDate },
    })
        .select("device temperature humidity soilMoisture createdAt")
        .sort({ createdAt: 1 })
        .lean();

    const deviceMap = new Map(devices.map((device) => [String(device._id), device]));
    const lines = [header.join(",")];

    records.forEach((record) => {
        const device = deviceMap.get(String(record.device));

        lines.push(
            [
                new Date(record.createdAt).toISOString(),
                greenhouse.name || "",
                device?.deviceId || "",
                device?.name || "",
                device?.type || "",
                record.temperature ?? "",
                record.humidity ?? "",
                record.soilMoisture ?? "",
            ]
                .map(escapeCsv)
                .join(",")
        );
    });

    const csvContent = `${lines.join("\n")}\n`;

    return res
        .status(200)
        .setHeader("Content-Type", "text/csv; charset=utf-8")
        .setHeader(
            "Content-Disposition",
            `attachment; filename=\"greenhouse-${greenhouseId}-${range}-report.csv\"`
        )
        .send(csvContent);
});

const getReportSummary = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.params;
    const range = String(req.query.range || "24h").trim();

    if (!isValidObjectId(greenhouseId)) {
        throw new ApiError(400, "Invalid greenhouse Id");
    }

    const greenhouse = await Greenhouse.findOne({ _id: greenhouseId, owner: req.user._id })
        .select("name")
        .lean();
    if (!greenhouse) {
        throw new ApiError(404, "Greenhouse not found or unauthorized");
    }

    const startDate = getRangeStart(range);
    const devices = await Device.find({ greenhouse: greenhouseId }).select("_id").lean();
    const deviceIds = devices.map((device) => device._id);

    if (!deviceIds.length) {
        return res.status(200).json(
            new ApiResponse(200, {
                greenhouseName: greenhouse.name,
                range,
                sampleCount: 0,
                averages: {
                    temperature: null,
                    humidity: null,
                    soilMoisture: null,
                },
            }, "Report summary generated")
        );
    }

    const [summary] = await SensorData.aggregate([
        {
            $match: {
                device: { $in: deviceIds },
                createdAt: { $gte: startDate },
            },
        },
        {
            $group: {
                _id: null,
                sampleCount: { $sum: 1 },
                avgTemperature: { $avg: "$temperature" },
                avgHumidity: { $avg: "$humidity" },
                avgSoilMoisture: { $avg: "$soilMoisture" },
            },
        },
    ]);

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                greenhouseName: greenhouse.name,
                range,
                sampleCount: summary?.sampleCount || 0,
                averages: {
                    temperature: summary?.avgTemperature ?? null,
                    humidity: summary?.avgHumidity ?? null,
                    soilMoisture: summary?.avgSoilMoisture ?? null,
                },
            },
            "Report summary generated"
        )
    );
});

export { exportGreenhouseTelemetryCsv, getReportSummary };
