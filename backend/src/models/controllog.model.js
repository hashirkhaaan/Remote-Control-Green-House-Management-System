import mongoose, { Schema } from "mongoose";

const controllogSchema = new Schema(
    {
        device: {
            type: Schema.Types.ObjectId,
            ref: "Device",
            required: true
        },
        action: {
            type: String,
            enum: ["start", "stop", "increase", "decrease"],
            required: true
        },
        triggeredBy: {
            type: String,
            enum: ["system", "user"],
            required: true
        },
        value: {
            type: Number,
        },
        message: {
            type: String,
            required: true
        },
        status: {
            type: String,
            enum: ["pending", "processing", "success", "failed"],
            default: "pending"
        }
    },
    { timestamps: true }
);

controllogSchema.index({ device: 1, status: 1, createdAt: 1 });

export const ControlLog = mongoose.model("ControlLog", controllogSchema);
