import React, { useContext, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import SensorCard from '../components/SensorCard';
import Alerts from '../components/Alerts.jsx';
import { SensorContext } from '../context/SensorContext';
import API from '../api/Axios.js';
import { FaPlus, FaMicrochip, FaCheckCircle } from "react-icons/fa";
import { GiGreenhouse } from "react-icons/gi";

const computeHeartbeat = (device) => {
  const now = Date.now();
  const lastSeenMs = device?.lastSeen ? new Date(device.lastSeen).getTime() : 0;
  const offlineMinutes = lastSeenMs ? Math.max(0, Math.floor((now - lastSeenMs) / 60000)) : null;

  if (device?.status !== 'online' || !lastSeenMs) {
    return { label: 'Offline', runtimeStatus: 'offline', offlineMinutes, tone: 'gray' };
  }

  const elapsedMs = Math.max(0, now - lastSeenMs);

  if (elapsedMs <= 60 * 1000) {
    return { label: 'Healthy', runtimeStatus: 'online', offlineMinutes, tone: 'green' };
  }

  if (elapsedMs <= 5 * 60 * 1000) {
    return { label: 'Stale', runtimeStatus: 'online', offlineMinutes, tone: 'yellow' };
  }

  return { label: 'Offline', runtimeStatus: 'offline', offlineMinutes, tone: 'gray' };
};

export default function Dashboard() {
  const { 
    sensors = [], 
    greenhouses = [], 
    activeGreenhouse, 
    setActiveGreenhouse, 
    devices = [], 
    loading, 
    needsSetup, 
    refreshInfrastructure 
  } = useContext(SensorContext);

  const [showGHModal, setShowGHModal] = useState(false);
  const [showDeviceModal, setShowDeviceModal] = useState(false);
  const [selectedTelemetryNode, setSelectedTelemetryNode] = useState('');
  
  const [formData, setFormData] = useState({ name: "", location: "", deviceId: "", type: "hybrid" });
  const [status, setStatus] = useState({ loading: false, error: "", success: "", apiKey: null });

  const telemetryNodes = useMemo(() => {
    const nodesMap = new Map();

    sensors.forEach((sensor) => {
      if (!sensor?.nodeId) return;
      if (!nodesMap.has(sensor.nodeId)) {
        nodesMap.set(sensor.nodeId, {
          nodeId: sensor.nodeId,
          nodeName: sensor.nodeName || 'Node',
        });
      }
    });

    return Array.from(nodesMap.values());
  }, [sensors]);

  useEffect(() => {
    if (!telemetryNodes.length) {
      setSelectedTelemetryNode('');
      return;
    }

    const selectedNodeStillExists = telemetryNodes.some(
      (node) => node.nodeId === selectedTelemetryNode
    );

    if (!selectedTelemetryNode || !selectedNodeStillExists) {
      setSelectedTelemetryNode(telemetryNodes[0].nodeId);
    }
  }, [telemetryNodes, selectedTelemetryNode]);

  const displayedSensors = useMemo(() => {
    if (!selectedTelemetryNode) return sensors;
    return sensors.filter((sensor) => sensor.nodeId === selectedTelemetryNode);
  }, [sensors, selectedTelemetryNode]);

  const healthSummary = useMemo(() => {
    const summary = { healthy: 0, stale: 0, offline: 0 };

    devices.forEach((device) => {
      const heartbeat = computeHeartbeat(device);
      if (heartbeat.label === 'Healthy') summary.healthy += 1;
      else if (heartbeat.label === 'Stale') summary.stale += 1;
      else summary.offline += 1;
    });

    return summary;
  }, [devices]);

  const resetModals = () => {
    setShowGHModal(false);
    setShowDeviceModal(false);
    setFormData({ name: "", location: "", deviceId: "", type: "hybrid" });
    setStatus({ loading: false, error: "", success: "", apiKey: null });
  };

  const handleCreateGH = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return setStatus({ ...status, error: "Greenhouse Name is required" });
    try {
      setStatus({ loading: true, error: "", success: "", apiKey: null });
      const payload = { name: formData.name.trim() };
      if (formData.location.trim()) payload.location = formData.location.trim();

      await API.post('/greenhouses', payload);
      setStatus({ loading: false, error: "", success: "Greenhouse created successfully!", apiKey: null });
      await refreshInfrastructure();
      setTimeout(() => resetModals(), 2000);
    } catch (err) {
      setStatus({ loading: false, error: err.response?.data?.message || "Error creating greenhouse", success: "", apiKey: null });
    }
  };

  const handleAddDevice = async (e) => {
    e.preventDefault();
    if (!formData.deviceId.trim()) return setStatus({ ...status, error: "Device ID is mandatory" });
    const greenhouseId = String(activeGreenhouse?._id || "").trim();
    if (!greenhouseId) return setStatus({ ...status, error: "Please select a target greenhouse first" });
    try {
      setStatus({ loading: true, error: "", success: "", apiKey: null });
      const res = await API.post('/devices', { 
        name: "Main Node", 
        deviceId: String(formData.deviceId).trim(), 
        type: formData.type, 
        greenhouseId
      });
      setStatus({ loading: false, error: "", success: "Hardware linked! Please copy your API Key below:", apiKey: res.data.data.plainApiKey });
      await refreshInfrastructure();
    } catch (err) {
      setStatus({ loading: false, error: err.response?.data?.message || "Invalid Device Data", success: "", apiKey: null });
    }
  };

  if (loading) return <div className="p-10 text-center font-bold text-green-700">Syncing System Data...</div>;

  return (
    <div className="p-6 min-h-screen bg-gray-50">
      {needsSetup ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border-2 border-dashed border-green-200">
          <GiGreenhouse size={80} className="text-green-300 mb-4" />
          <h2 className="text-2xl font-bold text-gray-800">No Greenhouse Found</h2>
          <button onClick={() => setShowGHModal(true)} className="mt-6 bg-green-600 text-white px-10 py-4 rounded-2xl font-bold cursor-pointer hover:bg-green-700">
            Add Your First Greenhouse
          </button>
        </motion.div>
      ) : (
        <>
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <div className="w-full md:w-auto">
              <h1 className="text-2xl font-bold text-gray-800">Telemetry Dashboard</h1>
              
              
              <div className="text-sm font-semibold text-gray-500 mt-2 flex items-center gap-2">
                Operating in Zone: 
                <span className="px-3 py-1 bg-green-100 text-green-800 rounded-md font-bold uppercase tracking-wide">
                  {activeGreenhouse?.name || "Loading..."}
                </span>
              </div>

              
              <div className="flex gap-2 mt-4 overflow-x-auto pb-2 scrollbar-hide">
                {greenhouses.map(gh => (
                  <button 
                    key={gh._id} 
                    onClick={() => setActiveGreenhouse(gh)}
                    className={`px-5 py-2 rounded-xl border text-sm font-bold cursor-pointer transition-all ${
                      activeGreenhouse?._id === gh._id 
                      ? 'bg-green-600 text-white border-green-600 shadow-md transform scale-105' 
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-green-400 hover:bg-white'
                    }`}
                  >
                    {gh.name}
                  </button>
                ))}
                
                
                <button 
                  onClick={() => setShowGHModal(true)} 
                  className="px-4 py-2 flex items-center justify-center rounded-xl bg-gray-100 text-gray-600 hover:bg-green-100 hover:text-green-700 cursor-pointer border border-dashed border-gray-300 transition-colors" 
                  title="Add Greenhouse"
                >
                  <FaPlus size={14} className="mr-2" /> New Zone
                </button>
              </div>
            </div>

            <button onClick={() => setShowDeviceModal(true)} className="flex items-center gap-2 bg-gray-900 text-white border border-gray-800 px-6 py-3 rounded-xl shadow-sm cursor-pointer hover:bg-gray-800 transition-colors whitespace-nowrap">
              <FaMicrochip /> Link Hardware
            </button>
          </div>

          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            {telemetryNodes.length > 0 && (
              <div className="col-span-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-sm font-semibold text-gray-600">Select Node Telemetry</p>
                <select
                  value={selectedTelemetryNode}
                  onChange={(e) => setSelectedTelemetryNode(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-700 bg-white outline-none focus:ring-2 focus:ring-green-500"
                >
                  {telemetryNodes.map((node) => (
                    <option key={node.nodeId} value={node.nodeId}>
                      {node.nodeName} ({node.nodeId})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {displayedSensors.length > 0 ? (
              displayedSensors.map(s => (
                <SensorCard
                  key={s.id}
                  title={s.name}
                  subtitle={`${s.nodeName} (${s.nodeId})`}
                  value={s.currentValue}
                  unit={s.currentValue === '--' ? '' : s.unit}
                  color="border-green-500"
                />
              ))
            ) : (
              <div className="col-span-full p-8 bg-white rounded-3xl text-center border border-dashed border-gray-300 text-gray-500">
                No telemetry data found for <strong className="text-gray-700">{activeGreenhouse?.name}</strong>. Ensure your hardware is active and connected to WiFi.
              </div>
            )}
          </div>

          
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-lg font-bold text-gray-800">
                Active Nodes in <span className="text-green-700">{activeGreenhouse?.name}</span>
              </h2>
              <div className="flex gap-2">
                <span className="text-xs font-bold text-green-600 bg-green-100 px-3 py-1 rounded-full border border-green-200">
                  {(devices?.length || 0)} Linked
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full border border-emerald-200">
                  {healthSummary.healthy} Healthy
                </span>
                <span className="text-xs font-bold text-amber-700 bg-amber-100 px-3 py-1 rounded-full border border-amber-200">
                  {healthSummary.stale} Stale
                </span>
                <span className="text-xs font-bold text-gray-700 bg-gray-100 px-3 py-1 rounded-full border border-gray-200">
                  {healthSummary.offline} Offline
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="p-4">Device Name / ID</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Heartbeat</th>
                    <th className="p-4">Last Seen</th>
                    <th className="p-4">Offline For</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {devices.map(dev => {
                    const health = computeHeartbeat(dev);

                    return (
                    <tr key={dev._id} className="border-b border-gray-50 hover:bg-green-50/30 transition-colors">
                      <td className="p-4">
                        <div className="font-bold text-gray-800">{dev.name}</div>
                        <div className="text-xs font-mono text-blue-500 bg-blue-50 inline-block px-2 py-0.5 rounded mt-1 border border-blue-100">{dev.deviceId}</div>
                      </td>
                      <td className="p-4 capitalize font-medium text-gray-600">{dev.type}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className={`w-2.5 h-2.5 rounded-full ${health.runtimeStatus === 'online' ? 'bg-green-500 shadow-[0_0_5px_#22c55e]' : 'bg-gray-300'}`}></div>
                          <span className={health.runtimeStatus === 'online' ? 'text-green-700 font-bold' : 'text-gray-500'}>{health.runtimeStatus}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                          health.tone === 'green'
                            ? 'text-emerald-700 bg-emerald-100 border-emerald-200'
                            : health.tone === 'yellow'
                            ? 'text-amber-700 bg-amber-100 border-amber-200'
                            : 'text-gray-700 bg-gray-100 border-gray-200'
                        }`}>
                          {health.label}
                        </span>
                      </td>
                      <td className="p-4 text-gray-500 font-medium">
                        {dev.lastSeen ? new Date(dev.lastSeen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Never'}
                      </td>
                      <td className="p-4 text-gray-500 font-medium">
                        {health.offlineMinutes === null ? 'N/A' : `${health.offlineMinutes} min`}
                      </td>
                    </tr>
                  )})}
                  {devices.length === 0 && (
                    <tr><td colSpan="6" className="p-8 text-center text-gray-400 italic">No hardware nodes linked to this zone yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <Alerts greenhouseId={activeGreenhouse?._id} />
        </>
      )}

      
      <AnimatePresence>
        {showGHModal && (
          <Modal title="New Greenhouse Zone" onClose={resetModals} onSubmit={handleCreateGH} status={status}>
            <input type="text" placeholder="Greenhouse Name (e.g. Tomato Zone A)" className="w-full border p-3 rounded-xl outline-none focus:ring-2 focus:ring-green-500" value={formData.name} onChange={(e)=>setFormData({...formData, name:e.target.value})} disabled={status.success} />
            <input type="text" placeholder="Location (Optional)" className="w-full border p-3 rounded-xl outline-none focus:ring-2 focus:ring-green-500" value={formData.location} onChange={(e)=>setFormData({...formData, location:e.target.value})} disabled={status.success} />
          </Modal>
        )}

        {showDeviceModal && (
          <Modal title="Link Hardware Node" onClose={resetModals} onSubmit={handleAddDevice} status={status}>
            {!status.apiKey ? (
              <>
                <p className="text-sm text-gray-600 mb-3 bg-gray-50 p-2 rounded-lg border border-gray-200">
                  Target Zone: <span className="font-bold text-green-700">{activeGreenhouse?.name}</span>
                </p>
                <input type="text" placeholder="Device Hardware ID (e.g. esp32-node-1)" className="w-full border p-3 rounded-xl font-mono outline-none focus:ring-2 focus:ring-green-500" value={formData.deviceId} onChange={(e)=>setFormData({...formData, deviceId:e.target.value})} />
                <select className="w-full border p-3 rounded-xl outline-none bg-white focus:ring-2 focus:ring-green-500" value={formData.type} onChange={(e)=>setFormData({...formData, type:e.target.value})}>
                  <option value="hybrid">Hybrid (Sensor + Actuator)</option>
                  <option value="sensor">Sensor Only (Read-Only)</option>
                  <option value="actuator">Actuator Only (Command-Only)</option>
                </select>
              </>
            ) : (
              <div className="bg-gray-50 p-5 rounded-xl border border-gray-200 text-center">
                <p className="text-sm text-gray-800 font-bold mb-3">Your Secure API Key</p>
                <code className="block bg-white border border-green-200 p-4 rounded-lg text-green-700 font-mono text-lg break-all shadow-inner">
                  {status.apiKey}
                </code>
                <p className="text-xs text-red-500 mt-3 font-bold flex items-center justify-center gap-1">
                  Copy this now. You will not see it again!
                </p>
              </div>
            )}
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

const Modal = ({ title, children, onClose, onSubmit, status }) => (
  <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-[100] backdrop-blur-sm">
    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white p-8 rounded-3xl max-w-md w-full shadow-2xl">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">{title}</h2>
      
      <form onSubmit={onSubmit} className="space-y-4">
        {children}
        
        {status.error && (
          <div className="text-red-600 text-sm font-bold p-3 bg-red-50 rounded-lg border border-red-100">{status.error}</div>
        )}
        {status.success && (
          <div className="text-green-700 text-sm font-bold p-3 bg-green-50 rounded-lg border border-green-100 flex items-center gap-2">
            <FaCheckCircle /> {status.success}
          </div>
        )}

        <div className="flex gap-3 mt-8">
          <button type="button" onClick={onClose} className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors cursor-pointer">
            {status.apiKey ? "Close Vault" : "Cancel"}
          </button>
          {!status.apiKey && (
            <button type="submit" disabled={status.loading || status.success} className={`flex-1 py-3 text-white rounded-xl font-bold transition-colors cursor-pointer ${status.success ? 'bg-green-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'}`}>
              {status.loading ? "Processing..." : "Confirm"}
            </button>
          )}
        </div>
      </form>
    </motion.div>
  </div>
);
