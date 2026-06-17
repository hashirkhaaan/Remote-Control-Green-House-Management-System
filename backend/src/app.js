import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express()

app.use(
    cors({
        origin: process.env.CORS_ORIGIN,
        credentials: true,
    })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));

app.use(express.static("public"));
app.use(cookieParser());
import userRouter from './routes/user.routes.js';
import greenhouseRouter from './routes/greenhouse.routes.js';
import deviceRouter from './routes/device.routes.js';
import sensorDataRouter from './routes/sensordata.routes.js';
import controlRouter from "./routes/controllog.routes.js";
import alertRouter from "./routes/alert.routes.js";
import automationRuleRouter from "./routes/automationrule.routes.js";
import reportRouter from "./routes/report.routes.js";
app.use("/api/v1/users", userRouter);
app.use("/api/v1/greenhouses", greenhouseRouter);
app.use("/api/v1/devices", deviceRouter);
app.use("/api/v1/sensor-data", sensorDataRouter);
app.use("/api/v1/controllog", controlRouter);
app.use("/api/v1/alerts", alertRouter);
app.use("/api/v1/automation-rules", automationRuleRouter);
app.use("/api/v1/reports", reportRouter);

app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    if (statusCode >= 500) {
        console.error("Unhandled API error:", err);
    }
    
    return res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        errors: err.errors || []
    });
});

export { app };
