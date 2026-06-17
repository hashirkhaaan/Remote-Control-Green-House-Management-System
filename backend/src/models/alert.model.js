import mongoose, { Schema } from "mongoose";

const alertSchema = new Schema(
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
        metric: {
            type: String,
            enum: ["temperature", "humidity", "soilMoisture", "system"],
            required: true,
        },
        direction: {
            type: String,
            enum: ["low", "high", "info"],
            default: "info",
        },
        threshold: {
            type: Number,
        },
        value: {
            type: Number,
        },
        severity: {
            type: String,
            enum: ["info", "warning", "critical"],
            default: "warning",
            index: true,
        },
        source: {
            type: String,
            enum: ["system", "rule", "user"],
            default: "system",
        },
        status: {
            type: String,
            enum: ["active", "resolved"],
            default: "active",
            index: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 300,
        },
        resolvedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        toJSON: { versionKey: false },
        toObject: { versionKey: false },
    }
);

alertSchema.index({ owner: 1, greenhouse: 1, status: 1, createdAt: -1 });
alertSchema.index({ device: 1, metric: 1, direction: 1, status: 1 });

export const Alert = mongoose.model("Alert", alertSchema);
