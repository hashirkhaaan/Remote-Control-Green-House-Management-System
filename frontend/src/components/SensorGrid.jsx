import React from "react";
import SensorCard from "./SensorCard";
import { Sun, Thermometer, Droplets, Waves } from "lucide-react";

const SensorGrid = () => {
  const sensors = [
    { title: "Temperature", value: "28", unit: "°C", icon: <Thermometer />, color: "border-orange-400" },
    { title: "Humidity", value: "62", unit: "%", icon: <Droplets />, color: "border-blue-400" },
    { title: "Soil Moisture", value: "45", unit: "%", icon: <Waves />, color: "border-green-400" },
    { title: "Light Intensity", value: "80", unit: "%", icon: <Sun />, color: "border-yellow-400" },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-6">
      {sensors.map((sensor, index) => (
        <SensorCard key={index} {...sensor} />
      ))}
    </div>
  );
};

export default SensorGrid;
