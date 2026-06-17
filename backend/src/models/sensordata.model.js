import mongoose, { Schema } from "mongoose";

const sensordataSchema = new Schema(
    {
        device: {
            type: Schema.Types.ObjectId,
            ref: "Device",
            required: true,
        },
        temperature: {
            type: Number,
            min: [-50, "Temperature too low"],
            max: [100, "Temperature too high"]
        },
        humidity: {
            type: Number,
            min: [0, "Humidity cannot be negative"],
            max: [100, "Humidity cannot exceed 100"]
        },
        soilMoisture: {
            type: Number,
            min: [0, "Moisture cannot be negative"],
            max: [100, "Moisture cannot exceed 100"]
        },
    },
    { timestamps: true }
);

sensordataSchema.index({ device: 1, createdAt: -1 });

sensordataSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

export const SensorData = mongoose.model("SensorData", sensordataSchema);
