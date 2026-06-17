import React, { createContext, useEffect, useState, useCallback } from "react";
import API from "../api/Axios.js";

export const SensorContext = createContext();

const SENSOR_FIELDS = [
  { key: "temperature", name: "Temperature", unit: "C" },
  { key: "humidity", name: "Humidity", unit: "%" },
  { key: "soilMoisture", name: "Soil Moisture", unit: "%" },
];

const formatHistoryTime = (timestamp) => {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return "-";

  return parsed.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const SensorProvider = ({ children }) => {
  const [greenhouses, setGreenhouses] = useState([]);
  const [activeGreenhouse, setActiveGreenhouse] = useState(null);
  const [devices, setDevices] = useState([]); 
  const [sensors, setSensors] = useState([]);
  const [historical, setHistorical] = useState({});
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const refreshInfrastructure = useCallback(async () => {
    if (localStorage.getItem("isLoggedIn") !== "true") {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const ghRes = await API.get("/greenhouses");
      const fetchedGH = ghRes.data.data || [];
      
      setGreenhouses(fetchedGH);

      if (fetchedGH.length === 0) {
        setNeedsSetup(true);
        setActiveGreenhouse(null);
      } else {
        setNeedsSetup(false);
        if (!activeGreenhouse) {
          setActiveGreenhouse(fetchedGH[0]);
        }
      }
    } catch (err) {
      console.error("Infrastructure Fetch Error:", err);
      if (err.response?.status === 401) {
        localStorage.clear();
        window.location.href = "/login";
      }
    } finally {
      setLoading(false);
    }
  }, [activeGreenhouse]);

  const fetchZoneData = useCallback(async () => {
    if (!activeGreenhouse?._id) {
      setDevices([]);
      setSensors([]);
      setHistorical({});
      return;
    }

    try {
      const devRes = await API.get(`/devices/greenhouse/${activeGreenhouse._id}`);
      const fetchedDev = devRes.data.data || [];
      setDevices(fetchedDev);

      const sensorNodes = fetchedDev.filter(
        (device) => device.type === "sensor" || device.type === "hybrid"
      );

      if (sensorNodes.length === 0) {
        setSensors([]);
        setHistorical({});
        return;
      }

      const nodeResponses = await Promise.all(
        sensorNodes.map(async (device) => {
          let latestData = {};
          let historyData = [];

          try {
            const latestRes = await API.get(`/sensor-data/${device._id}/latest`);
            latestData = latestRes.data?.data || {};
          } catch (latestError) {
            latestData = {};
          }

          try {
            const historyRes = await API.get(`/sensor-data/${device._id}/history?range=24h`);
            historyData = historyRes.data?.data || [];
          } catch (historyError) {
            historyData = [];
          }

          return { device, latestData, historyData };
        })
      );

      const sensorStreams = [];
      const historicalMap = {};

      nodeResponses.forEach(({ device, latestData, historyData }) => {
        const deviceLabel = `${device.name || "Node"} (${device.deviceId || "N/A"})`;

        SENSOR_FIELDS.forEach((field) => {
          const streamId = `${device.deviceId || device._id}-${field.key}`;
          const rawValue = latestData?.[field.key];
          const hasNumericValue = typeof rawValue === "number";

          sensorStreams.push({
            id: streamId,
            name: field.name,
            type: field.key,
            unit: field.unit,
            currentValue: hasNumericValue ? rawValue : "--",
            nodeId: device.deviceId || device._id,
            nodeName: device.name || "Node",
            location: deviceLabel,
          });

          historicalMap[streamId] = Array.isArray(historyData)
            ? historyData
                .map((entry) => {
                  const value = entry?.[field.key];
                  if (typeof value !== "number") return null;

                  return {
                    time: formatHistoryTime(entry.timestamp),
                    value,
                  };
                })
                .filter(Boolean)
            : [];
        });
      });

      setSensors(sensorStreams);
      setHistorical(historicalMap);
    } catch (err) {
      console.error("Zone Data Fetch Error:", err);
      setDevices([]);
      setSensors([]);
      setHistorical({});
    }
  }, [activeGreenhouse]);

  useEffect(() => {
    refreshInfrastructure();
  }, []);

  useEffect(() => {
    fetchZoneData();
  }, [activeGreenhouse, fetchZoneData]);

  return (
    <SensorContext.Provider value={{ 
      sensors, 
      historical,
      greenhouses, 
      activeGreenhouse, 
      setActiveGreenhouse, 
      devices, 
      loading, 
      needsSetup, 
      refreshInfrastructure 
    }}>
      {children}
    </SensorContext.Provider>
  );
};
