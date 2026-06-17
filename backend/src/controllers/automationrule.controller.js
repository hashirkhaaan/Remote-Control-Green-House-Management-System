import { isValidObjectId } from "mongoose";
import { AutomationRule } from "../models/automationrule.model.js";
import { Device } from "../models/device.model.js";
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

const ensureRuleDevice = async (deviceId, greenhouseId, userId) => {
    if (!isValidObjectId(deviceId)) throw new ApiError(400, "Invalid device Id");

    const device = await Device.findById(deviceId)
        .populate("greenhouse", "owner")
        .select("type greenhouse name deviceId")
        .lean();

    if (!device) throw new ApiError(404, "Device not found");
    if (!device.greenhouse || String(device.greenhouse.owner) !== String(userId)) {
        throw new ApiError(403, "Access denied for this device");
    }
    if (String(device.greenhouse._id || device.greenhouse) !== String(greenhouseId)) {
        throw new ApiError(400, "Selected device does not belong to the target greenhouse");
    }
    if (device.type !== "hybrid") {
        throw new ApiError(400, "Automation rules currently support hybrid nodes only");
    }

    return device;
};

const getAutomationRules = asyncHandler(async (req, res) => {
    const { greenhouseId } = req.query;

    const query = { owner: req.user._id };
    if (greenhouseId) {
        await ensureGreenhouseOwnership(greenhouseId, req.user._id);
        query.greenhouse = greenhouseId;
    }

    const rules = await AutomationRule.find(query)
        .populate("device", "name deviceId type status")
        .sort({ createdAt: -1 })
        .lean();

    return res.status(200).json(new ApiResponse(200, rules, "Automation rules fetched"));
});

const createAutomationRule = asyncHandler(async (req, res) => {
    const {
        greenhouseId,
        deviceId,
        name,
        metric,
        operator,
        threshold,
        actuatorId,
        targetStatus,
        cooldownSeconds,
        enabled,
        note,
    } = req.body;

    if (!greenhouseId || !deviceId || !name || !metric || !operator || threshold === undefined || !targetStatus) {
        throw new ApiError(400, "Missing required fields for automation rule");
    }

    await ensureGreenhouseOwnership(greenhouseId, req.user._id);
    await ensureRuleDevice(deviceId, greenhouseId, req.user._id);

    const newRule = await AutomationRule.create({
        owner: req.user._id,
        greenhouse: greenhouseId,
        device: deviceId,
        name: String(name).trim(),
        metric: String(metric).trim(),
        operator: String(operator).trim(),
        threshold: Number(threshold),
        actuatorId: String(actuatorId || "pump-1").trim(),
        targetStatus: String(targetStatus).trim(),
        cooldownSeconds: Number(cooldownSeconds ?? 180),
        enabled: enabled !== false,
        note: typeof note === "string" ? note.trim() : "",
    });

    return res.status(201).json(new ApiResponse(201, newRule, "Automation rule created"));
});

const updateAutomationRule = asyncHandler(async (req, res) => {
    const { ruleId } = req.params;
    if (!isValidObjectId(ruleId)) throw new ApiError(400, "Invalid rule Id");

    const rule = await AutomationRule.findOne({ _id: ruleId, owner: req.user._id });
    if (!rule) throw new ApiError(404, "Automation rule not found");

    const {
        greenhouseId,
        deviceId,
        name,
        metric,
        operator,
        threshold,
        actuatorId,
        targetStatus,
        cooldownSeconds,
        enabled,
        note,
    } = req.body;

    if (greenhouseId) {
        await ensureGreenhouseOwnership(greenhouseId, req.user._id);
        rule.greenhouse = greenhouseId;
    }

    const targetGreenhouseId = greenhouseId || rule.greenhouse;
    if (deviceId) {
        await ensureRuleDevice(deviceId, targetGreenhouseId, req.user._id);
        rule.device = deviceId;
    }

    if (name !== undefined) rule.name = String(name).trim();
    if (metric !== undefined) rule.metric = String(metric).trim();
    if (operator !== undefined) rule.operator = String(operator).trim();
    if (threshold !== undefined) rule.threshold = Number(threshold);
    if (actuatorId !== undefined) rule.actuatorId = String(actuatorId).trim() || "pump-1";
    if (targetStatus !== undefined) rule.targetStatus = String(targetStatus).trim();
    if (cooldownSeconds !== undefined) rule.cooldownSeconds = Number(cooldownSeconds);
    if (enabled !== undefined) rule.enabled = Boolean(enabled);
    if (note !== undefined) rule.note = String(note || "").trim();

    await rule.save();

    return res.status(200).json(new ApiResponse(200, rule, "Automation rule updated"));
});

const deleteAutomationRule = asyncHandler(async (req, res) => {
    const { ruleId } = req.params;
    if (!isValidObjectId(ruleId)) throw new ApiError(400, "Invalid rule Id");

    const deleted = await AutomationRule.findOneAndDelete({ _id: ruleId, owner: req.user._id }).lean();
    if (!deleted) throw new ApiError(404, "Automation rule not found");

    return res.status(200).json(new ApiResponse(200, {}, "Automation rule deleted"));
});

export {
    getAutomationRules,
    createAutomationRule,
    updateAutomationRule,
    deleteAutomationRule,
};
