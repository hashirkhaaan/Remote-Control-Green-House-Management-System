import React from "react";

const Footer = () => (
  <footer className="bg-green-600 text-white text-center py-2 mt-8">
    <p className="text-sm">
      © {new Date().getFullYear()} Smart Greenhouse | All rights reserved.
    </p>
  </footer>
);

export default Footer;
