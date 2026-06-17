import React, { useEffect, useState } from "react";
import { Menu } from "lucide-react";

const getStoredUserName = () => {
  const rawUser = localStorage.getItem("user");

  if (!rawUser || rawUser === "undefined" || rawUser === "null") {
    return "User";
  }

  try {
    const parsedUser = JSON.parse(rawUser);
    const fullName = String(parsedUser?.fullName || parsedUser?.name || "").trim();

    if (fullName) return fullName;

    const email = String(parsedUser?.email || "").trim();
    if (email.includes("@")) return email.split("@")[0];
  } catch (error) {
    return "User";
  }

  return "User";
};

export default function Navbar({ onToggleSidebar }) {
  const [displayName, setDisplayName] = useState(() => getStoredUserName());

  useEffect(() => {
    const syncUserName = () => {
      setDisplayName(getStoredUserName());
    };

    window.addEventListener("storage", syncUserName);
    window.addEventListener("user-updated", syncUserName);

    return () => {
      window.removeEventListener("storage", syncUserName);
      window.removeEventListener("user-updated", syncUserName);
    };
  }, []);

  return (
    <nav className="w-full h-16 bg-green-700 shadow-md flex justify-between items-center px-6 text-white">
      <div className="flex items-center space-x-4">
        
        <button
          onClick={onToggleSidebar}
          className="p-2 rounded-lg bg-green-600 hover:bg-green-500 transition"
        >
          <Menu size={20} />
        </button>

        <h1 className="text-2xl font-semibold tracking-wide">
          Greenhouse Monitor
        </h1>
      </div>

      <div className="text-sm opacity-80 flex items-center gap-2">
        <span className="max-w-[220px] truncate">Welcome, {displayName}</span>
        <span className="text-base leading-none" aria-hidden="true">{"\u{1F33F}"}</span>
      </div>
    </nav>
  );
}
