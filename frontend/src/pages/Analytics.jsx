import React, { useContext, useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import LiveChart from "../components/LiveChart.jsx";
import { SensorContext } from "../context/SensorContext.jsx";
import API from "../api/Axios.js";
import { Activity, Thermometer, Droplet, Leaf } from "lucide-react";

const SensorSummaryCard = ({ title, value, delta, icon }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="bg-white/5 p-4 rounded-2xl shadow-sm border border-white/5 flex items-center justify-between"
    >
      <div>
        <div className="text-xs text-white/60">{title}</div>
        <div className="text-lg font-semibold">{value}</div>
      </div>
      <div className="flex flex-col items-end">
        <div className="p-2 bg-white/6 rounded-lg">{icon}</div>
        <div
          className={`text-sm mt-2 ${
            delta >= 0 ? "text-emerald-400" : "text-rose-400"
          }`}
        >
          {delta >= 0 ? `+${delta}%` : `${delta}%`}
        </div>
      </div>
    </motion.div>
  );
};

export default function Analytics() {
  const { sensors = [], historical = {}, loading, activeGreenhouse } = useContext(SensorContext);

  const [selectedNode, setSelectedNode] = useState("");
  const [selectedSensorType, setSelectedSensorType] = useState("temperature");
  const [exportingRange, setExportingRange] = useState("");

  const nodeOptions = useMemo(() => {
    const map = new Map();

    sensors.forEach((sensor) => {
      if (!sensor?.nodeId) return;
      if (!map.has(sensor.nodeId)) {
        map.set(sensor.nodeId, {
          nodeId: sensor.nodeId,
          nodeName: sensor.nodeName || "Node",
        });
      }
    });

    return Array.from(map.values());
  }, [sensors]);

  const nodeSensors = useMemo(
    () => sensors.filter((sensor) => sensor.nodeId === selectedNode),
    [sensors, selectedNode]
  );

  const sensorTypeOptions = useMemo(() => {
    const typeMap = new Map();

    nodeSensors.forEach((sensor) => {
      if (!typeMap.has(sensor.type)) {
        typeMap.set(sensor.type, sensor.name);
      }
    });

    return Array.from(typeMap.entries()).map(([type, name]) => ({
      type,
      name,
    }));
  }, [nodeSensors]);

  useEffect(() => {
    if (!nodeOptions.length) {
      setSelectedNode("");
      return;
    }

    const nodeExists = nodeOptions.some((node) => node.nodeId === selectedNode);
    if (!selectedNode || !nodeExists) {
      setSelectedNode(nodeOptions[0].nodeId);
    }
  }, [nodeOptions, selectedNode]);

  useEffect(() => {
    if (!sensorTypeOptions.length) {
      setSelectedSensorType("temperature");
      return;
    }

    const typeExists = sensorTypeOptions.some((item) => item.type === selectedSensorType);
    if (!typeExists) {
      setSelectedSensorType(sensorTypeOptions[0].type);
    }
  }, [sensorTypeOptions, selectedSensorType]);

  const selectedSensor = useMemo(() => {
    if (!nodeSensors.length) return null;

    return (
      nodeSensors.find((sensor) => sensor.type === selectedSensorType) ||
      nodeSensors[0]
    );
  }, [nodeSensors, selectedSensorType]);

  const sensorValueByType = useMemo(() => {
    const values = {
      temperature: "--",
      humidity: "--",
      soilMoisture: "--",
    };

    nodeSensors.forEach((sensor) => {
      values[sensor.type] = sensor.currentValue;
    });

    return values;
  }, [nodeSensors]);

  const stats = useMemo(() => {
    if (!nodeOptions.length) return [];

    const activeNodeLabel =
      nodeOptions.find((node) => node.nodeId === selectedNode)?.nodeName || "Node";

    return [
      {
        title: "Temperature",
        value:
          sensorValueByType.temperature === "--"
            ? "--"
            : `${sensorValueByType.temperature} C`,
        delta: 0,
        icon: <Thermometer size={18} />,
      },
      {
        title: "Humidity",
        value:
          sensorValueByType.humidity === "--"
            ? "--"
            : `${sensorValueByType.humidity}%`,
        delta: 0,
        icon: <Droplet size={18} />,
      },
      {
        title: "Soil Moisture",
        value:
          sensorValueByType.soilMoisture === "--"
            ? "--"
            : `${sensorValueByType.soilMoisture}%`,
        delta: 0,
        icon: <Leaf size={18} />,
      },
      {
        title: "Selected Node",
        value: activeNodeLabel,
        delta: 0,
        icon: <Activity size={18} />,
      },
    ];
  }, [nodeOptions, selectedNode, sensorValueByType]);

  const chartData =
    selectedSensor && historical[selectedSensor.id]
      ? historical[selectedSensor.id]
      : [];

  const downloadCsvReport = async (range) => {
    if (!activeGreenhouse?._id || exportingRange) return;

    try {
      setExportingRange(range);
      const res = await API.get(
        `/reports/greenhouse/${activeGreenhouse._id}/telemetry.csv?range=${range}`,
        { responseType: "blob" }
      );

      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const fileName = `${activeGreenhouse.name || "greenhouse"}-${range}-telemetry.csv`;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("CSV export failed:", error);
      window.alert(error.response?.data?.message || "Failed to export CSV report");
    } finally {
      setExportingRange("");
    }
  };

  if (loading) {
    return <div className="p-10 text-center font-bold text-green-100">Loading analytics...</div>;
  }

  return (
    <div className="p-6 min-h-screen bg-gradient-to-b from-green-800 to-green-900 text-white">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-7xl mx-auto"
      >
        
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Analytics</h1>
            <p className="text-sm text-white/70">
              Live trends, historical graphs, and sensor summaries.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => downloadCsvReport("24h")}
              disabled={!activeGreenhouse?._id || Boolean(exportingRange)}
              className="px-3 py-2 rounded-lg bg-green-700 hover:bg-green-600 text-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exportingRange === "24h" ? "Exporting..." : "Export CSV (24h)"}
            </button>
            <button
              type="button"
              onClick={() => downloadCsvReport("7d")}
              disabled={!activeGreenhouse?._id || Boolean(exportingRange)}
              className="px-3 py-2 rounded-lg bg-green-700 hover:bg-green-600 text-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exportingRange === "7d" ? "Downloading..." : "Download Report (7d)"}
            </button>
          </div>
        </div>

        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {stats.map((s) => (
            <SensorSummaryCard key={s.title} {...s} />
          ))}
        </div>

        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <div className="lg:col-span-2 bg-white/3 rounded-2xl p-5 border border-white/6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-medium">Live Sensor Trend</h3>
                <p className="text-xs text-white/60">
                  Choose node and sensor stream to compare trends.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedNode}
                  onChange={(e) => setSelectedNode(e.target.value)}
                  className="bg-green-700 text-white px-3 py-2 rounded-lg text-sm border border-green-700 hover:bg-green-600 focus:outline-none transition-all duration-500 cursor-pointer"
                >
                  {nodeOptions.map((node) => (
                    <option key={node.nodeId} value={node.nodeId} className="text-black bg-white">
                      {node.nodeName} ({node.nodeId})
                    </option>
                  ))}
                </select>
                <select
                  value={selectedSensorType}
                  onChange={(e) => setSelectedSensorType(e.target.value)}
                  className="bg-green-700 text-white px-3 py-2 rounded-lg text-sm border border-green-700 hover:bg-green-600 focus:outline-none transition-all duration-500 cursor-pointer"
                >
                  {sensorTypeOptions.map((option) => (
                    <option key={option.type} value={option.type} className="text-black bg-white">
                      {option.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <LiveChart
              data={chartData}
              label={selectedSensor ? `${selectedSensor.name} (${selectedSensor.nodeId})` : "Trend"}
            />
          </div>

          
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium">All Sensors</h4>
              <span className="text-xs text-white/60">
                {nodeSensors.length} items
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {nodeSensors.length ? (
                nodeSensors.map((s) => (
                  <motion.button
                    key={s.id}
                    onClick={() => setSelectedSensorType(s.type)}
                    whileHover={{ scale: 1.02 }}
                    className={`w-full text-left p-3 rounded-xl border border-white/5 bg-white/5 flex items-center justify-between transition-all duration-150 cursor-pointer ${
                      selectedSensor?.id === s.id
                        ? "ring-2 ring-emerald-400/40 bg-white/10"
                        : ""
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium">{s.name}</div>
                      <div className="text-xs text-white/60">
                        {s.nodeName} ({s.nodeId})
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="text-sm font-semibold">
                        {s.currentValue}
                        {s.currentValue === "--" ? "" : s.unit || ""}
                      </div>
                    </div>
                  </motion.button>
                ))
              ) : (
                <div className="text-sm text-white/60 p-4 rounded-lg bg-white/3">
                  No sensor streams found for this node.
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
