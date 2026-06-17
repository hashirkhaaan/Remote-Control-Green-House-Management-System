import { isValidObjectId } from "mongoose";
import { Alert } from "../models/alert.model.js";
import { Greenhouse } from "../models/greenhouse.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const ensureGreenhouseOwnership = async (greenhouseId, userId) => {
    if (!isValidObjectId(greenhouseId)) {
        throw new ApiError(400, "Invalid greenhouse Id");
    }

    const hasAccess = await Greenhouse.exists({ _id: greenhouseId, owner: userId });
    if (!hasAccess) {
        throw new ApiError(404, "Greenhouse not found or unauthorized");
    }
};

const getActiveAlerts = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.query;
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 200);

    const query = {
        owner: req.user._id,
        status: "active",
    };

    if (greenhouseId) {
        await ensureGreenhouseOwnership(greenhouseId, req.user._id);
        query.greenhouse = greenhouseId;
    }

    const alerts = await Alert.find(query)
        .populate("device", "name deviceId type status")
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

    return res.status(200).json(new ApiResponse(200, alerts, "Active alerts fetched"));
});

const getAlertHistory = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.query;
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const query = {
        owner: req.user._id,
        createdAt: { $gte: startDate },
    };

    if (greenhouseId) {
        await ensureGreenhouseOwnership(greenhouseId, req.user._id);
        query.greenhouse = greenhouseId;
    }

    const alerts = await Alert.find(query)
        .populate("device", "name deviceId type status")
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();

    return res.status(200).json(new ApiResponse(200, alerts, "Alert history fetched"));
});

const resolveAlert = asyncHandler(async (req, res) => {
    const { alertId } = req.params;
    if (!isValidObjectId(alertId)) throw new ApiError(400, "Invalid alert Id");

    const resolvedAlert = await Alert.findOneAndUpdate(
        {
            _id: alertId,
            owner: req.user._id,
            status: "active",
        },
        {
            $set: {
                status: "resolved",
                resolvedAt: new Date(),
            },
        },
        { new: true }
    ).lean();

    if (!resolvedAlert) {
        throw new ApiError(404, "Active alert not found");
    }

    return res.status(200).json(new ApiResponse(200, resolvedAlert, "Alert resolved"));
});

const resolveAlertsByGreenhouse = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.params;
    await ensureGreenhouseOwnership(greenhouseId, req.user._id);

    const updateResult = await Alert.updateMany(
        {
            owner: req.user._id,
            greenhouse: greenhouseId,
            status: "active",
        },
        {
            $set: {
                status: "resolved",
                resolvedAt: new Date(),
            },
        }
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            { modifiedCount: updateResult.modifiedCount || 0 },
            "All active alerts resolved for greenhouse"
        )
    );
});

export {
    getActiveAlerts,
    getAlertHistory,
    resolveAlert,
    resolveAlertsByGreenhouse,
};
