import { Alert } from "../models/alert.model.js";
import { AutomationRule } from "../models/automationrule.model.js";
import { ControlLog } from "../models/controllog.model.js";
import { Device } from "../models/device.model.js";
import { Greenhouse } from "../models/greenhouse.model.js";

const METRIC_LABELS = {
    temperature: "Temperature",
    humidity: "Humidity",
    soilMoisture: "Soil Moisture",
};

const ALERT_THRESHOLDS = {
    temperature: { low: 10, high: 35 },
    humidity: { low: 30, high: 85 },
    soilMoisture: { low: 35, high: 90 },
};

const evaluateRuleCondition = (value, operator, threshold) => {
    if (typeof value !== "number" || Number.isNaN(value)) return false;

    switch (operator) {
        case "lt":
            return value < threshold;
        case "lte":
            return value <= threshold;
        case "gt":
            return value > threshold;
        case "gte":
            return value >= threshold;
        default:
            return false;
    }
};

const inferSeverity = (metric, direction, value, threshold) => {
    if (typeof value !== "number" || typeof threshold !== "number") return "warning";

    const delta = Math.abs(value - threshold);

    if (metric === "temperature" && delta >= 8) return "critical";
    if ((metric === "humidity" || metric === "soilMoisture") && delta >= 20) return "critical";

    if (direction === "high" && metric === "temperature" && value >= 40) return "critical";
    if (direction === "low" && metric === "soilMoisture" && value <= 20) return "critical";

    return "warning";
};

const upsertMetricAlerts = async ({ ownerId, greenhouseId, deviceId, telemetry }) => {
    const metricEntries = Object.entries(ALERT_THRESHOLDS);

    await Promise.all(
        metricEntries.map(async ([metric, limits]) => {
            const value = telemetry?.[metric];
            if (typeof value !== "number" || Number.isNaN(value)) return;

            let direction = null;
            let threshold = null;

            if (value < limits.low) {
                direction = "low";
                threshold = limits.low;
            } else if (value > limits.high) {
                direction = "high";
                threshold = limits.high;
            }

            if (!direction) {
                await Alert.updateMany(
                    {
                        owner: ownerId,
                        greenhouse: greenhouseId,
                        device: deviceId,
                        metric,
                        status: "active",
                    },
                    {
                        $set: {
                            status: "resolved",
                            resolvedAt: new Date(),
                        },
                    }
                );
                return;
            }

            const severity = inferSeverity(metric, direction, value, threshold);
            const metricLabel = METRIC_LABELS[metric] || metric;
            const directionText = direction === "low" ? "below" : "above";
            const message = `${metricLabel} is ${directionText} safe range (${value}). Threshold ${direction === "low" ? "min" : "max"}: ${threshold}`;

            const existing = await Alert.findOne({
                owner: ownerId,
                greenhouse: greenhouseId,
                device: deviceId,
                metric,
                direction,
                status: "active",
            });

            if (existing) {
                existing.value = value;
                existing.threshold = threshold;
                existing.severity = severity;
                existing.message = message;
                existing.resolvedAt = null;
                await existing.save();
                return;
            }

            await Alert.create({
                owner: ownerId,
                greenhouse: greenhouseId,
                device: deviceId,
                metric,
                direction,
                threshold,
                value,
                severity,
                source: "system",
                status: "active",
                message,
            });
        })
    );
};

const triggerAutomationRules = async ({ ownerId, device, telemetry }) => {
    const rules = await AutomationRule.find({
        owner: ownerId,
        greenhouse: device.greenhouse,
        device: device._id,
        enabled: true,
    });

    if (!rules.length) return;

    const now = new Date();

    for (const rule of rules) {
        const currentValue = telemetry?.[rule.metric];
        if (!evaluateRuleCondition(currentValue, rule.operator, rule.threshold)) continue;

        const lastTriggeredAt = rule.lastTriggeredAt ? new Date(rule.lastTriggeredAt).getTime() : 0;
        const elapsedSeconds = lastTriggeredAt ? (now.getTime() - lastTriggeredAt) / 1000 : Infinity;

        if (elapsedSeconds < Number(rule.cooldownSeconds || 0)) {
            continue;
        }

        const actuatorQuery = {
            _id: device._id,
            "actuators.actuatorId": rule.actuatorId,
        };

        let updatedDevice = await Device.findOneAndUpdate(
            actuatorQuery,
            {
                $set: {
                    "actuators.$.status": rule.targetStatus,
                    status: "online",
                    lastSeen: now,
                },
            },
            { new: true }
        );

        if (!updatedDevice) {
            updatedDevice = await Device.findByIdAndUpdate(
                device._id,
                {
                    $set: {
                        status: "online",
                        lastSeen: now,
                    },
                    $push: {
                        actuators: {
                            actuatorId: rule.actuatorId,
                            status: rule.targetStatus,
                            label: "Auto Actuator",
                        },
                    },
                },
                { new: true }
            );
        }

        if (!updatedDevice) continue;

        const action = rule.targetStatus === "on" ? "start" : "stop";

        await ControlLog.create({
            device: device._id,
            action,
            triggeredBy: "system",
            message: `Automation \"${rule.name}\" set ${rule.actuatorId} ${rule.targetStatus}`,
            status: "success",
        });

        rule.lastTriggeredAt = now;
        await rule.save();

        await Alert.create({
            owner: ownerId,
            greenhouse: device.greenhouse,
            device: device._id,
            metric: "system",
            direction: "info",
            value: currentValue,
            severity: "info",
            source: "rule",
            status: "active",
            message: `Automation rule \"${rule.name}\" executed: ${rule.actuatorId} -> ${rule.targetStatus}`,
        });
    }
};

const processTelemetrySideEffects = async ({ device, telemetry }) => {
    if (!device?._id || !device?.greenhouse) return;

    const greenhouse = await Greenhouse.findById(device.greenhouse).select("owner").lean();
    if (!greenhouse?.owner) return;

    const ownerId = greenhouse.owner;

    await upsertMetricAlerts({
        ownerId,
        greenhouseId: device.greenhouse,
        deviceId: device._id,
        telemetry,
    });

    // Only hybrid nodes can both sense and actuate without extra device mapping.
    if (device.type !== "hybrid") return;

    await triggerAutomationRules({
        ownerId,
        device,
        telemetry,
    });
};

export { processTelemetrySideEffects };
