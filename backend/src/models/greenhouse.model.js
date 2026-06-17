import mongoose, { Schema } from "mongoose";

const greenhouseSchema = new Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        description: {
            type: String,
            trim: true,
        },
        location: {
            type: String,
            trim: true
        },
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Owner field is required"],
            index: true
        }
    },
    {
        timestamps: true,
        toJSON: { versionKey: false },
        toObject: { versionKey: false }
    }
)
greenhouseSchema.index({ name: 1, owner: 1 }, { unique: true });
export const Greenhouse = mongoose.model("Greenhouse", greenhouseSchema)