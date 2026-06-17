import { Greenhouse } from "../models/greenhouse.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Device } from "../models/device.model.js";
import { SensorData } from "../models/sensordata.model.js";
import { ControlLog } from "../models/controllog.model.js";
import { isValidObjectId } from "mongoose";

const createGreenhouse = asyncHandler(async (req, res) => {
    const { name, description, location } = req.body;
    if (
        typeof name !== 'string' ||
        (description !== undefined && typeof description !== 'string') ||
        (location !== undefined && typeof location !== 'string')
    ) {
        throw new ApiError(400, "All fields must be strings");
    }

    if (!name || name.trim() === "") throw new ApiError(400, "Name can't be empty");

    const existedGreenhouse = await Greenhouse.exists({ name: name.trim(), owner: req.user._id });
    if (existedGreenhouse) throw new ApiError(400, "Greenhouse with this name already exists");

    const greenhouse = await Greenhouse.create({
        name: name.trim(),
        description: description?.trim(),
        location: location?.trim(),
        owner: req.user._id,
    });

    return res.status(201).json(new ApiResponse(201, greenhouse, "Greenhouse created successfully"));
});

const getUserGreenhouses = asyncHandler(async (req, res) => {
    const userGreenhouses = await Greenhouse.find({ owner: req.user._id })
        .sort({ createdAt: -1 })
        .lean();

    return res.status(200).json(new ApiResponse(200, userGreenhouses, "User greenhouses fetched successfully"));
});

const updateGreenhouse = asyncHandler(async (req, res) => {
    const { name, description, location } = req.body;
    const { greenhouseId } = req.params;

    if (!isValidObjectId(greenhouseId)) throw new ApiError(400, "Invalid greenhouse Id");
    if (!name && !description && !location) throw new ApiError(400, "At least one field is required");

    const greenhouse = await Greenhouse.findOne({ _id: greenhouseId, owner: req.user._id });
    if (!greenhouse) throw new ApiError(403, "Unauthorized request or greenhouse doesn't exist");

    if (name && name.trim() !== "" && name.trim() !== greenhouse.name) {
        const duplicate = await Greenhouse.exists({ name: name.trim(), owner: req.user._id });
        if (duplicate) throw new ApiError(400, "You already have another greenhouse with this name");
        greenhouse.name = name.trim();
    }
    
    if (typeof description === "string") greenhouse.description = description.trim();
    if (typeof location === "string") greenhouse.location = location.trim();

    const updatedGreenhouse = await greenhouse.save();
    return res.status(200).json(new ApiResponse(200, updatedGreenhouse, "Greenhouse updated successfully"));
});

const deleteGreenhouse = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.params;

    if (!isValidObjectId(greenhouseId)) throw new ApiError(400, "Invalid greenhouse Id");

    const greenhouse = await Greenhouse.findOne({ _id: greenhouseId, owner: req.user._id });
    if (!greenhouse) throw new ApiError(403, "Unauthorized Request or greenhouse not found");

    const devices = await Device.find({ greenhouse: greenhouseId }).select("_id").lean();
    const deviceIds = devices.map((device) => device._id);

    await Promise.all([
        SensorData.deleteMany({ device: { $in: deviceIds } }),
        ControlLog.deleteMany({ device: { $in: deviceIds } }),
        Device.deleteMany({ greenhouse: greenhouseId }),
    ]);

    await greenhouse.deleteOne();

    return res.status(200).json(new ApiResponse(200, {}, "Greenhouse deleted successfully"));
});

const getGreenhouseById = asyncHandler(async (req, res) => {
    const userId = req.user?._id;
    const greenhouseId = req.params.greenhouseId?.trim();

    if (!isValidObjectId(greenhouseId)) throw new ApiError(400, "Invalid greenhouse Id format");

    const greenhouse = await Greenhouse.findOne({ _id: greenhouseId, owner: userId }).select("-__v").lean();
    if (!greenhouse) throw new ApiError(404, "Greenhouse not found or access denied");

    return res.status(200).json(new ApiResponse(200, greenhouse, "Greenhouse details fetched successfully"));
});

export {
    createGreenhouse,
    getUserGreenhouses,
    updateGreenhouse,
    deleteGreenhouse,
    getGreenhouseById
};
