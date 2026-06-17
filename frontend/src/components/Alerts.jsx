import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import API from "../api/Axios.js";

const getAlertStyles = (severity) => {
  if (severity === "critical") {
    return "bg-red-100 text-red-800 border border-red-200";
  }

  if (severity === "info") {
    return "bg-blue-100 text-blue-800 border border-blue-200";
  }

  return "bg-yellow-100 text-yellow-800 border border-yellow-200";
};

const formatTime = (value) => {
  if (!value) return "";

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";

  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const Alerts = ({ greenhouseId }) => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchAlerts = useCallback(async () => {
    if (!greenhouseId) {
      setAlerts([]);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const res = await API.get(`/alerts/active?greenhouseId=${greenhouseId}&limit=8`);
      setAlerts(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch alerts");
    } finally {
      setLoading(false);
    }
  }, [greenhouseId]);

  useEffect(() => {
    fetchAlerts();

    const intervalId = window.setInterval(fetchAlerts, 20000);
    return () => window.clearInterval(intervalId);
  }, [fetchAlerts]);

  const handleResolve = async (alertId) => {
    try {
      await API.patch(`/alerts/${alertId}/resolve`);
      setAlerts((prev) => prev.filter((item) => item._id !== alertId));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to resolve alert");
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-md p-5 mt-8 border border-gray-100">
      <h3 className="text-lg font-semibold text-gray-700 mb-3 flex items-center gap-2">
        <AlertTriangle className="text-yellow-500" /> Active Alerts
      </h3>

      {loading && <p className="text-sm text-gray-500">Refreshing alerts...</p>}
      {error && <p className="text-sm text-red-600 mb-2">{error}</p>}

      {!loading && alerts.length === 0 ? (
        <p className="text-sm text-gray-500">No active alerts in this greenhouse.</p>
      ) : (
        <ul className="space-y-2">
          {alerts.map((alert) => (
            <li key={alert._id} className={`p-3 rounded-md ${getAlertStyles(alert.severity)}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{alert.message}</p>
                  <p className="text-xs opacity-80 mt-1">
                    Node: {alert.device?.name || "Unknown"} ({alert.device?.deviceId || "N/A"})
                    {alert.createdAt ? ` • ${formatTime(alert.createdAt)}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleResolve(alert._id)}
                  className="text-xs font-bold px-3 py-1 rounded-lg bg-white/80 hover:bg-white transition-colors cursor-pointer"
                >
                  Resolve
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Alerts;
