import React, { useContext, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SensorContext } from '../context/SensorContext';
import API from '../api/Axios.js';
import { FaTrash, FaExclamationTriangle, FaUserCircle, FaLock, FaSignOutAlt, FaChevronDown, FaChevronUp, FaMicrochip, FaLeaf } from 'react-icons/fa';

const AccordionItem = ({ id, icon: Icon, title, children, isDanger, isOpen, onToggle }) => {
  return (
    <div className={`bg-white rounded-2xl border ${isDanger ? 'border-red-200' : 'border-gray-200'} shadow-sm overflow-hidden mb-4 transition-all`}>
      <button
        type="button"
        onClick={() => onToggle(id)}
        className={`w-full p-5 flex items-center justify-between font-bold text-left cursor-pointer transition-colors ${
          isDanger ? (isOpen ? 'bg-red-50 text-red-700' : 'text-red-600 hover:bg-red-50') :
          (isOpen ? 'bg-gray-50 text-gray-800' : 'text-gray-700 hover:bg-gray-50')
        }`}
      >
        <div className="flex items-center gap-3">
          <Icon size={18} className={isDanger ? 'text-red-500' : 'text-gray-400'} /> {title}
        </div>
        {isOpen ? <FaChevronUp className="text-gray-400" /> : <FaChevronDown className="text-gray-400" />}
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="px-5 pb-5 pt-2"
          >
            <div className="pt-4 border-t border-gray-100">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function Settings() {
  const { activeGreenhouse, devices, loading, needsSetup, refreshInfrastructure } = useContext(SensorContext);
  const [profileData, setProfileData] = useState({ fullName: '', email: '' });
  const [passwordData, setPasswordData] = useState({ oldPassword: '', newPassword: '', confirmNewPassword: '' });
  const [ghData, setGhData] = useState({ name: '', location: '' });
  const [status, setStatus] = useState({ loading: false, error: '', success: '', type: '' });
  const [activeSection, setActiveSection] = useState(null);
  const [confirmState, setConfirmState] = useState({ open: false, kind: '', deviceId: '', deviceName: '' });

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData && userData !== "undefined" && userData !== "null") {
      try {
        const parsed = JSON.parse(userData);
        setProfileData({ fullName: parsed.fullName || parsed.name || '', email: parsed.email || '' });
      } catch (error) {
        console.error("Failed to parse user data", error);
      }
    }
  }, []);

  useEffect(() => {
    if (activeGreenhouse) {
      setGhData({ name: activeGreenhouse.name || '', location: activeGreenhouse.location || '' });
    }
  }, [activeGreenhouse]);

  const clearStatus = () => setTimeout(() => setStatus({ loading: false, error: '', success: '', type: '' }), 4000);
  
  const toggleSection = (sectionName) => {
    setActiveSection(prev => prev === sectionName ? null : sectionName);
    setStatus({ loading: false, error: '', success: '', type: '' });
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();

    const normalizedFullName = profileData.fullName.trim();
    const normalizedEmail = profileData.email.trim().toLowerCase();

    if (!normalizedFullName || !normalizedEmail) {
      return setStatus({ loading: false, error: 'Full name and email are required', success: '', type: 'profile' });
    }

    let storedUser = null;
    const localUserData = localStorage.getItem('user');
    if (localUserData && localUserData !== 'undefined' && localUserData !== 'null') {
      try {
        storedUser = JSON.parse(localUserData);
      } catch (error) {
        storedUser = null;
      }
    }

    const noProfileChanges =
      storedUser &&
      storedUser.fullName === normalizedFullName &&
      String(storedUser.email || '').toLowerCase() === normalizedEmail;

    if (noProfileChanges) {
      setStatus({ loading: false, error: '', success: 'No profile changes detected.', type: 'profile' });
      clearStatus();
      return;
    }

    try {
      setStatus({ loading: true, error: '', success: '', type: 'profile' });

      const res = await API.patch('/users/update-account-details', {
        fullName: normalizedFullName,
        email: normalizedEmail,
      });

      const updatedUser = {
        ...(storedUser || {}),
        ...(res.data?.data || {}),
      };

      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('user-updated'));
      setProfileData({
        fullName: updatedUser.fullName || normalizedFullName,
        email: updatedUser.email || normalizedEmail,
      });
      setStatus({ loading: false, error: '', success: 'Profile updated successfully.', type: 'profile' });
      clearStatus();
    } catch (err) {
      setStatus({ loading: false, error: err.response?.data?.message || 'Update failed', success: '', type: 'profile' });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmNewPassword) {
      return setStatus({ loading: false, error: "New passwords don't match", success: '', type: 'password' });
    }
    try {
      setStatus({ loading: true, error: '', success: '', type: 'password' });
      await API.post('/users/change-password', passwordData);
      setPasswordData({ oldPassword: '', newPassword: '', confirmNewPassword: '' });
      setStatus({ loading: false, error: '', success: 'Password changed successfully.', type: 'password' });
      clearStatus();
    } catch (err) {
      setStatus({ loading: false, error: err.response?.data?.message || 'Password update failed', success: '', type: 'password' });
    }
  };

  const handleLogout = async () => {
    try { await API.post('/users/logout'); } catch (error) { console.error("Logout failed"); } 
    finally {
      localStorage.clear();
      window.location.href = '/login';
    }
  };

  const handleUpdateGH = async (e) => {
    e.preventDefault();
    try {
      setStatus({ loading: true, error: '', success: '', type: 'greenhouse' });
      await API.patch(`/greenhouses/${activeGreenhouse._id}`, { name: ghData.name.trim(), location: ghData.location.trim() });
      await refreshInfrastructure();
      setStatus({ loading: false, error: '', success: 'Zone updated successfully.', type: 'greenhouse' });
      clearStatus();
    } catch (err) {
      setStatus({ loading: false, error: err.response?.data?.message || 'Update failed', success: '', type: 'greenhouse' });
    }
  };

  const closeConfirm = () => setConfirmState({ open: false, kind: '', deviceId: '', deviceName: '' });

  const handleDeleteGH = () => {
    setConfirmState({ open: true, kind: 'greenhouse', deviceId: '', deviceName: '' });
  };

  const handleRemoveDevice = (deviceId, deviceName) => {
    setConfirmState({ open: true, kind: 'device', deviceId, deviceName });
  };

  const runConfirmedAction = async () => {
    const actionType = confirmState.kind === 'device' ? 'devices' : 'danger';

    try {
      setStatus({ loading: true, error: '', success: '', type: actionType });

      if (confirmState.kind === 'greenhouse') {
        await API.delete(`/greenhouses/${activeGreenhouse._id}`);
        await refreshInfrastructure();
        setActiveSection(null);
        setStatus({ loading: false, error: '', success: 'Zone deleted successfully.', type: 'danger' });
      }

      if (confirmState.kind === 'device') {
        await API.delete(`/devices/${confirmState.deviceId}`);
        await refreshInfrastructure();
        setStatus({ loading: false, error: '', success: `${confirmState.deviceName} removed successfully.`, type: 'devices' });
      }

      closeConfirm();
      clearStatus();
    } catch (err) {
      setStatus({
        loading: false,
        error: err.response?.data?.message || (confirmState.kind === 'device' ? 'Failed to remove device' : 'Deletion failed'),
        success: '',
        type: actionType
      });
      closeConfirm();
    }
  };

  if (loading) return <div className="p-10 text-center font-bold text-green-700">Loading Configuration...</div>;

  return (
    <div className="p-6 min-h-screen bg-gray-50 pb-20">
      <div className="mb-8 border-b border-gray-200 pb-4 flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">System Settings</h1>
          <p className="text-sm text-gray-500 mt-1">Manage profile, active zones, and infrastructure.</p>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-2 bg-red-50 text-red-600 px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-100 transition-colors cursor-pointer">
          <FaSignOutAlt /> Logout
        </button>
      </div>

      <div className="max-w-3xl mx-auto">
        
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3 ml-2">Personal Settings</h2>
        
        
        <AccordionItem
          id="profile"
          icon={FaUserCircle}
          title="Update Profile Details"
          isOpen={activeSection === 'profile'}
          onToggle={toggleSection}
        >
          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase">Full Name</label>
              <input type="text" value={profileData.fullName} onChange={(e) => setProfileData({...profileData, fullName: e.target.value})} className="w-full border p-2.5 rounded-xl outline-none mt-1" required />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase">Email Address</label>
              <input type="email" value={profileData.email} onChange={(e) => setProfileData({...profileData, email: e.target.value})} className="w-full border p-2.5 rounded-xl outline-none mt-1" required />
            </div>
            {status.type === 'profile' && status.error && <div className="text-red-500 text-sm font-medium">{status.error}</div>}
            {status.type === 'profile' && status.success && <div className="text-green-600 text-sm font-medium">{status.success}</div>}
            <button type="submit" disabled={status.loading} className="w-full bg-gray-900 text-white py-2.5 rounded-xl font-bold hover:bg-gray-800 transition-colors cursor-pointer">
              Save Profile Changes
            </button>
          </form>
        </AccordionItem>

        
        <AccordionItem
          id="security"
          icon={FaLock}
          title="Change Password"
          isOpen={activeSection === 'security'}
          onToggle={toggleSection}
        >
          <form onSubmit={handleChangePassword} className="space-y-4">
            <input type="password" placeholder="Current Password" value={passwordData.oldPassword} onChange={(e) => setPasswordData({...passwordData, oldPassword: e.target.value})} className="w-full border p-2.5 rounded-xl outline-none" required />
            <input type="password" placeholder="New Password" value={passwordData.newPassword} onChange={(e) => setPasswordData({...passwordData, newPassword: e.target.value})} className="w-full border p-2.5 rounded-xl outline-none" required />
            <input type="password" placeholder="Confirm New Password" value={passwordData.confirmNewPassword} onChange={(e) => setPasswordData({...passwordData, confirmNewPassword: e.target.value})} className="w-full border p-2.5 rounded-xl outline-none" required />
            {status.type === 'password' && status.error && <div className="text-red-500 text-sm font-medium">{status.error}</div>}
            {status.type === 'password' && status.success && <div className="text-green-600 text-sm font-medium">{status.success}</div>}
            <button type="submit" disabled={status.loading} className="w-full bg-gray-900 text-white py-2.5 rounded-xl font-bold hover:bg-gray-800 transition-colors cursor-pointer">
              Update Password
            </button>
          </form>
        </AccordionItem>

        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-3 mt-10 ml-2">Infrastructure Settings</h2>

        {needsSetup ? (
          <div className="bg-white p-6 rounded-2xl border border-dashed border-gray-300 text-center">
            <p className="text-gray-500">No active zone. Create a greenhouse to unlock infrastructure settings.</p>
          </div>
        ) : (
          <>
            
            <AccordionItem
              id="zone"
              icon={FaLeaf}
              title="Zone Configuration"
              isOpen={activeSection === 'zone'}
              onToggle={toggleSection}
            >
              <form onSubmit={handleUpdateGH} className="space-y-4">
                <input type="text" placeholder="Greenhouse Name" value={ghData.name} onChange={(e) => setGhData({...ghData, name: e.target.value})} className="w-full border p-2.5 rounded-xl outline-none" required />
                <input type="text" placeholder="Location" value={ghData.location} onChange={(e) => setGhData({...ghData, location: e.target.value})} className="w-full border p-2.5 rounded-xl outline-none" />
                {status.type === 'greenhouse' && status.error && <div className="text-red-500 text-sm font-medium">{status.error}</div>}
                {status.type === 'greenhouse' && status.success && <div className="text-green-600 text-sm font-medium">{status.success}</div>}
                <button type="submit" disabled={status.loading} className="w-full bg-green-600 text-white py-2.5 rounded-xl font-bold hover:bg-green-700 transition-colors cursor-pointer">
                  Save Zone Changes
                </button>
              </form>
            </AccordionItem>

            
            <AccordionItem
              id="devices"
              icon={FaMicrochip}
              title="Manage Hardware Nodes"
              isOpen={activeSection === 'devices'}
              onToggle={toggleSection}
            >
              <div className="space-y-3">
                {devices.length > 0 ? devices.map(dev => (
                  <div key={dev._id} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border border-gray-200">
                    <div>
                      <div className="text-sm font-bold text-gray-700">{dev.name}</div>
                      <div className="text-[10px] text-gray-400 font-mono">ID: {dev.deviceId} | Type: <span className="uppercase">{dev.type}</span></div>
                    </div>
                    <button type="button" onClick={() => handleRemoveDevice(dev.deviceId, dev.name)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer" title="Remove Device">
                      <FaTrash size={14} />
                    </button>
                  </div>
                )) : (
                  <div className="text-sm text-gray-500 italic text-center py-2">No hardware linked to this zone.</div>
                )}
                {status.type === 'devices' && status.error && <div className="text-red-500 text-sm font-medium">{status.error}</div>}
                {status.type === 'devices' && status.success && <div className="text-green-600 text-sm font-medium">{status.success}</div>}
              </div>
            </AccordionItem>

            
            <AccordionItem
              id="danger"
              icon={FaExclamationTriangle}
              title="Delete Current Zone"
              isDanger={true}
              isOpen={activeSection === 'danger'}
              onToggle={toggleSection}
            >
              <p className="text-sm text-red-600 mb-4 font-medium">
                Deleting this greenhouse will completely erase its identity, hardware configurations, and historical telemetry data. This action cannot be undone.
              </p>
              {status.type === 'danger' && status.error && <div className="text-red-500 text-sm font-medium mb-3">{status.error}</div>}
              {status.type === 'danger' && status.success && <div className="text-green-600 text-sm font-medium mb-3">{status.success}</div>}
              <button type="button" onClick={handleDeleteGH} className="w-full bg-red-600 text-white py-2.5 rounded-xl font-bold hover:bg-red-700 transition-colors shadow-sm cursor-pointer">
                Delete {activeGreenhouse?.name}
              </button>
            </AccordionItem>
          </>
        )}

      </div>

      <AnimatePresence>
        {confirmState.open && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[110]">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl border border-gray-200"
            >
              <h3 className="text-lg font-bold text-gray-800 mb-2">
                {confirmState.kind === 'device' ? 'Remove Hardware Node?' : 'Delete Current Zone?'}
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                {confirmState.kind === 'device'
                  ? `This will remove ${confirmState.deviceName} and its telemetry history permanently.`
                  : 'This will permanently delete this greenhouse, all linked nodes, and telemetry history.'}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeConfirm}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold hover:bg-gray-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={runConfirmedAction}
                  disabled={status.loading}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 transition-colors cursor-pointer"
                >
                  {status.loading ? 'Processing...' : 'Confirm'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
