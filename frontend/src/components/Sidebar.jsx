import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  BarChart3,
  Sliders,
  Settings,
  LogOut,
} from "lucide-react";

const Sidebar = () => {
  const menuItems = [
    { name: "Dashboard", path: "/dashboard", icon: <LayoutDashboard size={20} /> },
    { name: "Analytics", path: "/analytics", icon: <BarChart3 size={20} /> },
    { name: "Control Panel", path: "/control", icon: <Sliders size={20} /> },
    { name: "Settings", path: "/settings", icon: <Settings size={20} /> },
  ];
  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/login";
  };

  return (
    <div className="min-h-screen w-64 bg-green-700 text-white flex flex-col justify-between overflow-hidden shadow-xl">
      
      <div className="p-6">
        <h2 className="text-2xl font-extrabold mb-8 tracking-wide flex items-start gap-2">
          <span className="text-3xl leading-none mt-0.5" aria-hidden="true">{"\u{1F33F}"}</span>
          <span>Smart Greenhouse</span>
        </h2>

        <nav className="flex flex-col space-y-2">
          {menuItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-4 py-2 rounded-lg transition-all duration-300 
                ${
                  isActive
                    ? "bg-green-900 shadow-inner scale-[1.02]"
                    : "hover:bg-green-800 hover:scale-[1.01]"
                }`
              }
            >
              {item.icon}
              <span className="text-sm font-medium">{item.name}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      
      <div className="p-6 border-t border-green-600">
        <button
          onClick={handleLogout}
          className="w-full flex items-center space-x-3 text-red-200 hover:text-white hover:bg-red-600 rounded-lg px-4 py-2 transition-all duration-300 cursor-pointer"
        >
          <LogOut size={20} />
          <span className="text-sm font-medium">Logout</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
