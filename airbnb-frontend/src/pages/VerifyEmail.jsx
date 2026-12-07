import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail, ShieldCheck, KeyRound, RefreshCw } from "lucide-react";

const API_BASE_URL = "http://localhost:8084";

function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();

  const initialEmail =
    location.state?.email ||
    sessionStorage.getItem("pendingVerificationEmail") ||
    "";

  const [email, setEmail] = useState(initialEmail);
  const [isEditingEmail, setIsEditingEmail] = useState(!initialEmail);
  const [otp, setOtp] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(initialEmail ? 30 : 0);
  const [apiError, setApiError] = useState("");
  const [successMessage, setSuccessMessage] = useState(
    location.state?.infoMessage || ""
  );

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setResendCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleOtpChange = (event) => {
    const digitsOnly = event.target.value.replace(/\D/g, "").slice(0, 6);
    setOtp(digitsOnly);
    setApiError("");
  };

  const handleVerifySubmit = async (event) => {
    event.preventDefault();
    setApiError("");
    setSuccessMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedOtp = otp.trim();

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setApiError("Please enter a valid registered email address.");
      return;
    }

    if (trimmedOtp.length !== 6) {
      setApiError("Please enter the 6-digit OTP sent to your email.");
      return;
    }

    setIsVerifying(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/verify-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          email: normalizedEmail,
          otp: trimmedOtp,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setApiError(data.message || "Invalid or expired OTP. Please try again.");
        return;
      }

      sessionStorage.removeItem("pendingVerificationEmail");
      setSuccessMessage(
        data.message || "Email verified successfully! Redirecting..."
      );

      // Verify whether backend established an authenticated session
      const meResponse = await fetch(`${API_BASE_URL}/api/auth/me`, {
        credentials: "include",
      }).catch(() => null);

      setTimeout(() => {
        if (meResponse && meResponse.ok) {
          navigate("/");
        } else {
          navigate("/login", {
            state: {
              verifiedEmail: normalizedEmail,
              successMessage:
                "Email verified successfully! Please log in to continue.",
            },
          });
        }
      }, 900);
    } catch {
      setApiError("Unable to connect to the server. Is backend running?");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (isResending || resendCooldown > 0) return;
    setApiError("");
    setSuccessMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setApiError("Enter a valid email address before requesting a new OTP.");
      return;
    }

    setIsResending(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/resend-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ email: normalizedEmail }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        sessionStorage.setItem("pendingVerificationEmail", normalizedEmail);
        setOtp("");
        setResendCooldown(30);
        setSuccessMessage(
          data.message || "A new verification OTP has been sent to your email."
        );
      } else if (response.status === 404) {
        setApiError(
          "Resend OTP is not enabled on the running backend yet. Please update and restart the backend."
        );
      } else {
        setApiError(data.message || "Unable to resend OTP. Please try again.");
      }
    } catch {
      setApiError("Unable to connect to the server. Is backend running?");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f7f7] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-[#FF385C]">
            <ShieldCheck size={28} />
          </div>
          <h1 className="text-3xl font-bold text-[#222222]">
            Verify your email
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Enter the 6-digit verification code sent to your Gmail inbox
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 shadow-[0_20px_60px_rgba(0,0,0,0.08)] p-8">
          {apiError && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm text-center"
            >
              {apiError}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-4 p-3 rounded-xl bg-green-50 border border-green-200 text-green-700 text-sm text-center"
            >
              {successMessage}
            </div>
          )}

          <form onSubmit={handleVerifySubmit} className="space-y-5">
            {isEditingEmail ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Registered email address
                </label>
                <div className="relative">
                  <Mail
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setApiError("");
                    }}
                    placeholder="Enter your email"
                    className="w-full h-12 rounded-xl border border-gray-300 pl-11 pr-4 outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/10"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <span className="block text-xs text-gray-500">
                    Verification email
                  </span>
                  <span className="block truncate font-semibold text-gray-900">
                    {email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditingEmail(true)}
                  className="ml-3 shrink-0 text-xs font-semibold text-[#FF385C] hover:underline"
                >
                  Change
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="otp"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                6-digit OTP code
              </label>
              <div className="relative">
                <KeyRound
                  size={19}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={handleOtpChange}
                  placeholder="• • • • • •"
                  className="w-full h-12 rounded-xl border border-gray-300 pl-11 pr-4 text-center text-lg font-semibold tracking-[0.4em] text-gray-900 outline-none transition focus:border-[#FF385C] focus:ring-2 focus:ring-[#FF385C]/10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className={`w-full h-12 rounded-xl bg-[#FF385C] text-white font-semibold transition shadow-lg ${
                isVerifying
                  ? "opacity-70 cursor-not-allowed"
                  : "hover:bg-[#e93150] shadow-[#FF385C]/20"
              }`}
            >
              {isVerifying ? "Verifying OTP..." : "Verify & Continue"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-5 text-sm">
            <span className="text-gray-500">Didn’t receive the code?</span>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isResending || resendCooldown > 0}
              className="inline-flex items-center gap-1.5 font-semibold text-[#FF385C] transition hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
            >
              <RefreshCw
                size={14}
                className={isResending ? "animate-spin" : ""}
              />
              <span>
                {isResending
                  ? "Sending..."
                  : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : "Resend OTP"}
              </span>
            </button>
          </div>

          <div className="mt-4 text-center text-xs text-gray-500">
            <Link to="/signup" className="font-medium hover:text-gray-800">
              Back to Sign up
            </Link>
            <span className="mx-2">•</span>
            <Link to="/login" className="font-medium hover:text-gray-800">
              Go to Log in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VerifyEmail;
