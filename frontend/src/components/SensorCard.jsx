import React from "react";
import { motion } from "framer-motion";

const SensorCard = ({ title, value, unit, icon, color, subtitle = "" }) => {
  return (
    <motion.div
      whileHover={{ scale: 1.03 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className={`bg-white shadow-md rounded-2xl p-5 flex flex-col items-center justify-center border-t-4 ${color} transition-all`}
    >
      <div className="text-4xl mb-2">{icon}</div>
      <h3 className="text-gray-700 font-semibold">{title}</h3>
      {subtitle && <p className="text-xs text-gray-500 mb-1 text-center">{subtitle}</p>}
      <p className="text-2xl font-bold text-gray-900">
        {value}
        <span className="text-lg text-gray-500"> {unit}</span>
      </p>
    </motion.div>
  );
};

export default SensorCard;
