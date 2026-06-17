import mongoose, { Schema } from "mongoose";
import bcrypt from "bcrypt";

const deviceSchema = new Schema(
    {
        deviceId: {
            type: String,
            unique: true,
            index: true,
            lowercase: true,
            trim: true,
            required: [true, "Physical Hardware ID (e.g., node-01) is required"],
        },
        name: {
            type: String,
            required: true,
            maxlength: 100,
            trim: true,
        },
        type: {
            type: String,
            enum: ["sensor", "actuator", "hybrid"],
            lowercase: true,
            required: true,
        },
        actuators: [
            {
                actuatorId: { type: String, required: true },
                status: { type: String, enum: ["on", "off"], default: "off" },
                label: { type: String }
            }
        ],
        apiKey: {
            type: String,
            required: true,
            select: false,
        },
        greenhouse: {
            type: Schema.Types.ObjectId,
            ref: "Greenhouse",
            required: true,
            index: true,
        },
        configuration: {
            minThreshold: { type: Number, default: 0 },
            maxThreshold: { type: Number, default: 100 },
            updateInterval: { type: Number, default: 300 },
        },
        status: {
            type: String,
            enum: ["offline", "online"],
            default: "offline",
            index: true,
        },
        lastSeen: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
        toJSON: { versionKey: false },
        toObject: { versionKey: false },
    }
);
deviceSchema.index({ greenhouse: 1, createdAt: -1 });
deviceSchema.pre("save", async function () {
    if (!this.isModified("apiKey")) return;

    this.apiKey = await bcrypt.hash(this.apiKey, 10);
});

deviceSchema.methods.isApiKeyCorrect = async function (apiKey) {
    return await bcrypt.compare(apiKey, this.apiKey);
};

export const Device = mongoose.model("Device", deviceSchema);
