import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { getStudentImageUrl } from "../../utils/imageUtils";
import { User, Calendar, LogOut, Menu, KeyRound, X } from "lucide-react";
import { authService } from "../../services/authService";
import api from "../../services/api";

export const Navbar = ({ title, onMenuToggle }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");
  const [pwSubmitting, setPwSubmitting] = useState(false);

  const canChangePassword = ["admin", "faculty", "mentor", "student"].includes(user?.role);

  const closePwModal = () => {
    setPwModalOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPwError("");
    setPwSuccess("");
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwError("");
    setPwSuccess("");
    if (!currentPassword) {
      setPwError("Enter your current password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New password and confirmation do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword.includes("\u0000")) {
      setPwError("New password cannot contain null bytes.");
      return;
    }
    if (new TextEncoder().encode(newPassword).length > 72) {
      setPwError("New password cannot exceed 72 UTF-8 bytes.");
      return;
    }
    setPwSubmitting(true);
    try {
      const res = await authService.changePassword(currentPassword, newPassword, confirmPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwSuccess(res?.message || "Password changed successfully. Please sign in again.");
      setTimeout(() => {
        closePwModal();
        logout();
        navigate("/login");
      }, 1000);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setPwError(typeof detail === "string" ? detail : "Unable to change password. Please verify your inputs.");
    } finally {
      setPwSubmitting(false);
    }
  };


  const originalAdminToken = sessionStorage.getItem("original_admin_token") || localStorage.getItem("original_admin_token");

  const handleEndImpersonation = () => {
    const adminToken = sessionStorage.getItem("original_admin_token") || localStorage.getItem("original_admin_token");
    const adminUser = sessionStorage.getItem("original_admin_user") || localStorage.getItem("original_admin_user");
    
    if (adminToken && adminUser) {
      localStorage.setItem("access_token", adminToken);
      localStorage.setItem("token", adminToken);
      localStorage.setItem("currentUser", adminUser);
      localStorage.setItem("user", adminUser);
      
      sessionStorage.removeItem("original_admin_token");
      sessionStorage.removeItem("original_admin_user");
      sessionStorage.removeItem("impersonated_student");
      localStorage.removeItem("original_admin_token");
      localStorage.removeItem("original_admin_user");
      
      // Redirect back to admin dashboard
      window.location.href = "/dashboard";
    }
  };

  // Escape key handler to close dropdown
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        if (pwModalOpen) closePwModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pwModalOpen]);

  // Click outside handler to close dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownOpen && !e.target.closest(".profile-dropdown-container")) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [dropdownOpen]);

  const handleMyProfileClick = () => {
    setDropdownOpen(false);
    if (user?.role === "student") {
      navigate("/my-profile");
    } else {
      navigate("/my-profile");
    }
  };

  const handleLogoutClick = () => {
    setDropdownOpen(false);
    logout();
    navigate("/login");
  };

  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatar_url, user?.profileImage, user?.profile_image, user?.profileImageUpdatedAt]);

  const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const formattedDate = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric"
  });

  const avatarSrc = getStudentImageUrl(user);

  console.log("NAVBAR AVATAR URL", avatarSrc);
  console.log("CURRENT USER IMAGE FIELDS", {
    profileImage: user?.profileImage,
    profile_image: user?.profile_image,
    profileImageUpdatedAt: user?.profileImageUpdatedAt
  });

  return (
    <>
      {originalAdminToken && (
        <div className="bg-[#C76F2B] text-white text-xs font-bold py-2 px-6 flex justify-between items-center w-full animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-white animate-ping"></span>
            <span>You are viewing as student <span className="font-extrabold underline">{user?.name}</span> ({user?.register_no || user?.registerNo || "N/A"}).</span>
          </div>
          <button 
            type="button"
            onClick={handleEndImpersonation} 
            className="bg-white text-[#C76F2B] hover:bg-[#F7F7F7] px-3.5 py-1 text-[10px] font-black uppercase tracking-widest rounded-none border border-[#C76F2B] cursor-pointer transition-colors shadow-sm"
          >
            End Impersonation
          </button>
        </div>
      )}
      <header className="bg-white border-b border-[#D1D5DB] h-14 px-6 flex items-center justify-between z-10 shadow-none">
        {/* Title */}
        <div className="flex items-center space-x-3.5">
          <button
            type="button"
            onClick={onMenuToggle}
            className="md:hidden p-1 text-[#214C55] hover:bg-slate-50 cursor-pointer focus:outline-none transition-colors border border-[#D1D5DB]"
            aria-label="Toggle Sidebar"
          >
            <Menu size={18} />
          </button>
          <h2 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">{title || "Student360"}</h2>
        </div>

        {/* Right side items */}
        <div className="flex items-center space-x-6">


          {/* Date display */}
          <div className="hidden md:flex items-center space-x-2 text-[#6B7280] text-xs font-semibold">
            <Calendar size={13} className="text-[#6B7280]" />
            <span>{formattedDate}</span>
          </div>

          {/* Profile indicator with dropdown */}
          <div className="flex items-center space-x-3 border-l border-[#D1D5DB] pl-6 relative profile-dropdown-container">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center space-x-3 focus:outline-none cursor-pointer text-left bg-transparent border-none p-0"
            >
              <div className="text-right">
                <p className="text-xs font-black text-[#111827]">{user?.name || "Guest User"}</p>
                <p className="text-[9px] text-[#C76F2B] uppercase font-extrabold tracking-widest leading-none mt-0.5">
                  {user?.role?.replace("_", " ")}
                </p>
              </div>
              
              {avatarSrc && !imgError ? (
                <img
                  src={avatarSrc}
                  alt={user?.name || user?.username || "User"}
                  className="w-8 h-8 rounded-none object-cover border border-[#D1D5DB]"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-8 h-8 rounded-none bg-[#E5E5E5] border border-[#D1D5DB] flex items-center justify-center text-[#214C55] font-black text-xs">
                  {getInitials(user?.name)}
                </div>
              )}
            </button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div className="absolute right-0 top-11 mt-2 w-56 bg-white border border-[#D1D5DB] shadow-lg py-2 z-50 rounded-none text-left">
                {/* Mini user info */}
                <div className="px-4 py-2.5 border-b border-[#E5E5E5] flex items-center space-x-3">
                  {avatarSrc && !imgError ? (
                    <img
                      src={avatarSrc}
                      alt={user?.name || user?.username || "User"}
                      className="w-10 h-10 rounded-full object-cover border border-[#D1D5DB]"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#214C55] text-white flex items-center justify-center text-sm font-black">
                      {getInitials(user?.name)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-black text-[#111827] truncate leading-tight">{user?.name || "Guest User"}</p>
                    <p className="text-[9px] text-[#C76F2B] font-extrabold uppercase tracking-wider mt-0.5">{user?.role?.replace("_", " ")}</p>
                  </div>
                </div>

                {/* Action items */}
                <div className="py-1">
                  <button
                    onClick={handleMyProfileClick}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-[#214C55] hover:bg-[#F7F7F7] flex items-center space-x-2 cursor-pointer uppercase tracking-wider bg-transparent border-none"
                  >
                    <User size={14} />
                    <span>My Profile</span>
                  </button>
                  {canChangePassword && (
                    <button
                      onClick={() => {
                        setDropdownOpen(false);
                        setPwError("");
                        setPwSuccess("");
                        setPwModalOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-[#214C55] hover:bg-[#F7F7F7] flex items-center space-x-2 cursor-pointer uppercase tracking-wider bg-transparent border-none"
                    >
                      <KeyRound size={14} />
                      <span>Change Password</span>
                    </button>
                  )}
                  <button
                    onClick={handleLogoutClick}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-rose-600 hover:bg-[#FFF5F5] flex items-center space-x-2 cursor-pointer uppercase tracking-wider border-t border-[#E5E5E5]/60 bg-transparent border-none"
                  >
                    <LogOut size={14} />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
      {pwModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-title"
        >
          <div className="bg-white border border-[#D1D5DB] w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#D1D5DB]">
              <h3 id="change-password-title" className="text-xs font-black uppercase tracking-wider text-[#214C55] flex items-center gap-2">
                <KeyRound size={14} />
                <span>Change Password</span>
              </h3>
              <button
                type="button"
                onClick={closePwModal}
                aria-label="Close Change Password modal"
                className="text-[#6B7280] hover:text-[#111827] bg-transparent border-none cursor-pointer p-1"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleChangePasswordSubmit} className="p-5 space-y-4">
              {pwError && (
                <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">
                  {pwError}
                </div>
              )}
              {pwSuccess && (
                <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2">
                  {pwSuccess}
                </div>
              )}
              <div>
                <label htmlFor="cp-current" className="block text-[11px] font-bold uppercase tracking-wider text-[#214C55] mb-1">
                  Current Password
                </label>
                <input
                  id="cp-current"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-[#D1D5DB] text-xs focus:outline-none focus:border-[#214C55]"
                />
              </div>
              <div>
                <label htmlFor="cp-new" className="block text-[11px] font-bold uppercase tracking-wider text-[#214C55] mb-1">
                  New Password
                </label>
                <input
                  id="cp-new"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full px-3 py-2 border border-[#D1D5DB] text-xs focus:outline-none focus:border-[#214C55]"
                />
                <p className="text-[10px] text-[#6B7280] mt-1">
                  8+ characters (max 72 UTF-8 bytes) with uppercase, lowercase, and a number.
                </p>
              </div>
              <div>
                <label htmlFor="cp-confirm" className="block text-[11px] font-bold uppercase tracking-wider text-[#214C55] mb-1">
                  Confirm New Password
                </label>
                <input
                  id="cp-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full px-3 py-2 border border-[#D1D5DB] text-xs focus:outline-none focus:border-[#214C55]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E5E5]">
                <button
                  type="button"
                  onClick={closePwModal}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider border border-[#D1D5DB] text-[#374151] bg-white hover:bg-[#F7F7F7] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwSubmitting}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#214C55] text-white hover:bg-[#193A41] disabled:opacity-60 border-none cursor-pointer"
                >
                  {pwSubmitting ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
