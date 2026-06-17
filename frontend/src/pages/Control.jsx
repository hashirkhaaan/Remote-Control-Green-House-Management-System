import React, { useContext, useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { SensorContext } from '../context/SensorContext';
import API from '../api/Axios.js';
import { FaPowerOff, FaFan, FaTint, FaLightbulb, FaTrash, FaRobot } from 'react-icons/fa';
import { GiValve } from 'react-icons/gi';

const getActuatorsForDevice = (device) => {
  if (Array.isArray(device?.actuators) && device.actuators.length > 0) {
    return device.actuators;
  }

  if (device?.type === 'actuator' || device?.type === 'hybrid') {
    return [{ actuatorId: 'pump-1', label: 'Water Pump', status: 'off' }];
  }

  return [];
};

const getDeviceIdentity = (device) => {
  return String(device?.deviceId || device?._id || '').trim();
};

const getStateKey = (device, actuator) => {
  return `${getDeviceIdentity(device)}-${actuator?.actuatorId || 'unknown'}`;
};

export default function Control() {
  const { activeGreenhouse, devices, loading, needsSetup } = useContext(SensorContext);
  
  const [actuatorStates, setActuatorStates] = useState({});
  const [processing, setProcessing] = useState(null);
  const [feedback, setFeedback] = useState({ error: '', success: '' });
  const [automationRules, setAutomationRules] = useState([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState('');
  const [ruleForm, setRuleForm] = useState({
    name: 'Soil Moisture Rescue',
    deviceId: '',
    metric: 'soilMoisture',
    operator: 'lte',
    threshold: 30,
    targetStatus: 'on',
    actuatorId: 'pump-1',
    cooldownSeconds: 180,
  });

  const controllableDevices = devices.filter(
    (dev) => dev.type === 'actuator' || dev.type === 'hybrid'
  );

  const hybridDevices = useMemo(
    () => devices.filter((dev) => dev.type === 'hybrid'),
    [devices]
  );

  useEffect(() => {
    const initialState = {};
    devices.forEach(device => {
      if (device.type !== 'actuator' && device.type !== 'hybrid') return;

      getActuatorsForDevice(device).forEach(act => {
        initialState[getStateKey(device, act)] = act.status === 'on';
      });
    });
    setActuatorStates(initialState);
  }, [devices]);

  useEffect(() => {
    if (!hybridDevices.length) {
      setRuleForm((prev) => ({ ...prev, deviceId: '' }));
      return;
    }

    const selectedStillExists = hybridDevices.some((dev) => String(dev._id) === String(ruleForm.deviceId));
    if (!ruleForm.deviceId || !selectedStillExists) {
      setRuleForm((prev) => ({ ...prev, deviceId: hybridDevices[0]._id }));
    }
  }, [hybridDevices, ruleForm.deviceId]);

  const fetchAutomationRules = async () => {
    if (!activeGreenhouse?._id) {
      setAutomationRules([]);
      return;
    }

    try {
      setRulesLoading(true);
      setRulesError('');
      const res = await API.get(`/automation-rules?greenhouseId=${activeGreenhouse._id}`);
      setAutomationRules(res.data?.data || []);
    } catch (error) {
      setRulesError(error.response?.data?.message || 'Failed to fetch automation rules');
    } finally {
      setRulesLoading(false);
    }
  };

  useEffect(() => {
    fetchAutomationRules();
  }, [activeGreenhouse?._id]);

const handleToggle = async (device, actuator) => {
    const stateKey = getStateKey(device, actuator);
    if (processing === stateKey) return;

    const isCurrentlyOn = Boolean(actuatorStates[stateKey]);
    const nextStatus = isCurrentlyOn ? 'off' : 'on';
    
    try {
      setProcessing(stateKey);
      setFeedback({ error: '', success: '' });
      await API.put(`/devices/${device.deviceId}/actuator/${actuator.actuatorId}`, { 
        status: nextStatus 
      });

      setActuatorStates(prev => ({ ...prev, [stateKey]: nextStatus === 'on' }));
      setFeedback({ error: '', success: `${device.name}: ${actuator.label || actuator.name || 'Actuator'} turned ${nextStatus.toUpperCase()}.` });
    } catch (error) {
      console.error("Control Command Failed:", error);
      setFeedback({ error: error.response?.data?.message || 'Failed to update device status.', success: '' });
    } finally {
      setProcessing(null);
    }
};

  const handleCreateRule = async (e) => {
    e.preventDefault();

    if (!activeGreenhouse?._id || !ruleForm.deviceId || !ruleForm.name.trim()) {
      setRulesError('Rule name and hybrid node are required');
      return;
    }

    try {
      setRulesError('');
      await API.post('/automation-rules', {
        greenhouseId: activeGreenhouse._id,
        deviceId: ruleForm.deviceId,
        name: ruleForm.name.trim(),
        metric: ruleForm.metric,
        operator: ruleForm.operator,
        threshold: Number(ruleForm.threshold),
        targetStatus: ruleForm.targetStatus,
        actuatorId: String(ruleForm.actuatorId || 'pump-1').trim() || 'pump-1',
        cooldownSeconds: Number(ruleForm.cooldownSeconds),
      });

      await fetchAutomationRules();
      setRuleForm((prev) => ({ ...prev, name: 'Soil Moisture Rescue' }));
    } catch (error) {
      setRulesError(error.response?.data?.message || 'Failed to create automation rule');
    }
  };

  const handleToggleRule = async (rule) => {
    try {
      await API.patch(`/automation-rules/${rule._id}`, { enabled: !rule.enabled });
      setAutomationRules((prev) => prev.map((item) => (
        item._id === rule._id ? { ...item, enabled: !item.enabled } : item
      )));
    } catch (error) {
      setRulesError(error.response?.data?.message || 'Failed to toggle rule');
    }
  };

  const handleDeleteRule = async (ruleId) => {
    try {
      await API.delete(`/automation-rules/${ruleId}`);
      setAutomationRules((prev) => prev.filter((rule) => rule._id !== ruleId));
    } catch (error) {
      setRulesError(error.response?.data?.message || 'Failed to delete rule');
    }
  };

  if (loading) return <div className="p-10 text-center font-bold text-green-700">Loading Control Panel...</div>;

  if (needsSetup || !activeGreenhouse) {
    return (
      <div className="p-10 text-center flex flex-col items-center justify-center min-h-[70vh]">
        <GiValve size={60} className="text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-700">No Active Zone</h2>
        <p className="text-gray-500">Set up a greenhouse and link hardware to access controls.</p>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-gray-50">
      <div className="mb-8 border-b border-gray-200 pb-4">
        <h1 className="text-2xl font-bold text-gray-800">Command & Control</h1>
        <p className="text-sm text-gray-500 mt-1">
          Active Zone: <span className="font-bold text-green-700">{activeGreenhouse.name}</span>
        </p>
        {feedback.error && <p className="text-sm text-red-600 mt-2 font-medium">{feedback.error}</p>}
        {feedback.success && <p className="text-sm text-green-700 mt-2 font-medium">{feedback.success}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {controllableDevices.length > 0 ? (
          controllableDevices.map((device) => (
            getActuatorsForDevice(device).map((actuator) => {
              const stateKey = getStateKey(device, actuator);
              const isON = actuatorStates[stateKey] || false;
              const isProcessing = processing === stateKey;
              const actName = actuator?.label || actuator?.name || "Water Pump";
              const nodeName = device?.name || "Unnamed Node";
              const nodeHardwareId = device?.deviceId || device?._id || "N/A";

              return (
                <motion.div 
                  key={stateKey}
                  whileHover={{ scale: 1.02 }}
                  className={`p-6 rounded-3xl border transition-all duration-300 shadow-sm ${
                    isON ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'
                  }`}
                >
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h3 className="text-lg font-bold text-gray-800">{actName}</h3>
                      <p className="text-xs text-gray-500">Node: <span className="font-semibold text-gray-700">{nodeName}</span></p>
                      <code className="text-[11px] text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded inline-block mt-1 font-mono">ID: {nodeHardwareId}</code>
                    </div>
                    <div className={`p-3 rounded-full ${isON ? 'bg-green-200 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                      {actName.toLowerCase().includes('fan') ? <FaFan className={isON ? 'animate-spin' : ''} /> : 
                       actName.toLowerCase().includes('pump') ? <FaTint /> : 
                       actName.toLowerCase().includes('light') ? <FaLightbulb /> : <FaPowerOff />}
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <span className="text-sm font-semibold text-gray-600 uppercase">
                      Status: <span className={isON ? 'text-green-600' : 'text-gray-400'}>{isON ? 'ON' : 'OFF'}</span>
                    </span>
                    
                    <button 
                      onClick={() => handleToggle(device, actuator)}
                      disabled={isProcessing}
                      className={`relative w-14 h-8 flex items-center rounded-full p-1 transition-colors duration-300 cursor-pointer ${
                        isProcessing ? 'opacity-50 cursor-not-allowed' : ''
                      } ${isON ? 'bg-green-500' : 'bg-gray-300'}`}
                    >
                      <motion.div 
                        layout
                        className="w-6 h-6 bg-white rounded-full shadow-md"
                        animate={{ x: isON ? 24 : 0 }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      />
                    </button>
                  </div>
                </motion.div>
              );
            })
          ))
        ) : (
          <div className="col-span-full p-12 bg-white rounded-3xl border border-dashed border-gray-300 text-center">
            <h3 className="text-lg font-bold text-gray-700 mb-2">No Actuators Found</h3>
            <p className="text-gray-500">Ensure your hardware has actuators linked in the database.</p>
          </div>
        )}
      </div>

      <div className="mt-10 bg-white rounded-3xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <FaRobot className="text-green-700" />
          <h2 className="text-xl font-bold text-gray-800">Automation Rules</h2>
        </div>

        <p className="text-sm text-gray-500 mb-4">
          Create threshold-based rules. Example: if soil moisture &lt;= 30 then turn pump ON.
        </p>

        <form onSubmit={handleCreateRule} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <input
            type="text"
            placeholder="Rule Name"
            value={ruleForm.name}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, name: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500"
          />

          <select
            value={ruleForm.deviceId}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, deviceId: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500 bg-white"
            disabled={!hybridDevices.length}
          >
            {hybridDevices.length === 0 ? (
              <option value="">No hybrid node available</option>
            ) : (
              hybridDevices.map((device) => (
                <option key={device._id} value={device._id}>
                  {device.name} ({device.deviceId})
                </option>
              ))
            )}
          </select>

          <select
            value={ruleForm.metric}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, metric: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="temperature">Temperature</option>
            <option value="humidity">Humidity</option>
            <option value="soilMoisture">Soil Moisture</option>
          </select>

          <select
            value={ruleForm.operator}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, operator: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="lte">&lt;=</option>
            <option value="lt">&lt;</option>
            <option value="gte">&gt;=</option>
            <option value="gt">&gt;</option>
          </select>

          <input
            type="number"
            value={ruleForm.threshold}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, threshold: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500"
            placeholder="Threshold"
          />

          <input
            type="text"
            value={ruleForm.actuatorId}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, actuatorId: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500"
            placeholder="Actuator ID"
          />

          <select
            value={ruleForm.targetStatus}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, targetStatus: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500 bg-white"
          >
            <option value="on">Turn ON</option>
            <option value="off">Turn OFF</option>
          </select>

          <input
            type="number"
            min="0"
            value={ruleForm.cooldownSeconds}
            onChange={(e) => setRuleForm((prev) => ({ ...prev, cooldownSeconds: e.target.value }))}
            className="border rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-green-500"
            placeholder="Cooldown (sec)"
          />

          <button
            type="submit"
            className="bg-green-600 text-white rounded-xl px-4 py-2 font-bold hover:bg-green-700 transition-colors cursor-pointer"
            disabled={!hybridDevices.length}
          >
            Add Rule
          </button>
        </form>

        {rulesError && <p className="text-sm text-red-600 mb-3">{rulesError}</p>}

        {rulesLoading ? (
          <p className="text-sm text-gray-500">Loading automation rules...</p>
        ) : automationRules.length === 0 ? (
          <p className="text-sm text-gray-500">No automation rules yet for this greenhouse.</p>
        ) : (
          <div className="space-y-3">
            {automationRules.map((rule) => (
              <div key={rule._id} className="border border-gray-200 rounded-xl p-4 bg-gray-50 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <p className="font-bold text-gray-800">{rule.name}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {rule.device?.name || 'Node'} ({rule.device?.deviceId || 'N/A'}) | If {rule.metric} {rule.operator} {rule.threshold}, set {rule.actuatorId} {rule.targetStatus.toUpperCase()} | cooldown {rule.cooldownSeconds}s
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      rule.enabled
                        ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                        : 'bg-gray-100 text-gray-700 border-gray-200'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(rule._id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-red-200 bg-red-100 text-red-700 hover:bg-red-200 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1"><FaTrash /> Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
