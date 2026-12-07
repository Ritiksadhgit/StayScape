import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: location.state?.verifiedEmail || "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  
  // API states
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [requiresVerification, setRequiresVerification] = useState(false);
  const [successMessage, setSuccessMessage] = useState(
    location.state?.successMessage || ""
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
    setErrors((previousErrors) => ({
      ...previousErrors,
      [name]: "",
    }));
    setApiError("");
    setRequiresVerification(false);
    setSuccessMessage("");
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = "Enter a valid email address";
    }
    if (!formData.password) {
      newErrors.password = "Password is required";
    }
    return newErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError("");
    setRequiresVerification(false);
    setSuccessMessage("");

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("http://localhost:8084/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setSuccessMessage("Login successful! Redirecting...");
        setTimeout(() => navigate("/"), 1200);
      } else {
        const message = data.message || "Invalid email or password";
        setApiError(message);
        if (
          data.emailVerified === false ||
          message.toLowerCase().includes("verify")
        ) {
          setRequiresVerification(true);
        }
      }
    } catch {
      setApiError("Unable to connect to the server. Is backend running?");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-white to-[#f7f7f7] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#222222]">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Log in to Airbnb to book your next stay
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl border border-gray-200 shadow-[0_20px_60px_rgba(0,0,0,0.08)] p-8">
          
          {apiError && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm text-center">
              <p>{apiError}</p>
              {requiresVerification && (
                <button
                  type="button"
                  onClick={() => {
                    const normalized = formData.email.trim().toLowerCase();
                    if (normalized) {
                      sessionStorage.setItem("pendingVerificationEmail", normalized);
                    }
                    navigate("/verify-email", {
                      state: { email: normalized },
                    });
                  }}
                  className="mt-2 font-semibold text-[#FF385C] underline"
                >
                  Verify email now
                </button>
              )}
            </div>
          )}
          
          {successMessage && (
            <div className="mb-4 p-3 rounded-xl bg-green-50 border border-green-200 text-green-600 text-sm text-center">
              {successMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email address
              </label>
              <div className="relative">
                <Mail
                  size={19}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                  className={`w-full h-12 rounded-xl border ${
                    errors.email ? "border-red-500" : "border-gray-300"
                  } pl-11 pr-4 outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/10`}
                />
              </div>
              {errors.email && (
                <p className="text-red-500 text-xs mt-1">{errors.email}</p>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock
                  size={19}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className={`w-full h-12 rounded-xl border ${
                    errors.password ? "border-red-500" : "border-gray-300"
                  } pl-11 pr-12 outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-500 text-xs mt-1">{errors.password}</p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full h-12 rounded-xl bg-[#FF385C] text-white font-semibold transition shadow-lg mt-2
                ${isLoading ? "opacity-70 cursor-not-allowed" : "hover:bg-[#e93150] shadow-[#FF385C]/20"}
              `}
            >
              {isLoading ? "Logging in..." : "Log in"}
            </button>
          </form>

          {/* Signup Link */}
          <div className="mt-7 pt-6 border-t border-gray-200 text-center">
            <p className="text-sm text-gray-500">
              Don't have an account?{" "}
              <Link
                to="/signup"
                className="font-semibold text-[#FF385C] hover:underline"
              >
                Sign up
              </Link>
            </p>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-400 mt-6">
          StayScape vacation rentals
        </p>
      </div>
    </div>
  );
}

export default Login;