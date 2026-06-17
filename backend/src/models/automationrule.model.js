import mongoose, { Schema } from "mongoose";

const automationRuleSchema = new Schema(
    {
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        greenhouse: {
            type: Schema.Types.ObjectId,
            ref: "Greenhouse",
            required: true,
            index: true,
        },
        device: {
            type: Schema.Types.ObjectId,
            ref: "Device",
            required: true,
            index: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120,
        },
        metric: {
            type: String,
            enum: ["temperature", "humidity", "soilMoisture"],
            required: true,
        },
        operator: {
            type: String,
            enum: ["lt", "lte", "gt", "gte"],
            required: true,
        },
        threshold: {
            type: Number,
            required: true,
        },
        actuatorId: {
            type: String,
            required: true,
            trim: true,
            default: "pump-1",
        },
        targetStatus: {
            type: String,
            enum: ["on", "off"],
            required: true,
        },
        cooldownSeconds: {
            type: Number,
            default: 180,
            min: 0,
            max: 86400,
        },
        enabled: {
            type: Boolean,
            default: true,
            index: true,
        },
        lastTriggeredAt: {
            type: Date,
            default: null,
        },
        note: {
            type: String,
            trim: true,
            maxlength: 300,
            default: "",
        },
    },
    {
        timestamps: true,
        toJSON: { versionKey: false },
        toObject: { versionKey: false },
    }
);

automationRuleSchema.index({ owner: 1, greenhouse: 1, enabled: 1 });

export const AutomationRule = mongoose.model("AutomationRule", automationRuleSchema);
