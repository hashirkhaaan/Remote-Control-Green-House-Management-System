import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import Header from "../components/Header.jsx";
import Footer from "../components/Footer.jsx";
import API from "../api/Axios.js";

const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [isExiting, setIsExiting] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!email) newErrors.email = "Email is required.";
    if (!password) newErrors.password = "Password is required.";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      const response = await API.post('/users/login', {
        email: email,
        password: password
      });
      const userData = response.data.data;
      localStorage.setItem("user", JSON.stringify(userData));
      localStorage.setItem("isLoggedIn", "true");

      setIsExiting(true);
      setTimeout(() => {
        window.location.href = "/dashboard"; 
      }, 600);

    } catch (error) {
      console.error("Login failed:", error);
      const backendError = error.response?.data?.message || "Invalid email or password.";
      setErrors({ email: backendError, password: backendError });
    }
  };

  return (
    <AnimatePresence mode="wait">
      {!isExiting && (
        <motion.div
          className="flex flex-col min-h-screen bg-green-50"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        >
          <Header />

          <div className="flex-grow flex items-center justify-center px-4">
            <motion.div
              className="bg-white p-8 rounded-2xl shadow-md w-full max-w-md"
              animate={
                Object.keys(errors).length > 0
                  ? { x: [0, -10, 10, -10, 0] } 
                  : {}
              }
              transition={{ duration: 0.4 }}
            >
              <h2 className="text-2xl font-bold text-center text-green-700 mb-6">
                Login to Your Account
              </h2>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-gray-700 text-sm mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full border p-2 rounded-lg focus:outline-none focus:ring-2 ${errors.email
                        ? "border-red-400 focus:ring-red-300"
                        : "border-gray-300 focus:ring-green-400"
                      }`}
                    placeholder="you@example.com"
                  />
                  {errors.email && (
                    <motion.p
                      className="text-red-500 text-xs mt-1"
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      {errors.email}
                    </motion.p>
                  )}
                </div>

                <div>
                  <label className="block text-gray-700 text-sm mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full border p-2 rounded-lg focus:outline-none focus:ring-2 ${errors.password
                        ? "border-red-400 focus:ring-red-300"
                        : "border-gray-300 focus:ring-green-400"
                      }`}
                    placeholder="Enter your password"
                  />
                  {errors.password && (
                    <motion.p
                      className="text-red-500 text-xs mt-1"
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      {errors.password}
                    </motion.p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 transition-all cursor-pointer"
                >
                  Login
                </button>
              </form>

              <p className="text-sm text-center mt-3">
                Don't have an account?{" "}
                <Link
                  to="/signup"
                  className="text-green-700 font-semibold hover:underline"
                >
                  Sign Up
                </Link>
              </p>
            </motion.div>
          </div>

          <Footer />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Login;
