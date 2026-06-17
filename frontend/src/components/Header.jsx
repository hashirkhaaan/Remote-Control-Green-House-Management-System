import React from "react";
import { Link } from "react-router-dom";

const Header = () => (
  <header className="bg-green-600 text-white py-3 px-6 flex justify-between items-center shadow">
    <Link to="/" className="text-lg font-bold tracking-wide">
      🌿 Smart Greenhouse
    </Link>
  </header>
);

export default Header;
