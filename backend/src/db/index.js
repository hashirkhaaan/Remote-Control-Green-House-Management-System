import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

const connectDB = async () => {
    try {
        mongoose.connection.on("connected", () => {
            console.log("\nDatabase is Connected!!");
        });
        mongoose.connection.on("error", (error) => {
            console.log("\nError after connection and error is: ", error);
        });
        mongoose.connection.on("disconnected", () => {
            console.log("\nDatabase disconnected\n");
        });
        const connectionInstance = await mongoose.connect(
            `${process.env.MONGODB_URI}/${DB_NAME}`
        );
        console.log(
            "\nMONGODB CONNECTION !! DB Host: ",
            connectionInstance.connection.host
        );
    } catch (error) {
        console.log("\nMONGODB Connection error: ", error);
        process.exit(1);
    }
};
process.on("SIGINT", async () => {
    try {
        await mongoose.connection.close();
        console.log("\nMONGODB connection closed through app termination.");
        process.exit(0);
    } catch (err) {
        console.error("Error during DB closure:", err);
        process.exit(1);
    }
});
export default connectDB;

