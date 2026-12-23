import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { studentService } from "../services/studentService";
import { mentorService } from "../services/mentorService";
import StatCard from "../components/dashboard/StatCard";
import ScoreBadge from "../components/common/ScoreBadge";
import DomainBadge from "../components/common/DomainBadge";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import {
  Users,
  GraduationCap,
  Award,
  CheckSquare,
  Upload,
  Trophy,
  ExternalLink,
  Bot,
  CheckCircle,
  FileCheck2,
  AlertTriangle,
  Cpu,
  Settings,
  ShieldCheck,
  Calendar,
  FileBadge2,
  UserPlus,
  UserMinus,
  UserCog,
  Eye,
  Edit2,
  Trash2,
  User,
  FileText,
  Copy,
  Check,
  Save,
  KeyRound,
  LogIn
} from "lucide-react";
import { portfolioCustomizationService, validatePortfolioUrl } from "../services/portfolioCustomizationService";

import { mockUsers } from "../data/mockUsers";
import { mockStudents } from "../data/mockStudents";
import { mockPerformance } from "../data/mockPerformance";

import { resolveImageUrl, getStudentImageUrl, getResumeUrl } from "../utils/imageUtils";

import { studentSubmissionService } from "../services/studentSubmissionService";
import { profileService } from "../services/profileService";
import { resumeService } from "../services/resumeService";
import { uploadService } from "../services/uploadService";
import { adminUploadService } from "../services/adminUploadService";
import { getAdminStudents, getAdminFaculty, getAdminMentors, getAdminUsers, getAdminCounts, assignStudentsToMentor, assignAllStudentsToMentor, uploadMentorAssignmentsExcel, resetStudentPassword, impersonateStudent, getPasswordResetLogs } from "../services/adminService";
import { safeFixed, safePercent } from "../utils/formatters";
import {
  AddStudentModal,
  RemoveStudentModal,
  AddFacultyModal,
  RemoveFacultyModal,
  AddMentorModal,
  RemoveMentorModal,
  AssignMentorModal,
  ManageUsersModal,
  ManageStudentsModal,
  ManageFacultyModal,
  ManageMentorsModal,
  SystemOverviewModal,
  ViewStudentModal,
  EditStudentModal,
  ConfirmRemoveStudentModal,
  ViewFacultyModal,
  EditFacultyModal,
  ConfirmRemoveFacultyModal,
  ViewMentorModal,
  EditMentorModal,
  ConfirmRemoveMentorModal,
  ViewUserModal,
  EditUserModal,
  ConfirmRemoveUserModal,
  BulkUploadModal
} from "../components/admin/AdminModals";

const AssignMentorInlineForm = ({ mentors, onAssign }) => {
  const [activeTab, setActiveTab] = useState("textarea");
  const [selectedMentorEmail, setSelectedMentorEmail] = useState("");
  const [registerText, setRegisterText] = useState("");
  const [excelFile, setExcelFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handleTextSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMentorEmail) {
      setErrorMsg("Please select a mentor.");
      return;
    }
    const regs = registerText.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    if (regs.length === 0) {
      setErrorMsg("Please enter at least one register number.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg("");
      setResult(null);

      const res = await assignStudentsToMentor(selectedMentorEmail, regs);
      setResult(res);
      if (onAssign) onAssign(res);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || err.message || "Failed to assign students");
    } finally {
      setLoading(false);
    }
  };

  const handleAssignAllSubmit = async () => {
    if (!selectedMentorEmail) {
      setErrorMsg("Please select a mentor first.");
      return;
    }
    const confirmed = window.confirm("Are you sure you want to assign all real uploaded students to this mentor?");
    if (!confirmed) return;

    try {
      setLoading(true);
      setErrorMsg("");
      setResult(null);

      const res = await assignAllStudentsToMentor(selectedMentorEmail);
      setResult(res);
      if (onAssign) onAssign(res);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || err.message || "Failed to assign all students");
    } finally {
      setLoading(false);
    }
  };

  const handleExcelSubmit = async (e) => {
    e.preventDefault();
    if (!excelFile) {
      setErrorMsg("Please select an Excel file to upload.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg("");
      setResult(null);

      const res = await uploadMentorAssignmentsExcel(excelFile);
      setResult(res);
      if (onAssign) onAssign(res);
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || err.message || "Failed to upload assignment Excel");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 text-xs font-semibold">
      {/* Tab Switcher */}
      <div className="flex border-b border-[#D1D5DB] mb-4">
        <button
          type="button"
          onClick={() => { setActiveTab("textarea"); setResult(null); setErrorMsg(""); }}
          className={`py-2 px-4 font-bold uppercase text-xs rounded-none border-b-2 transition-colors ${
            activeTab === "textarea"
              ? "border-[#C76F2B] text-[#C76F2B] bg-gray-50"
              : "border-transparent text-[#6B7280] hover:text-[#214C55]"
          }`}
        >
          Assign by Register Numbers
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab("excel"); setResult(null); setErrorMsg(""); }}
          className={`py-2 px-4 font-bold uppercase text-xs rounded-none border-b-2 transition-colors ${
            activeTab === "excel"
              ? "border-[#C76F2B] text-[#C76F2B] bg-gray-50"
              : "border-transparent text-[#6B7280] hover:text-[#214C55]"
          }`}
        >
          Upload Assignment Excel
        </button>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-800 p-2.5 font-bold text-center">
          {errorMsg}
        </div>
      )}

      {activeTab === "textarea" && (
        <form onSubmit={handleTextSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">Select Mentor</label>
            <select
              required
              value={selectedMentorEmail}
              onChange={(e) => setSelectedMentorEmail(e.target.value)}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
            >
              <option value="">Choose Mentor</option>
              {(mentors || []).map(m => (
                <option key={m.id || m.email} value={m.email}>{m.name || m.email} ({m.email})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">
              Register Numbers (One per line or comma separated)
            </label>
            <textarea
              required
              rows={6}
              value={registerText}
              onChange={(e) => setRegisterText(e.target.value)}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-mono focus:outline-[#C76F2B] rounded-none"
              placeholder={`717824I107\n717824I108\n717824I109`}
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase transition-colors rounded-none disabled:opacity-50"
            >
              {loading ? "Assigning..." : "Assign Students"}
            </button>
            <button
              type="button"
              onClick={handleAssignAllSubmit}
              disabled={loading}
              className="px-5 py-2.5 bg-[#163941] hover:bg-[#214C55] text-white text-xs font-bold uppercase transition-colors rounded-none disabled:opacity-50"
            >
              {loading ? "Processing..." : "Assign All Available Students"}
            </button>
          </div>
        </form>
      )}

      {activeTab === "excel" && (
        <form onSubmit={handleExcelSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">
              Upload Excel Sheet (.xlsx, .xls)
            </label>
            <p className="text-[11px] text-[#6B7280] mb-2">
              Excel must contain headers: <strong>Mentor Email</strong>, <strong>Register No</strong>, <strong>Student Name</strong>
            </p>
            <input
              type="file"
              accept=".xlsx, .xls"
              onChange={(e) => setExcelFile(e.target.files[0])}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={loading || !excelFile}
              className="px-5 py-2.5 bg-[#214C55] hover:bg-[#163941] text-white text-xs font-bold uppercase transition-colors rounded-none disabled:opacity-50"
            >
              {loading ? "Processing..." : "Upload Assignment Excel"}
            </button>
          </div>
        </form>
      )}

      {/* Result Display */}
      {result && (
        <div className="mt-4 p-4 bg-gray-50 border border-[#D1D5DB] space-y-2 text-xs">
          <h4 className="font-extrabold uppercase text-[#214C55]">Assignment Results Summary</h4>
          <div className="grid grid-cols-2 gap-2 text-[#111827]">
            <div><span className="font-bold text-green-700">Newly Assigned:</span> {result.assigned ?? 0}</div>
            <div><span className="font-bold text-blue-700">Already Assigned:</span> {result.already_assigned ?? 0}</div>
            {result.total_real_students !== undefined && (
              <div><span className="font-bold text-teal-700">Total Real Students:</span> {result.total_real_students}</div>
            )}
            {result.excluded_demo_students !== undefined && (
              <div><span className="font-bold text-purple-700">Excluded Demo Students:</span> {result.excluded_demo_students}</div>
            )}
          </div>

          {result.not_found && result.not_found.length > 0 && (
            <div className="mt-2 text-amber-800 bg-amber-50 p-2 border border-amber-200">
              <span className="font-bold">Register Numbers Not Found ({result.not_found.length}):</span>
              <div className="font-mono text-[11px] mt-1 max-h-24 overflow-y-auto">
                {result.not_found.join(", ")}
              </div>
            </div>
          )}

          {result.errors && result.errors.length > 0 && (
            <div className="mt-2 text-red-800 bg-red-50 p-2 border border-red-200">
              <span className="font-bold">Errors ({result.errors.length}):</span>
              <ul className="list-disc pl-4 text-[11px] mt-1 max-h-24 overflow-y-auto">
                {result.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MyProfileSection = ({ profileData, setProfileData, message, setMessage, user, updateUser }) => {
  console.log("MY PROFILE LOAD RESPONSE", profileData);

  const activeProfile = profileData || {
    fullName: user?.name || user?.fullName || "User",
    email: user?.email || "",
    phone: user?.phone || "",
    role: user?.role || "student",
    department: user?.department || "AI & DS",
    location: "Coimbatore, Tamil Nadu",
    avatar_url: user?.avatar_url || user?.profile_image || "",
    profile_image_url: user?.avatar_url || user?.profile_image || "",
    profileImage: user?.avatar_url || user?.profile_image || "",
    profile_image: user?.avatar_url || user?.profile_image || "",
    bio: "",
    linkedinUrl: "",
    githubUrl: "",
    extra: {
      registerNo: user?.register_no || user?.registerNo || "",
      year: user?.year || "3",
      section: user?.section || "A"
    }
  };

  const resolvedProfileImg = getStudentImageUrl({
    ...activeProfile,
    registerNo: user?.register_no || user?.registerNo || activeProfile?.extra?.registerNo,
    role: user?.role
  });

  const [extPortfolioUrl, setExtPortfolioUrl] = useState(
    activeProfile.external_portfolio_url || activeProfile.externalPortfolioUrl || ""
  );
  const [urlMessage, setUrlMessage] = useState("");
  const [urlSuccess, setUrlSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const regNo = user?.username || profileData?.extra?.registerNo || user?.register_no || user?.registerNo || "717824I354";
  const defaultShareableUrl = profileData.default_portfolio_url || profileData.student360_portfolio_url || `https://kce-student360.vercel.app/portfolio/${regNo}`;

  const handleSaveExternalUrl = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setUrlMessage("");
    setUrlSuccess(false);

    const validation = validatePortfolioUrl(extPortfolioUrl);
    if (!validation.valid) {
      setUrlMessage(validation.error);
      return;
    }

    try {
      const res = await portfolioCustomizationService.savePortfolioCustomization(regNo, {
        ...profileData,
        external_portfolio_url: validation.cleanUrl
      });
      setProfileData(prev => ({
        ...prev,
        external_portfolio_url: validation.cleanUrl,
        externalPortfolioUrl: validation.cleanUrl
      }));
      setUrlSuccess(true);
      setUrlMessage(res.message || "External portfolio link saved successfully.");
      setTimeout(() => setUrlMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setUrlMessage(err.response?.data?.detail || "Failed to save external portfolio link.");
    }
  };

  const handleCopyDefaultLink = () => {
    navigator.clipboard.writeText(defaultShareableUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 3000);
  };

  const [aboutMessage, setAboutMessage] = useState("");

  const handleSaveAbout = async (e) => {
    e.preventDefault();
    try {
      const updatedProfile = await profileService.saveProfile(user.role, user.studentId || user.id || 1, profileData);
      setProfileData(updatedProfile);
      
      const registerNo = user.register_no || user.registerNo || profileData.extra?.registerNo || "22AD001";
      localStorage.setItem(`student360_profile_${registerNo}`, JSON.stringify(updatedProfile));

      const aboutData = {
        headline: updatedProfile.portfolioHeadline || updatedProfile.headline || "",
        about_me: updatedProfile.aboutMe || updatedProfile.about_me || "",
        career_objective: updatedProfile.careerObjective || updatedProfile.career_objective || "",
        skillsSummary: updatedProfile.extra?.skillsSummary || ""
      };
      localStorage.setItem(`student360_about_profile_${registerNo}`, JSON.stringify(aboutData));

      if (updateUser) {
        const newImg = updatedProfile.avatar_url || updatedProfile.profile_image_url || updatedProfile.profileImage || updatedProfile.profile_image;
        updateUser({
          name: updatedProfile.fullName || updatedProfile.name,
          email: updatedProfile.email,
          avatar_url: newImg,
          profile_image_url: newImg,
          image_url: newImg,
          profileImage: newImg,
          profile_image: newImg,
          profileImageUpdatedAt: Date.now()
        });
      }

      setAboutMessage("About information updated successfully.");
      setTimeout(() => setAboutMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setAboutMessage("Error saving about information.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const updatedProfile = await profileService.saveProfile(user.role, user.studentId || user.id || 1, profileData);
      setProfileData(updatedProfile);
      
      if (user.role === "student") {
        const registerNo = user.register_no || user.registerNo || profileData.extra?.registerNo || "22AD001";
        localStorage.setItem(`student360_profile_${registerNo}`, JSON.stringify(updatedProfile));

        const aboutData = {
          headline: updatedProfile.portfolioHeadline || updatedProfile.headline || "",
          about_me: updatedProfile.aboutMe || updatedProfile.about_me || "",
          career_objective: updatedProfile.careerObjective || updatedProfile.career_objective || "",
          skillsSummary: updatedProfile.extra?.skillsSummary || ""
        };
        localStorage.setItem(`student360_about_profile_${registerNo}`, JSON.stringify(aboutData));
      }

      if (updateUser) {
        const newImg = updatedProfile.avatar_url || updatedProfile.profile_image_url || updatedProfile.profileImage || updatedProfile.profile_image;
        updateUser({
          name: updatedProfile.fullName || updatedProfile.name,
          email: updatedProfile.email,
          avatar_url: newImg,
          profile_image_url: newImg,
          image_url: newImg,
          profileImage: newImg,
          profile_image: newImg,
          profileImageUpdatedAt: Date.now()
        });
      }

      setMessage("Profile updated successfully.");
      setTimeout(() => setMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setMessage("Error updating profile.");
    }
  };

  const getInitials = (name) => {
    if (!name) return "";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        setMessage("Invalid file format. Please upload JPG, PNG, or WEBP.");
        return;
      }
      try {
        setMessage("Uploading profile image to permanent storage...");
        const res = await profileService.uploadProfileImage(file);
        const newUrl = res.avatar_url || res.profile_image_url || res.profileImage || res.profile_image;
        
        setProfileData(prev => ({
          ...prev,
          avatar_url: newUrl,
          profile_image_url: newUrl,
          image_url: newUrl,
          profileImage: newUrl,
          profile_image: newUrl,
          profileImageName: ""
        }));

        if (updateUser) {
          updateUser({
            name: profileData.fullName || user?.name,
            email: profileData.email || user?.email,
            avatar_url: newUrl,
            profile_image_url: newUrl,
            image_url: newUrl,
            profileImage: newUrl,
            profile_image: newUrl,
            profileImageUpdatedAt: Date.now()
          });
        }
        setMessage("Profile image updated successfully.");
        setTimeout(() => setMessage(""), 4000);
      } catch (err) {
        console.error("Profile image upload failed:", err);
        const errorMsg = err.response?.data?.detail || err.message || "Failed to upload profile image to Supabase Storage.";
        setMessage(`Error: ${errorMsg}`);
      }
    }
  };

  const handleRemoveImage = () => {
    setProfileData(prev => ({
      ...prev,
      profileImage: "",
      profileImageName: ""
    }));
  };

  return (
    <div className="bg-white p-6 border border-[#D1D5DB] rounded-none space-y-6">
      <div className="border-b border-[#E5E5E5] pb-4">
        <h2 className="text-sm font-black text-[#214C55] uppercase tracking-wider text-left">My Profile</h2>
        <p className="text-xs text-[#6B7280] font-semibold mt-0.5 text-left">View and update your account details.</p>
      </div>

      {message && (
        <div className="bg-green-50 border border-green-200 text-green-800 p-2.5 font-bold text-center text-xs">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Avatar and Quick Identity */}
        <div className="lg:col-span-4 flex flex-col items-center space-y-4 text-center">
          <div className="relative">
            {resolvedProfileImg ? (
              <img
                src={resolvedProfileImg}
                alt="Profile Preview"
                className="w-28 h-28 rounded-full object-cover border-4 border-[#214C55]/20"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-[#214C55] text-white flex items-center justify-center text-3xl font-black border-4 border-[#214C55]/20">
                {getInitials(profileData.fullName || user.name)}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <h3 className="font-extrabold text-[#214C55] text-xs uppercase tracking-wide">{profileData.fullName || "User"}</h3>
            <span className="inline-block px-2.5 py-0.5 bg-[#214C55]/10 text-[#214C55] border border-[#214C55]/20 text-[9px] font-black uppercase">
              {user.role?.replace("_", " ")}
            </span>
            <p className="text-[10px] text-[#6B7280] font-semibold">{profileData.department || "No Department Specified"}</p>
          </div>

          {/* Image upload controls */}
          <div className="flex flex-col space-y-2 w-full max-w-[200px]">
            <label className="cursor-pointer text-center px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-[10px] font-bold uppercase tracking-wider">
              <span>Change Image</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={handleImageChange}
              />
            </label>
            {profileData.profileImage && (
              <button
                type="button"
                onClick={handleRemoveImage}
                className="px-4 py-2 bg-white border border-rose-355 border-rose-300 text-rose-600 hover:bg-rose-50 text-[10px] font-bold uppercase tracking-wider"
              >
                Remove Image
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Editable Profile Fields Form */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold text-left">
            {/* Common fields */}
            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Full Name</label>
              <input
                required
                type="text"
                value={profileData.fullName}
                onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Email Address</label>
              <input
                required
                type="email"
                value={profileData.email}
                onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Phone Number</label>
              <input
                type="text"
                value={profileData.phone}
                onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Department</label>
              <input
                type="text"
                value={profileData.department}
                onChange={(e) => setProfileData({ ...profileData, department: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Location</label>
              <input
                type="text"
                value={profileData.location}
                onChange={(e) => setProfileData({ ...profileData, location: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
              />
            </div>

            {/* Role specific static / dynamic fields */}
            {user.role === "student" && (
              <>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Register Number</label>
                  <input
                    disabled
                    type="text"
                    value={profileData.extra?.registerNo || ""}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs bg-slate-50 text-slate-500 cursor-not-allowed rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Year of Study</label>
                  <input
                    type="text"
                    value={profileData.extra?.year || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, year: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Class Section</label>
                  <input
                    type="text"
                    value={profileData.extra?.section || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, section: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Degree Program</label>
                  <input
                    type="text"
                    value={profileData.extra?.program || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, program: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">GitHub URL</label>
                  <input
                    type="text"
                    value={profileData.githubUrl || ""}
                    onChange={(e) => setProfileData({ ...profileData, githubUrl: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">LinkedIn URL</label>
                  <input
                    type="text"
                    value={profileData.linkedinUrl || ""}
                    onChange={(e) => setProfileData({ ...profileData, linkedinUrl: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>

                {/* External Portfolio Link & Shareable Default Student360 Link */}
                <div className="sm:col-span-2 bg-[#F9FAFB] p-4 border border-[#D1D5DB] space-y-3 mt-2">
                  <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-2">
                    <h4 className="text-xs font-black uppercase text-[#214C55]">External Portfolio Website Link</h4>
                    <span className="text-[10px] text-[#6B7280] font-semibold">Optional</span>
                  </div>

                  <p className="text-[11px] text-[#6B7280] font-medium">
                    If you already have your own portfolio website, GitHub portfolio, Notion portfolio, or LinkedIn website, paste the URL below. Mentors and placement companies will open this link.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      placeholder="https://your-portfolio.com"
                      value={extPortfolioUrl}
                      onChange={(e) => setExtPortfolioUrl(e.target.value)}
                      className="flex-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none font-medium"
                    />
                    <button
                      type="button"
                      onClick={handleSaveExternalUrl}
                      className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors rounded-none shadow-none flex items-center justify-center space-x-1 whitespace-nowrap"
                    >
                      <Save size={13} />
                      <span>Save Link</span>
                    </button>
                  </div>

                  {urlMessage && (
                    <div className={`p-2 text-xs font-bold border ${urlSuccess ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-700"}`}>
                      {urlMessage}
                    </div>
                  )}

                  {/* Shareable Default Student360 Portfolio Link */}
                  <div className="pt-2 border-t border-[#E5E5E5] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase text-[#214C55]">Verified Student360 Portfolio Link</span>
                      <span className="text-[9px] bg-teal-50 border border-teal-200 text-[#214C55] px-2 py-0.5 font-bold uppercase">Permanent</span>
                    </div>

                    <div className="flex items-center gap-2 bg-white border border-[#D1D5DB] p-2 text-xs">
                      <span className="flex-1 font-mono text-[11px] text-[#214C55] truncate select-all">{defaultShareableUrl}</span>
                      <button
                        type="button"
                        onClick={handleCopyDefaultLink}
                        className="px-3 py-1 bg-[#214C55] hover:bg-[#163941] text-white text-[10px] font-bold uppercase tracking-wider transition-all rounded-none flex items-center space-x-1 flex-shrink-0"
                      >
                        {copiedLink ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedLink ? "Copied!" : "Copy Link"}</span>
                      </button>
                      <a
                        href={`/portfolio/${regNo}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-[10px] font-bold uppercase tracking-wider transition-all rounded-none flex items-center space-x-1 flex-shrink-0"
                      >
                        <span>View</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                </div>
              </>
            )}

            {user.role === "faculty" && (
              <>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Faculty ID</label>
                  <input
                    disabled
                    type="text"
                    value={profileData.extra?.facultyId || ""}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs bg-slate-50 text-slate-500 cursor-not-allowed rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Designation</label>
                  <input
                    type="text"
                    value={profileData.extra?.designation || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, designation: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Specialization Domain</label>
                  <input
                    type="text"
                    value={profileData.extra?.specialization || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, specialization: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
              </>
            )}

            {user.role === "mentor" && (
              <>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Mentor Type</label>
                  <input
                    type="text"
                    value={profileData.extra?.mentorType || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, mentorType: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Assigned Department</label>
                  <input
                    type="text"
                    value={profileData.extra?.assignedDepartment || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, assignedDepartment: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Assigned Class Year</label>
                  <input
                    type="text"
                    value={profileData.extra?.assignedYear || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, assignedYear: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Assigned Class Section</label>
                  <input
                    type="text"
                    value={profileData.extra?.assignedSection || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, assignedSection: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
              </>
            )}

            {user.role === "admin" && (
              <>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Admin ID</label>
                  <input
                    disabled
                    type="text"
                    value={profileData.extra?.adminId || ""}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs bg-slate-50 text-slate-500 cursor-not-allowed rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Designation</label>
                  <input
                    type="text"
                    value={profileData.extra?.designation || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, designation: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Office Room / Block</label>
                  <input
                    type="text"
                    value={profileData.extra?.office || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, office: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
              </>
            )}

            {user.role === "placement_mentor" && (
              <>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Placement Role</label>
                  <input
                    type="text"
                    value={profileData.extra?.placementRole || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, placementRole: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Training Domain</label>
                  <input
                    type="text"
                    value={profileData.extra?.trainingDomain || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, trainingDomain: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Assigned Batch Year</label>
                  <input
                    type="text"
                    value={profileData.extra?.assignedBatch || ""}
                    onChange={(e) => setProfileData({ ...profileData, extra: { ...profileData.extra, assignedBatch: e.target.value } })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                  />
                </div>
              </>
            )}
          </div>

          <div className="pt-4 flex justify-end border-t border-[#E5E5E5]/60">
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors rounded-none"
            >
              Save Changes
            </button>
          </div>
        </div>
      </form>

      {/* About Me Section (Student Only) */}
      {user.role === "student" && (
        <div className="bg-white p-6 border border-[#D1D5DB] rounded-none space-y-6 mt-6">
          <div className="border-b border-[#E5E5E5] pb-4">
            <h2 className="text-sm font-black text-[#214C55] uppercase tracking-wider text-left">About Me</h2>
            <p className="text-xs text-[#6B7280] font-semibold mt-0.5 text-left font-sans">Configure your public headline, introduction bio, career goals, and skills summary for your public portfolio card.</p>
          </div>

          {aboutMessage && (
            <div className="bg-green-50 border border-green-200 text-green-800 p-2.5 font-bold text-center text-xs">
              {aboutMessage}
            </div>
          )}

          <form onSubmit={handleSaveAbout} className="space-y-4 text-xs font-semibold text-left">
            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Portfolio Headline</label>
              <input
                type="text"
                value={profileData.portfolioHeadline || ""}
                onChange={(e) => setProfileData({ ...profileData, portfolioHeadline: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                placeholder="e.g. AI & DS Student | Java Full Stack Developer | Aspiring AI Engineer"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">About Me Bio</label>
              <textarea
                rows={6}
                value={profileData.aboutMe || ""}
                onChange={(e) => setProfileData({ ...profileData, aboutMe: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none font-sans"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Career Objective</label>
              <textarea
                rows={4}
                value={profileData.careerObjective || ""}
                onChange={(e) => setProfileData({ ...profileData, careerObjective: e.target.value })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none font-sans"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase font-bold text-[#214C55]">Skills Summary (Comma Separated)</label>
              <input
                type="text"
                value={profileData.extra?.skillsSummary || ""}
                onChange={(e) => setProfileData({ 
                  ...profileData, 
                  extra: { ...profileData.extra, skillsSummary: e.target.value } 
                })}
                className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
                placeholder="e.g. AI & Data Science, Java, React, Full Stack Development, Python, DSA, DBMS, FastAPI, PostgreSQL"
              />
            </div>

            <div className="pt-4 flex justify-end border-t border-[#E5E5E5]/60">
              <button
                type="submit"
                className="px-6 py-2.5 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors rounded-none cursor-pointer"
              >
                Save About Info
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};

const MyResumeSection = ({ registerNo, resumeData, setResumeData, message, setMessage }) => {
  const [formData, setFormData] = useState({
    resumeTitle: "",
    careerObjective: "",
    primaryRole: "",
    keySkills: "",
    githubUrl: "",
    linkedinUrl: "",
    portfolioUrl: "",
    preferredJobRole: "",
    useInPortfolio: false
  });

  useEffect(() => {
    if (resumeData) {
      setFormData({
        resumeTitle: resumeData.resumeTitle || "",
        careerObjective: resumeData.careerObjective || "",
        primaryRole: resumeData.primaryRole || "",
        keySkills: Array.isArray(resumeData.keySkills) ? resumeData.keySkills.join(", ") : "",
        githubUrl: resumeData.githubUrl || "",
        linkedinUrl: resumeData.linkedinUrl || "",
        portfolioUrl: resumeData.portfolioUrl || "",
        preferredJobRole: resumeData.preferredJobRole || "",
        useInPortfolio: resumeData.useInPortfolio || false
      });
    }
  }, [resumeData]);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowedExtensions = [".pdf", ".doc", ".docx"];
      const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
      if (!allowedExtensions.includes(ext)) {
        setMessage("Invalid file type. Please upload PDF, DOC, or DOCX resume files.");
        return;
      }

      try {
        const updated = await resumeService.uploadResume(registerNo, file);
        setResumeData(updated);
        setMessage("Resume uploaded successfully.");
        setTimeout(() => setMessage(""), 4000);
      } catch (err) {
        console.error(err);
        setMessage("Error uploading resume.");
      }
    }
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    try {
      const skillsArray = formData.keySkills
        ? formData.keySkills.split(",").map(s => s.trim()).filter(Boolean)
        : [];
      const updated = {
        ...resumeData,
        resumeTitle: formData.resumeTitle,
        careerObjective: formData.careerObjective,
        primaryRole: formData.primaryRole,
        keySkills: skillsArray,
        githubUrl: formData.githubUrl,
        linkedinUrl: formData.linkedinUrl,
        portfolioUrl: formData.portfolioUrl,
        preferredJobRole: formData.preferredJobRole,
        useInPortfolio: formData.useInPortfolio
      };
      await resumeService.saveResumeData(registerNo, updated);
      setResumeData(updated);
      setMessage("Resume details saved.");
      setTimeout(() => setMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setMessage("Error saving resume details.");
    }
  };

  const toggleUseInPortfolio = async () => {
    try {
      const updated = {
        ...resumeData,
        useInPortfolio: !formData.useInPortfolio
      };
      await resumeService.saveResumeData(registerNo, updated);
      setResumeData(updated);
      setFormData(prev => ({ ...prev, useInPortfolio: updated.useInPortfolio }));
      setMessage(updated.useInPortfolio ? "Resume enabled for portfolio." : "Resume disabled for portfolio.");
      setTimeout(() => setMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setMessage("Error toggling portfolio settings.");
    }
  };

  const handleSyncResumeToPortfolio = async () => {
    try {
      const existing = await portfolioCustomizationService.getPortfolioCustomization(registerNo);
      
      const skillsArray = formData.keySkills
        ? formData.keySkills.split(",").map(s => s.trim()).filter(Boolean)
        : [];
        
      const updated = {
        ...existing,
        headline: formData.primaryRole || formData.resumeTitle || existing.headline,
        about_me: formData.careerObjective || existing.about_me,
        career_objective: formData.careerObjective || existing.career_objective,
        skills: skillsArray.length > 0 ? skillsArray : existing.skills,
        github_url: formData.githubUrl || existing.github_url,
        linkedin_url: formData.linkedinUrl || existing.linkedin_url,
      };
      
      await portfolioCustomizationService.savePortfolioCustomization(registerNo, updated);
      
      setMessage("Resume details synced to Portfolio successfully!");
      setTimeout(() => setMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setMessage("Error syncing resume to portfolio.");
      setTimeout(() => setMessage(""), 4000);
    }
  };

  return (
    <div className="bg-white p-6 border border-[#D1D5DB] rounded-none space-y-6">
      <div className="border-b border-[#E5E5E5] pb-4">
        <h2 className="text-sm font-black text-[#214C55] uppercase tracking-wider text-left">My Resume</h2>
        <p className="text-xs text-[#6B7280] font-semibold mt-0.5 text-left">Upload and manage your resume for placement and portfolio use.</p>
      </div>

      {message && (
        <div className="bg-green-50 border border-green-200 text-green-800 p-2.5 font-bold text-center text-xs">
          {message}
        </div>
      )}

      {/* 1. Current Resume Card */}
      <div className="bg-slate-50 border border-[#D1D5DB] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-left">
        <div className="space-y-1 text-xs">
          <h4 className="font-extrabold text-[#214C55] uppercase tracking-wider text-[10px]">Current Uploaded Resume</h4>
          {resumeData?.fileName ? (
            <div className="space-y-0.5">
              <p className="font-bold text-slate-700">File Name: <span className="font-semibold">{resumeData.fileName}</span></p>
              <p className="text-[10px] text-[#6B7280] font-semibold">Last Updated: {resumeData.uploadedAt}</p>
              <p className="text-[10px] font-bold text-emerald-600 uppercase flex items-center space-x-1 mt-1">
                <span>Active Status: Uploaded</span>
              </p>
              <p className="text-[10px] font-bold text-slate-500 uppercase">
                Used in Portfolio: {resumeData.useInPortfolio ? "Yes" : "No"}
              </p>
            </div>
          ) : (
            <p className="text-slate-500 font-semibold italic">No resume file uploaded yet.</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-[10px] font-bold uppercase tracking-wider">
            <span>Upload Resume</span>
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>

          {resumeData?.fileName && (
            <>
              <button
                type="button"
                onClick={toggleUseInPortfolio}
                className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider border transition-all ${
                  formData.useInPortfolio
                    ? "bg-[#214C55] text-white border-[#214C55] hover:bg-[#163941]"
                    : "bg-white text-[#214C55] border-[#214C55] hover:bg-[#214C55] hover:text-white"
                }`}
              >
                {formData.useInPortfolio ? "Disable in Portfolio" : "Use in Portfolio"}
              </button>
              <button
                type="button"
                onClick={handleSyncResumeToPortfolio}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold uppercase tracking-wider transition-all"
              >
                Sync Resume to Portfolio
              </button>
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  const resumeUrl = getResumeUrl(resumeData);
                  if (!resumeUrl) {
                    setMessage("No resume uploaded yet.");
                    setTimeout(() => setMessage(""), 4000);
                    return;
                  }
                  window.open(resumeUrl, "_blank", "noopener,noreferrer");
                }}
                className="px-4 py-2 bg-white border border-[#D1D5DB] text-slate-700 hover:bg-slate-100 text-[10px] font-bold uppercase tracking-wider text-center"
              >
                Preview Resume
              </a>
            </>
          )}
        </div>
      </div>

      {/* 2. Resume Details Form */}
      <form onSubmit={handleSaveDetails} className="space-y-4">
        <h3 className="font-extrabold text-[#214C55] text-xs uppercase tracking-wide border-b border-[#E5E5E5] pb-2 text-left">Resume Configuration Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold text-left">
          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">Resume Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Shahul's Software Engineer Resume"
              value={formData.resumeTitle}
              onChange={(e) => setFormData({ ...formData, resumeTitle: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">Primary Role</label>
            <input
              type="text"
              placeholder="e.g. Full Stack Developer / ML Engineer"
              value={formData.primaryRole}
              onChange={(e) => setFormData({ ...formData, primaryRole: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">Career Objective</label>
            <textarea
              rows={3}
              placeholder="To secure a challenging role..."
              value={formData.careerObjective}
              onChange={(e) => setFormData({ ...formData, careerObjective: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white font-semibold leading-relaxed rounded-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">Key Skills (comma separated)</label>
            <input
              type="text"
              placeholder="e.g. React, Node.js, Python, AWS"
              value={formData.keySkills}
              onChange={(e) => setFormData({ ...formData, keySkills: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">GitHub URL</label>
            <input
              type="text"
              value={formData.githubUrl}
              onChange={(e) => setFormData({ ...formData, githubUrl: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">LinkedIn URL</label>
            <input
              type="text"
              value={formData.linkedinUrl}
              onChange={(e) => setFormData({ ...formData, linkedinUrl: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">Portfolio URL</label>
            <input
              type="text"
              value={formData.portfolioUrl}
              onChange={(e) => setFormData({ ...formData, portfolioUrl: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase font-bold text-[#214C55]">Preferred Job Role</label>
            <input
              type="text"
              placeholder="e.g. Software Engineer / Data Scientist"
              value={formData.preferredJobRole}
              onChange={(e) => setFormData({ ...formData, preferredJobRole: e.target.value })}
              className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white rounded-none"
            />
          </div>
        </div>

        <div className="pt-4 flex justify-end border-t border-[#E5E5E5]/60">
          <button
            type="submit"
            className="px-6 py-2.5 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors rounded-none"
          >
            Save Resume Details
          </button>
        </div>
      </form>
    </div>
  );
};

const getTextValue = (value) => {
  if (typeof value === "string") return value;
  if (value?.content) return value.content;
  if (value?.about_me) return value.about_me;
  if (value?.text) return value.text;
  return "";
};

export const FacultyDashboard = () => {
  const { user, updateUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [adminSection, setAdminSection] = useState("dashboard");
  const [students, setStudents] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [allApprovals, setAllApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adminStudents, setAdminStudents] = useState([]);
  const [adminStudentsLoading, setAdminStudentsLoading] = useState(false);
  const [adminStudentsError, setAdminStudentsError] = useState("");
  const [adminTotalStudents, setAdminTotalStudents] = useState(0);
  const [adminTotalFaculty, setAdminTotalFaculty] = useState(0);
  const [adminTotalMentors, setAdminTotalMentors] = useState(0);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [adminUsersError, setAdminUsersError] = useState("");

  // Admin password reset and impersonation state variables
  const [tempPasswordModalOpen, setTempPasswordModalOpen] = useState(false);
  const [resetStudentName, setResetStudentName] = useState("");
  const [tempPasswordValue, setTempPasswordValue] = useState("");
  const [impersonatingLoader, setImpersonatingLoader] = useState(false);
  
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);
  const [auditLogsError, setAuditLogsError] = useState("");

  const handleAdminResetPassword = async (student) => {
    if (!window.confirm(`Are you sure you want to reset the password for ${student.name} (${student.register_no})?`)) {
      return;
    }
    try {
      const res = await resetStudentPassword(student.register_no);
      if (res.success && res.temporary_password) {
        setResetStudentName(student.name);
        setTempPasswordValue(res.temporary_password);
        setTempPasswordModalOpen(true);
      } else {
        alert("Reset failed: unexpected response");
      }
    } catch (err) {
      alert(err.response?.data?.detail || err.message || "Failed to reset student password.");
    }
  };

  const handleAdminImpersonateStudent = async (student) => {
    if (!window.confirm(`Are you sure you want to view as student ${student.name} (${student.register_no})?`)) {
      return;
    }
    setImpersonatingLoader(true);
    try {
      const res = await impersonateStudent(student.register_no);
      if (res.access_token && res.user) {
        const currentToken = localStorage.getItem("access_token") || localStorage.getItem("token");
        const currentUser = localStorage.getItem("currentUser") || localStorage.getItem("user");
        
        sessionStorage.setItem("original_admin_token", currentToken);
        sessionStorage.setItem("original_admin_user", currentUser);
        sessionStorage.setItem("impersonated_student", JSON.stringify(res.student || { register_no: student.register_no, name: student.name }));

        localStorage.setItem("original_admin_token", currentToken);
        localStorage.setItem("original_admin_user", currentUser);

        localStorage.setItem("access_token", res.access_token);
        localStorage.setItem("token", res.access_token);
        localStorage.setItem("currentUser", JSON.stringify(res.user));
        localStorage.setItem("user", JSON.stringify(res.user));

        window.location.href = "/dashboard";
      } else {
        alert("Impersonation failed: missing access token");
      }
    } catch (err) {
      alert(err.response?.data?.detail || err.message || "Failed to start student impersonation session.");
    } finally {
      setImpersonatingLoader(false);
    }
  };

  const fetchAuditLogs = async () => {
    setAuditLogsLoading(true);
    setAuditLogsError("");
    try {
      const logs = await getPasswordResetLogs();
      setAuditLogs(logs);
    } catch (err) {
      setAuditLogsError(err.response?.data?.detail || err.message || "Failed to retrieve audit logs.");
    } finally {
      setAuditLogsLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin" && adminSection === "password-reset-logs") {
      fetchAuditLogs();
    }
  }, [adminSection, user]);

  const renderStatCard = (title, value, icon, description, trend, trendType, onIconClick) => {
    if (loading) {
      return (
        <div className="bg-white p-5 rounded-none border border-[#D1D5DB] border-t-4 border-t-[#C76F2B] shadow-none flex items-start justify-between animate-pulse">
          <div className="space-y-2 w-full">
            <div className="h-3 bg-[#E5E5E5] w-24 rounded-none"></div>
            <div className="h-6 bg-[#E5E5E5] w-16 rounded-none"></div>
            <div className="h-3 bg-[#E5E5E5] w-32 rounded-none"></div>
          </div>
        </div>
      );
    }
    return (
      <StatCard
        title={title}
        value={value}
        icon={icon}
        description={description}
        trend={trend}
        trendType={trendType}
        onIconClick={onIconClick}
      />
    );
  };
  
  // Student pagination & search states
  const [adminStudentsPage, setAdminStudentsPage] = useState(1);
  const [adminStudentsLimit] = useState(20);
  const [adminStudentsSearch, setAdminStudentsSearch] = useState("");
  const [adminStudentsSearchInput, setStudentsSearchInput] = useState("");
  const [adminStudentsTotal, setAdminStudentsTotal] = useState(0);
  const [showStudentsWakeup, setShowStudentsWakeup] = useState(false);

  // Student specific data states
  const [studentProfile, setStudentProfile] = useState(null);
  const [studentPerformance, setStudentPerformance] = useState([]);
  
  const getStudentSectionFromPath = (path) => {
    if (path === "/my-profile") return "profile";
    if (path === "/my-performance") return "performance";
    if (path === "/my-portfolio") return "portfolio-customization";
    if (path === "/my-projects") return "projects";
    if (path === "/my-certifications") return "certifications";
    if (path === "/my-achievements") return "achievements";
    if (path === "/my-resume") return "resume";
    return "dashboard";
  };
  
  const studentSection = getStudentSectionFromPath(location.pathname);
  const [staffSection, setStaffSection] = useState("dashboard"); // "dashboard", "profile"
  const [resumeData, setResumeData] = useState(null);
  const [resumeMessage, setResumeMessage] = useState("");
  const [uploadedScoresCount, setUploadedScoresCount] = useState(0);
  const [myProfileData, setMyProfileData] = useState(null);
  const [profileMessage, setProfileMessage] = useState("");
  const [activeForm, setActiveForm] = useState(null); // "project" | "certification" | "achievement" | null
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [customizationMessage, setCustomizationMessage] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [viewingItem, setViewingItem] = useState(null);

  const [projectFile, setProjectFile] = useState(null);
  const [certFile, setCertFile] = useState(null);
  const [achievementFile, setAchievementFile] = useState(null);

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  // Submission Form Data States
  const [projectForm, setProjectForm] = useState({
    title: "",
    description: "",
    tech_stack: "",
    github_link: "",
    live_link: "",
    project_type: "AI/ML"
  });

  const [certForm, setCertForm] = useState({
    title: "",
    issuer: "",
    credential_id: "",
    issue_date: "",
    expiry_date: "",
    verification_link: ""
  });

  const [achievementForm, setAchievementForm] = useState({
    title: "",
    type: "Hackathon",
    description: "",
    event: "",
    date: "",
    proof_link: ""
  });

  // Customization Form Data State
  const [customizationForm, setCustomizationForm] = useState({
    headline: "",
    about_me: "",
    career_objective: "",
    skills: "",
    github_url: "",
    linkedin_url: "",
    email: "",
    phone: "",
    location: "",
    theme: "Dark Minimal",
    resumeSectionTitle: "My Resume",
    resumeButtonLabel: "View Resume",
    visibility: {
      showProjects: true,
      showCertifications: true,
      showAchievements: true,
      showAcademicHighlights: true,
      showContactLinks: true,
      showResume: true
    }
  });

  // Faculty: below-average panel toggle
  const [showBelowAverage, setShowBelowAverage] = useState(false);

  // Admin Modals state
  const [activeModal, setActiveModal] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [faculties, setFaculties] = useState([]);
  const [facultiesLoading, setFacultiesLoading] = useState(false);
  const [facultiesError, setFacultiesError] = useState("");
  const [facultiesPage, setFacultiesPage] = useState(1);
  const [facultiesLimit] = useState(20);
  const [facultiesSearch, setFacultiesSearch] = useState("");
  const [facultiesSearchInput, setFacultiesSearchInput] = useState("");
  const [facultiesTotal, setFacultiesTotal] = useState(0);
  const [showFacultyWakeup, setShowFacultyWakeup] = useState(false);

  const [mentors, setMentors] = useState([]);
  const [mentorsLoading, setMentorsLoading] = useState(false);
  const [mentorsError, setMentorsError] = useState("");
  const [mentorsPage, setMentorsPage] = useState(1);
  const [mentorsLimit] = useState(20);
  const [mentorsSearch, setMentorsSearch] = useState("");
  const [mentorsSearchInput, setMentorsSearchInput] = useState("");
  const [mentorsTotal, setMentorsTotal] = useState(0);
  const [showMentorsWakeup, setShowMentorsWakeup] = useState(false);

  const [usersList, setUsersList] = useState([]);

  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [bulkUploadType, setBulkUploadType] = useState("students");

  const handleDownloadTemplate = (type) => {
    let headers = "";
    let filename = "";
    let data = "";
    
    if (type === "students") {
      headers = "register_no,name,department,year,section,email,phone,batch,mentor_email,date_of_birth,gender,address";
      data = "\n22AD011,Mohamed Ali,Artificial Intelligence & Data Science,3,A,mohamedali@kce.ac.in,9876543210,2028,mentor@student360.com,2004-05-15,Male,Coimbatore";
      filename = "students_upload_template.csv";
    } else if (type === "faculty") {
      headers = "name,department,email,phone,designation,employee_id,specialization";
      data = "\nDr. Ravi Kumar,AI & DS,ravi.kumar@kce.ac.in,9876543210,Assistant Professor,FAC001,Machine Learning";
      filename = "faculty_upload_template.csv";
    } else if (type === "mentors") {
      headers = "name,department,email,phone,designation,employee_id,assigned_section,assigned_batch";
      data = "\nDr. Monisha R,AI & DS,monisha.r@kce.ac.in,9876543210,Mentor,MEN001,A,2028";
      filename = "mentors_upload_template.csv";
    }
    
    const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(headers + data);
    const link = document.createElement("a");
    link.setAttribute("href", csvContent);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const closeModal = () => {
    setActiveModal(null);
    setSelectedItem(null);
  };

  const loadAdminStudents = async () => {
    setAdminStudentsLoading(true);
    setAdminStudentsError("");
    setShowStudentsWakeup(false);
    const wakeupTimer = setTimeout(() => {
      setShowStudentsWakeup(true);
    }, 5000);

    try {
      const res = await getAdminStudents(adminStudentsPage, adminStudentsLimit, adminStudentsSearch);
      console.log("Admin students API response:", res);
      if (res && res.items !== undefined) {
        setAdminStudents(res.items || []);
        setAdminStudentsTotal(res.total || 0);
      } else {
        setAdminStudents(Array.isArray(res) ? res : []);
        setAdminStudentsTotal(Array.isArray(res) ? res.length : 0);
      }
    } catch (error) {
      console.error("Admin students load error:", error);
      setAdminStudentsError("Unable to load data from server. Please retry.");
    } finally {
      clearTimeout(wakeupTimer);
      setAdminStudentsLoading(false);
    }
  };

  const loadAdminFaculty = async () => {
    setFacultiesLoading(true);
    setFacultiesError("");
    setShowFacultyWakeup(false);
    const wakeupTimer = setTimeout(() => {
      setShowFacultyWakeup(true);
    }, 5000);

    try {
      const res = await adminUploadService.getFacultyList(facultiesPage, facultiesLimit, facultiesSearch);
      console.log("Admin faculty API response:", res);
      if (res && res.items !== undefined) {
        setFaculties(res.items || []);
        setFacultiesTotal(res.total || 0);
      } else {
        setFaculties(Array.isArray(res) ? res : []);
        setFacultiesTotal(Array.isArray(res) ? res.length : 0);
      }
    } catch (error) {
      console.error("Admin faculty load error:", error);
      setFacultiesError("Unable to load data from server. Please retry.");
    } finally {
      clearTimeout(wakeupTimer);
      setFacultiesLoading(false);
    }
  };

  const loadAdminMentors = async () => {
    setMentorsLoading(true);
    setMentorsError("");
    setShowMentorsWakeup(false);
    const wakeupTimer = setTimeout(() => {
      setShowMentorsWakeup(true);
    }, 5000);

    try {
      const res = await adminUploadService.getMentorsList(mentorsPage, mentorsLimit, mentorsSearch);
      console.log("Admin mentors API response:", res);
      if (res && res.items !== undefined) {
        setMentors(res.items || []);
        setMentorsTotal(res.total || 0);
      } else {
        setMentors(Array.isArray(res) ? res : []);
        setMentorsTotal(Array.isArray(res) ? res.length : 0);
      }
    } catch (error) {
      console.error("Admin mentors load error:", error);
      setMentorsError("Unable to load data from server. Please retry.");
    } finally {
      clearTimeout(wakeupTimer);
      setMentorsLoading(false);
    }
  };

  const loadAdminUsers = async () => {
    try {
      setAdminUsersLoading(true);
      setAdminUsersError("");
      const users = await getAdminUsers();
      console.log("Admin users API response:", users);
      setUsersList(Array.isArray(users) ? users : []);
    } catch (error) {
      console.error("Admin users load error:", error);
      setAdminUsersError("Unable to load users from server.");
      setUsersList([]);
    } finally {
      setAdminUsersLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin" && adminSection === "manage-students") {
      loadAdminStudents();
    }
  }, [adminSection, user, adminStudentsPage, adminStudentsSearch]);

  useEffect(() => {
    if (user?.role === "admin" && adminSection === "manage-users") {
      loadAdminUsers();
    }
  }, [adminSection, user]);

  useEffect(() => {
    if (user?.role === "admin" && adminSection === "manage-faculty") {
      loadAdminFaculty();
    }
  }, [adminSection, user, facultiesPage, facultiesSearch]);

  useEffect(() => {
    if (user?.role === "admin" && (adminSection === "manage-mentors" || adminSection === "assign-mentor")) {
      loadAdminMentors();
    }
  }, [adminSection, user]);

  // Mock handlers for data mutation
  const handleAddStudent = (newStudent) => {
    setStudents(prev => [...prev, newStudent]);
    setAdminStudents(prev => [...prev, newStudent]);
  };

  const handleEditStudent = (updatedStudent) => {
    setStudents(prev => prev.map(s => s.id === updatedStudent.id ? updatedStudent : s));
    setAdminStudents(prev => prev.map(s => s.id === updatedStudent.id ? updatedStudent : s));
  };

  const handleRemoveStudent = (studentId, reason) => {
    setStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: "Inactive" } : s));
    setAdminStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: "Inactive" } : s));
  };

  const handleAddFaculty = (newFaculty) => {
    setFaculties(prev => [...prev, newFaculty]);
    setUsersList(prev => [...prev, newFaculty]);
  };

  const handleEditFaculty = (updatedFaculty) => {
    setFaculties(prev => prev.map(f => f.id === updatedFaculty.id ? updatedFaculty : f));
    setUsersList(prev => prev.map(u => u.id === updatedFaculty.id ? updatedFaculty : u));
  };

  const handleRemoveFaculty = (facultyId, reason) => {
    setFaculties(prev => prev.map(f => f.id === facultyId ? { ...f, status: "Inactive" } : f));
    setUsersList(prev => prev.map(u => u.id === facultyId ? { ...u, status: "Inactive" } : u));
  };

  const handleAddMentor = (newMentor) => {
    setMentors(prev => [...prev, newMentor]);
    setUsersList(prev => [...prev, newMentor]);
  };

  const handleEditMentor = (updatedMentor) => {
    setMentors(prev => prev.map(m => m.id === updatedMentor.id ? updatedMentor : m));
    setUsersList(prev => prev.map(u => u.id === updatedMentor.id ? updatedMentor : u));
  };

  const handleRemoveMentor = (mentorId, reason) => {
    setMentors(prev => prev.map(m => m.id === mentorId ? { ...m, status: "Inactive" } : m));
    setUsersList(prev => prev.map(u => u.id === mentorId ? { ...u, status: "Inactive" } : u));
  };

  const handleAssignMentor = (assignment) => {
    const mentor = mentors.find(m => m.id === assignment.mentorId);
    if (mentor) {
      const className = `${assignment.department}-${assignment.year}-${assignment.section}`;
      setMentors(prev => prev.map(m => m.id === assignment.mentorId ? { ...m, assignedClass: className } : m));
      setUsersList(prev => prev.map(u => u.id === assignment.mentorId ? { ...u, assignedClass: className } : u));
    }
  };

  const handleEditUser = (updatedUser) => {
    setUsersList(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
    if (updatedUser.role === 'faculty') {
      setFaculties(prev => prev.map(f => f.id === updatedUser.id ? updatedUser : f));
    }
    if (updatedUser.role === 'mentor') {
      setMentors(prev => prev.map(m => m.id === updatedUser.id ? updatedUser : m));
    }
  };

  const handleToggleUserStatus = (userId) => {
    setUsersList(prev => prev.map(u => {
      if (u.id === userId) {
        const nextStatus = u.status === "Inactive" ? "Active" : "Inactive";
        setFaculties(fPrev => fPrev.map(f => f.id === userId ? { ...f, status: nextStatus } : f));
        setMentors(mPrev => mPrev.map(m => m.id === userId ? { ...m, status: nextStatus } : m));
        return { ...u, status: nextStatus };
      }
      return u;
    }));
  };

  const handleRemoveUser = (userId, reason) => {
    setUsersList(prev => prev.map(u => u.id === userId ? { ...u, status: "Inactive" } : u));
    setFaculties(prev => prev.map(f => f.id === userId ? { ...f, status: "Inactive" } : f));
    setMentors(prev => prev.map(m => m.id === userId ? { ...m, status: "Inactive" } : m));
  };

  useEffect(() => {
    const handleAdminAction = (event) => {
      const action = event.detail;
      if (action === "manage-users") {
        setAdminSection("dashboard");
        setActiveModal(null);
        return;
      }
      if ([
        "dashboard",
        "profile",
        "manage-students",
        "manage-faculty",
        "manage-mentors",
        "assign-mentor",
        "system-overview",
        "password-reset-logs"
      ].includes(action)) {
        setAdminSection(action);
        setActiveModal(null);
      }
    };
    window.addEventListener("admin-sidebar-action", handleAdminAction);
    return () => {
      window.removeEventListener("admin-sidebar-action", handleAdminAction);
    };
  }, []);

  useEffect(() => {
    const handleStaffAction = (event) => {
      const action = event.detail;
      if (["dashboard", "profile"].includes(action)) {
        setStaffSection(action);
      }
    };
    window.addEventListener("staff-sidebar-action", handleStaffAction);
    return () => {
      window.removeEventListener("staff-sidebar-action", handleStaffAction);
    };
  }, []);

  useEffect(() => {
    const path = location.pathname;
    console.log("FACULTY DASHBOARD ROUTE SYNC PATH", path, user?.role);
    if (["faculty", "mentor", "placement_mentor"].includes(user?.role)) {
      if (path === "/my-profile") setStaffSection("profile");
      else setStaffSection("dashboard");
    } else if (user?.role === "admin") {
      if (path === "/my-profile") setAdminSection("profile");
      else setAdminSection("dashboard");
    }
  }, [user, location.pathname]);

  useEffect(() => {
    if (user?.role === "admin" && adminSection) {
      window.dispatchEvent(
        new CustomEvent("admin-sidebar-action", {
          detail: adminSection
        })
      );
    }
  }, [adminSection, user?.role]);

  useEffect(() => {
    if (["faculty", "mentor", "placement_mentor"].includes(user?.role) && staffSection) {
      window.dispatchEvent(
        new CustomEvent("staff-sidebar-action", {
          detail: staffSection
        })
      );
    }
  }, [staffSection, user?.role]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      const studentId = user?.studentId || user?.id || 1;
      const registerNo = user?.register_no || user?.registerNo || "22AD001";

      if (user) {
        try {
          const prof = await profileService.getProfile(user.role, studentId);
          setMyProfileData(prof);
        } catch (e) {
          console.error("Error loading profile:", e);
        }
      }

      if (user?.role === "student") {
        try {
          setLoading(true);
          
          // Find matching student
          let profile = null;
          try {
            profile = await studentService.getStudentById(registerNo);
          } catch (apiErr) {
            console.warn("Could not load student profile from API, using mock:", apiErr);
            profile = mockStudents.find((s) => s.id === String(studentId) || s.register_no === String(registerNo));
            if (!profile) {
              profile = mockStudents.find((s) => s.id === "1") || mockStudents[0];
            }
          }

          // Fetch performance details from backend API
          let perfData = null;
          try {
            perfData = await studentService.getStudentPerformance(registerNo);
            console.log("Dashboard performance data:", perfData);
          } catch (perfErr) {
            console.warn("Could not load performance from API, using mock:", perfErr);
          }

          // Fetch local customization & user submissions
          let customization = {};
          try {
            if (user?.role === "student") {
              customization = await portfolioCustomizationService.getStudentPortfolioCustomization();
            } else {
              customization = await portfolioCustomizationService.getPortfolioCustomization(profile.register_no || registerNo);
            }
          } catch (custErr) {
            console.warn("Could not load customization:", custErr);
          }

          const userSubmissions = studentSubmissionService.getUserSubmissions(profile.register_no || registerNo);
          
          // Fetch resume data
          const resData = await resumeService.getResumeData(profile.register_no || registerNo);
          setResumeData(resData);

          // Merge profile with customization, backend performance, and submissions
          const mergedProfile = {
            ...profile,
            overall_score: perfData?.overall_score ?? perfData?.overallScore ?? profile.overall_score,
            strongest_domain: perfData?.strongest_domain ?? perfData?.strongestDomain ?? profile.strongest_domain,
            weakest_domain: perfData?.weakest_domain ?? perfData?.weakestDomain ?? profile.weakest_domain,
            domain_scores: perfData?.domain_scores ?? perfData?.domainScores ?? profile.domain_scores,
            headline: customization.headline || profile.headline || "",
            about_me: getTextValue(customization.about_me) || getTextValue(profile.about) || profile.about_me || "",
            career_objective: customization.career_objective || profile.career_objective || "",
            github_url: customization.github_url || profile.contact?.github || "",
            linkedin_url: customization.linkedin_url || profile.contact?.linkedin || "",
            email: customization.email || profile.email || profile.contact?.email || "",
            phone: customization.phone || profile.contact?.phone || "",
            location: customization.location || profile.contact?.location || "Coimbatore, Tamil Nadu",
            theme: customization.theme || "Dark Minimal",
            visibility: customization.visibility || {
              showProjects: true,
              showCertifications: true,
              showAchievements: true,
              showAcademicHighlights: true,
              showContactLinks: true
            },
            projects: [
              ...(profile.projects || []).map(p => ({ ...p, status: p.status || p.approval_status || "Approved" })),
              ...(userSubmissions.projects || [])
            ],
            certifications: [
              ...(profile.certifications || []).map(c => ({ ...c, status: c.status || c.approval_status || "Approved" })),
              ...(userSubmissions.certifications || [])
            ],
            achievements: [
              ...(profile.achievements || []).map(a => ({ ...a, status: a.status || a.approval_status || "Approved" })),
              ...(userSubmissions.achievements || [])
            ]
          };

          setStudentProfile(mergedProfile);
          const scoreHistory = perfData?.score_history ?? perfData?.scoreHistory ?? mockPerformance[mergedProfile.register_no] ?? mockPerformance["22AD001"] ?? [];
          setStudentPerformance(scoreHistory);

          // Pre-fill customization form
          setCustomizationForm({
            // Legacy fallbacks
            headline: customization.headline || mergedProfile.headline || "",
            about_me: getTextValue(customization.about_me || mergedProfile.about_me),
            career_objective: customization.career_objective || mergedProfile.career_objective || "",
            skills: Array.isArray(customization.skills)
              ? customization.skills.join(", ")
              : Array.isArray(mergedProfile.skills)
                ? mergedProfile.skills.join(", ")
                : "",
            github_url: customization.github_url || mergedProfile.github_url || "",
            linkedin_url: customization.linkedin_url || mergedProfile.linkedin_url || "",
            email: customization.email || mergedProfile.email || "",
            phone: customization.phone || mergedProfile.phone || "",
            location: customization.location || mergedProfile.location || "",
            theme: customization.theme || "Dark Minimal",
            resumeSectionTitle: customization.resumeSectionTitle || "My Resume",
            resumeButtonLabel: customization.resumeButtonLabel || "View Resume",
            visibility: customization.visibility || {
              showProjects: true,
              showCertifications: true,
              showAchievements: true,
              showAcademicHighlights: true,
              showContactLinks: true,
              showResume: true
            },

            // New structured configuration
            hero: {
              welcomeText: customization.hero?.welcomeText || "WELCOME TO MY PORTFOLIO",
              displayName: customization.hero?.displayName || mergedProfile.name || "",
              headline: customization.hero?.headline || customization.headline || mergedProfile.headline || "",
              intro: getTextValue(customization.hero?.intro || customization.about_me || mergedProfile.about_me),
              avatarInitials: customization.hero?.avatarInitials || "",
              location: customization.hero?.location || customization.location || mergedProfile.location || "",
              cgpa: customization.hero?.cgpa !== undefined ? customization.hero.cgpa : (mergedProfile.cgpa !== undefined ? String(mergedProfile.cgpa) : ""),
              showCgpa: customization.hero?.showCgpa !== undefined ? customization.hero.showCgpa : true,
              showEmail: customization.hero?.showEmail !== undefined ? customization.hero.showEmail : true,
              showPhone: customization.hero?.showPhone !== undefined ? customization.hero.showPhone : true,
              showRegisterNo: customization.hero?.showRegisterNo !== undefined ? customization.hero.showRegisterNo : true,
              showLocation: customization.hero?.showLocation !== undefined ? customization.hero.showLocation : true
            },
            skillsStructured: {
              technical: customization.skillsCategorized?.technical ? customization.skillsCategorized.technical.join(", ") : (Array.isArray(customization.skills) ? customization.skills.join(", ") : ""),
              programming: customization.skillsCategorized?.programming ? customization.skillsCategorized.programming.join(", ") : "",
              frameworks: customization.skillsCategorized?.frameworks ? customization.skillsCategorized.frameworks.join(", ") : "",
              databases: customization.skillsCategorized?.databases ? customization.skillsCategorized.databases.join(", ") : "",
              aiMl: customization.skillsCategorized?.aiMl ? customization.skillsCategorized.aiMl.join(", ") : "",
              softSkills: customization.skillsCategorized?.softSkills ? customization.skillsCategorized.softSkills.join(", ") : "",
              areasOfInterest: customization.skillsCategorized?.areasOfInterest ? customization.skillsCategorized.areasOfInterest.join(", ") : ""
            },
            links: {
              github: customization.links?.github || customization.github_url || mergedProfile.github_url || "",
              linkedin: customization.links?.linkedin || customization.linkedin_url || mergedProfile.linkedin_url || "",
              leetcode: customization.links?.leetcode || "",
              hackerrank: customization.links?.hackerrank || "",
              website: customization.links?.website || "",
              resume: customization.links?.resume || ""
            },
            sections: customization.sections || {
              about: { visible: true, title: "About" },
              performance: { visible: true, title: "Performance" },
              resume: { visible: true, title: "Resume" },
              projects: { visible: true, title: "Projects" },
              achievements: { visible: true, title: "Achievements" },
              contact: { visible: true, title: "Contact" },
              certifications: { visible: true, title: "Certifications" },
              internships: { visible: true, title: "Internships" },
              hackathons: { visible: true, title: "Hackathons" },
              publications: { visible: true, title: "Publications" },
              workshops: { visible: true, title: "Workshops" }
            },
            music: customization.music || {
              visible: false,
              title: "",
              artist: ""
            }
          });
        } catch (err) {
          console.error("Student dashboard load error", err);
          const fallbackStudent = mockStudents[0];
          setStudentProfile(fallbackStudent);
          setStudentPerformance(mockPerformance[fallbackStudent.register_no] || []);
        } finally {
          setLoading(false);
        }
        return;
      }

      // Logic for Admin / Faculty / Mentor
      if (user && ["faculty", "mentor", "admin", "placement_mentor"].includes(user?.role)) {
        try {
          setLoading(true);
          setError("");

          let studentListResp = [];

          if (user?.role === "admin") {
            try {
              const counts = await getAdminCounts();
              setAdminTotalStudents(counts?.students ?? 0);
              setAdminTotalFaculty(counts?.faculty ?? 0);
              setAdminTotalMentors(counts?.mentors ?? 0);
              setUploadedScoresCount(counts?.scores ?? 0);
            } catch (err) {
              console.warn("Failed to load admin counts:", err);
              setAdminTotalStudents(0);
              setAdminTotalFaculty(0);
              setAdminTotalMentors(0);
              setUploadedScoresCount(0);
            }
            setStudents([]);
          } else {
            // Execute parallel requests safely for other roles
            const studentFetchPromise = user?.role === "mentor"
              ? mentorService.getAssignedStudents()
              : studentService.getAllStudents();

            const results = await Promise.allSettled([
              studentFetchPromise,
              mentorService.getPendingApprovals(),
              mentorService.getAllApprovals(),
              uploadService.getScoresCount()
            ]);

            studentListResp = results[0].status === "fulfilled" ? results[0].value : [];
            const pendingListResp = results[1].status === "fulfilled" ? results[1].value : [];
            const fullListResp = results[2].status === "fulfilled" ? results[2].value : [];
            const scoresCountResp = results[3].status === "fulfilled" ? results[3].value : 0;

            const allCriticalFailed = results[0].status === "rejected" && 
                                     results[1].status === "rejected" && 
                                     results[2].status === "rejected";

            if (allCriticalFailed) {
              throw new Error("All critical dashboard endpoints failed to respond.");
            }

            setStudents(Array.isArray(studentListResp) ? studentListResp : []);
            setPendingApprovals(Array.isArray(pendingListResp) ? pendingListResp : []);
            setPendingApprovalsCount(Array.isArray(pendingListResp) ? pendingListResp.length : 0);
            setAllApprovals(Array.isArray(fullListResp) ? fullListResp : []);
            setUploadedScoresCount(scoresCountResp);
          }

          console.log("Faculty students:", studentListResp);
        } catch (err) {
          console.error("Dashboard data load failed:", err);
          setError("Failed to load dashboard parameters");
        } finally {
          setLoading(false);
        }
      }
    };

    fetchDashboardData();
  }, [user]);

  useEffect(() => {
    const handleOpenProfileEvent = () => {
      if (user?.role === "student") {
        setStudentSection("profile");
      } else if (user?.role === "admin") {
        setAdminSection("profile");
      } else if (["faculty", "mentor", "placement_mentor"].includes(user?.role)) {
        setStaffSection("profile");
      }
    };

    window.addEventListener("open-my-profile", handleOpenProfileEvent);

    // Check URL search params
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "open-profile") {
      handleOpenProfileEvent();
      // Clean up URL parameters without reloading
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    return () => {
      window.removeEventListener("open-my-profile", handleOpenProfileEvent);
    };
  }, [user]);

  // Global calculations safely safeguarded
  const totalStudents = user?.role === "admin"
    ? (adminTotalStudents > 0 ? adminTotalStudents : (Array.isArray(adminStudents) && adminStudents.length > 0 ? adminStudents.length : 0))
    : (Array.isArray(students) ? students.length : 0);

  const totalFacultyCount = user?.role === "admin"
    ? (adminTotalFaculty > 0 ? adminTotalFaculty : (Array.isArray(faculties) ? faculties.length : 0))
    : (Array.isArray(faculties) ? faculties.length : 0);

  const totalMentorsCount = user?.role === "admin"
    ? (adminTotalMentors > 0 ? adminTotalMentors : (Array.isArray(mentors) ? mentors.length : 0))
    : (Array.isArray(mentors) ? mentors.length : 0);
  
  const overallAverage = totalStudents > 0
    ? students.reduce((acc, curr) => {
        const score = curr?.overall_score ?? curr?.overallScore ?? 0;
        return acc + score;
      }, 0) / totalStudents
    : 0;

  const domains = ["DSA", "DBMS", "FullStack", "Aptitude", "Coding", "Academic", "Technical"];
  
  const domainData = domains.map((domain) => {
    const totalScore = totalStudents > 0 
      ? students.reduce((acc, curr) => {
          const ds = curr?.domain_scores ?? curr?.domainScores ?? {};
          const score = ds?.[domain] ?? 0;
          return acc + score;
        }, 0) 
      : 0;
    const average = totalStudents > 0 ? totalScore / totalStudents : 0;
    return {
      domain,
      average: parseFloat(safeFixed(average, 1))
    };
  });

  const topDomainObj = domainData.reduce(
    (max, curr) => (curr.average > max.average ? curr : max),
    { domain: "None", average: 0 }
  );

  const topStudents = totalStudents > 0 
    ? [...students]
        .sort((a, b) => (b?.overall_score ?? b?.overallScore ?? 0) - (a?.overall_score ?? a?.overallScore ?? 0))
        .slice(0, 5)
    : [];

  if (loading && (!user || user.role === "student")) {
    return <LoadingSpinner size="lg" text="Aggregating dashboard analytics..." />;
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-[#B91C1C] px-6 py-4 rounded-none max-w-lg mx-auto text-center mt-12 shadow-none font-semibold">
        <h3 className="font-bold text-base uppercase">Data Loading Failure</h3>
        <p className="text-xs mt-1">{error}</p>
      </div>
    );
  }

  const role = user?.role || "student";

  // ==========================================
  // 1. FACULTY DASHBOARD VIEW
  // ==========================================
  if (role === "faculty") {
    return (
      <div className="space-y-6 animate-fade-in text-[#111827]">
        {staffSection === "profile" ? (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-[#6B7280]">Account Settings</span>
              <button
                onClick={() => navigate("/dashboard")}
                className="px-4 py-1.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all"
              >
                Back to Dashboard
              </button>
            </div>
            <MyProfileSection
              profileData={myProfileData}
              setProfileData={setMyProfileData}
              message={profileMessage}
              setMessage={setProfileMessage}
              user={user}
              updateUser={updateUser}
            />
          </div>
        ) : (
          <>
            {/* KCE Official Banner */}
            <div className="bg-[#163941] p-6 rounded-none border border-[#D1D5DB] text-white shadow-none">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Faculty Intelligence Dashboard</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Karpagam College of Engineering Student Intelligence Portal — Class metrics review, Excel ingestion center, and placement reports generation.
              </p>
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard title="Total Students" value={totalStudents} icon={Users} description="Enrolled batch candidates" />
              <StatCard title="Overall Class Average" value={safePercent(overallAverage, 1)} icon={GraduationCap} description="Cumulative batch score" trend="+1.2%" trendType="positive" />
              <StatCard title="Top Performing Domain" value={topDomainObj.domain} icon={Award} description={`Leading domain avg of ${topDomainObj.average}%`} />
              <StatCard title="Recent Score Uploads" value="3" icon={Upload} description="Spreadsheets uploaded today" />
              <div
                className="cursor-pointer"
                onClick={() => setShowBelowAverage(prev => !prev)}
                title="Click to view below-average students"
              >
                <StatCard
                  title="Students Below Average"
                  value={students.filter(s => (s.overall_score ?? 0) < overallAverage).length}
                  icon={AlertTriangle}
                  description="Students requiring performance support"
                  trend="Needs Attention"
                  trendType="negative"
                />
                <p className="text-[9px] font-bold text-[#C76F2B] uppercase tracking-wider text-center mt-1 select-none">
                  {showBelowAverage ? "▲ Hide list" : "▼ Click to view list"}
                </p>
              </div>
            </div>

            {/* Below Average Students Panel */}
            {showBelowAverage && (() => {
              const belowAvgStudents = students
                .filter(s => (s.overall_score ?? 0) < overallAverage)
                .sort((a, b) => (a.overall_score ?? 0) - (b.overall_score ?? 0));
              return (
                <div className="bg-white border border-[#D1D5DB] rounded-none shadow-none animate-fade-in">
                  <div className="flex items-center justify-between px-5 py-3 border-b border-[#E5E5E5]">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Students Below Average</h3>
                      <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Students whose overall score is below the current class average ({safePercent(overallAverage, 1)})</p>
                    </div>
                    <button
                      onClick={() => setShowBelowAverage(false)}
                      className="text-xs font-bold text-[#C76F2B] hover:text-[#A8561F] uppercase tracking-wider"
                    >
                      Close panel
                    </button>
                  </div>

                  {belowAvgStudents.length === 0 ? (
                    <div className="py-10 text-center">
                      <p className="text-xs font-bold text-[#6B7280] uppercase tracking-wider">No students below the class average.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse bg-white">
                        <thead>
                          <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                            <th className="py-2.5 px-4">Register No</th>
                            <th className="py-2.5 px-4">Student Name</th>
                            <th className="py-2.5 px-4 text-center">Overall Score</th>
                            <th className="py-2.5 px-4">Strongest Domain</th>
                            <th className="py-2.5 px-4">Weakest Domain</th>
                            <th className="py-2.5 px-4 text-center">Status</th>
                            <th className="py-2.5 px-4 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                          {belowAvgStudents.map(student => (
                            <tr key={student.id} className="hover:bg-[#FFF7F2] transition-colors">
                              <td className="py-2.5 px-4 text-[#C76F2B]">
                                {student.register_no || student.registerNo || student.regNo || "—"}
                              </td>
                              <td className="py-2.5 px-4 text-[#214C55] font-black">{student.name}</td>
                              <td className="py-2.5 px-4 text-center">
                                <ScoreBadge score={student.overall_score ?? 0} />
                              </td>
                              <td className="py-2.5 px-4">
                                <DomainBadge domain={student.strongest_domain || "—"} />
                              </td>
                              <td className="py-2.5 px-4">
                                <DomainBadge domain={student.weakest_domain || "—"} />
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-red-50 text-red-700 border border-red-200">
                                  Needs Attention
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <div className="flex justify-center gap-1.5">
                                  <Link
                                    to={`/students/${student.register_no || student.registerNo || student.id}`}
                                    className="px-2 py-1 text-[9px] font-black uppercase bg-[#214C55] text-white hover:bg-[#163941] tracking-wider"
                                  >
                                    View Profile
                                  </Link>
                                  <Link
                                    to={`/students/${student.register_no || student.registerNo || student.id}`}
                                    className="px-2 py-1 text-[9px] font-black uppercase bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white tracking-wider"
                                  >
                                    Performance
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Content columns */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Domain Chart */}
              <div className="lg:col-span-7 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none flex flex-col justify-between">
                <div className="mb-4 border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Domain Performance Analysis</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Average scores of all students in each competency domain</p>
                </div>
                <div className="h-72 w-full mt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={domainData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                      <XAxis dataKey="domain" stroke="#6B7280" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis domain={[0, 100]} stroke="#6B7280" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "#F7F7F7" }} contentStyle={{ background: "#163941", border: "1px solid #D1D5DB", color: "#fff", borderRadius: "0px" }} />
                      <Bar dataKey="average" radius={[0, 0, 0, 0]}>
                        {domainData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#214C55" : "#C76F2B"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Top Performers Table */}
              <div className="lg:col-span-5 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4 border-b border-[#E5E5E5] pb-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Top Performers Preview</h3>
                      <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Top 5 students sorted by overall score</p>
                    </div>
                    <Link to="/leaderboard" className="text-xs font-bold text-[#C76F2B] hover:text-[#A8561F] flex items-center space-x-1 hover:underline uppercase tracking-wider">
                      <span>View All</span>
                      <ExternalLink size={12} />
                    </Link>
                  </div>

                  <div className="overflow-x-auto border border-[#D1D5DB]">
                    <table className="w-full text-left border-collapse bg-white">
                      <thead>
                        <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                          <th className="py-2.5 px-3">Rank</th>
                          <th className="py-2.5 px-3">Student Name</th>
                          <th className="py-2.5 px-3 text-center">Score</th>
                          <th className="py-2.5 px-3">Strongest</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                        {topStudents.map((student, idx) => (
                          <tr key={student.id} className="hover:bg-[#F7F7F7] transition-colors">
                            <td className="py-3 px-3 flex items-center space-x-1.5">
                              <Trophy size={12} className={idx === 0 ? "text-[#D97706]" : "text-slate-350"} />
                              <span className={idx === 0 ? "text-[#D97706]" : "text-[#6B7280]"}>{idx + 1}</span>
                            </td>
                            <td className="py-3 px-3 text-[#214C55]">
                              <Link to={`/students/${student.register_no || student.registerNo || student.id}`} className="hover:text-[#C76F2B] hover:underline">
                                {student.name}
                              </Link>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <ScoreBadge score={student.overall_score} />
                            </td>
                            <td className="py-3 px-3">
                              <DomainBadge domain={student.strongest_domain} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions grid bottom */}
            <div className="bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#214C55]">Quick Utilities</h3>
              <div className="flex flex-wrap gap-3">
                <Link to="/upload-scores" className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider">Upload Scores Sheet</Link>
                <Link to="/students" className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider">View Students Directory</Link>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // ==========================================
  // 2. MENTOR DASHBOARD VIEW
  // ==========================================
  if (role === "mentor") {
    // Assigned mock student count matches total for simplicity, needing improvement is those below 78%
    const needyStudents = students.filter((s) => s.overall_score < 78);
    const approvedCount = allApprovals.filter(a => a.status === "Approved").length;

    // Get 4 most recent submissions
    const recentSubmissions = [...allApprovals]
      .sort((a, b) => new Date(b.submitted_date) - new Date(a.submitted_date))
      .slice(0, 4);

    const getStatusBadgeStyle = (status) => {
      const styles = {
        Pending: "bg-amber-50 text-[#D97706] border-amber-250",
        Approved: "bg-emerald-50 text-[#15803D] border-emerald-250",
        Rejected: "bg-red-50 text-[#B91C1C] border-red-250",
        "Correction Required": "bg-orange-50 text-[#C76F2B] border-orange-250"
      };
      return styles[status] || "bg-slate-50 text-slate-700 border-slate-200";
    };

    return (
      <div className="space-y-6 animate-fade-in text-[#111827]">
        {staffSection === "profile" ? (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-[#6B7280]">Account Settings</span>
              <button
                onClick={() => setStaffSection("dashboard")}
                className="px-4 py-1.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all"
              >
                Back to Dashboard
              </button>
            </div>
            <MyProfileSection
              profileData={myProfileData}
              setProfileData={setMyProfileData}
              message={profileMessage}
              setMessage={setProfileMessage}
              user={user}
              updateUser={updateUser}
            />
          </div>
        ) : (
          <>
            {/* KCE Official Banner */}
            <div className="bg-[#163941] p-6 rounded-none border border-[#D1D5DB] text-white shadow-none">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Mentor Intelligence Dashboard</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Karpagam College of Engineering Student Intelligence Portal — Approve student portfolio records, analyze students needing improvement, and review submissions.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {renderStatCard("Assigned Students", totalStudents, Users, "Assigned profile portfolios")}
              {renderStatCard("Pending Approvals", pendingApprovalsCount, CheckSquare, "Certificates needing validation", pendingApprovalsCount > 0 ? "Pending Review" : "Clear", pendingApprovalsCount > 0 ? "negative" : "positive")}
              {renderStatCard("Approved Achievements", approvedCount, CheckCircle, "Logged achievements in system")}
              {renderStatCard("Students Needing Attention", needyStudents.length, AlertTriangle, "Averages below 78% proficiency")}
              {renderStatCard("Average Performance", safePercent(overallAverage, 1), GraduationCap, "Assigned class aggregate")}
            </div>

            {/* Mentor Content columns */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Pending Approval Preview list */}
              <div className="lg:col-span-6 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Pending Approval Preview</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Quick preview of certifications and achievements awaiting verification</p>
                </div>
                
                {loading ? (
                  <div className="py-12 flex justify-center items-center bg-[#F7F7F7] border border-[#D1D5DB]">
                    <div className="w-6 h-6 border-2 border-[#C76F2B] border-t-transparent rounded-full animate-spin"></div>
                  </div>
                ) : pendingApprovals.length === 0 ? (
                  <p className="text-xs text-[#6B7280] font-bold uppercase tracking-wider py-8 text-center bg-[#F7F7F7] border border-[#D1D5DB]">All student approvals are cleared.</p>
                ) : (
                  <div className="overflow-x-auto border border-[#D1D5DB]">
                    <table className="w-full text-left border-collapse bg-white">
                      <thead>
                        <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                          <th className="py-2 px-3">Student</th>
                          <th className="py-2 px-3">Achievement Title</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                        {pendingApprovals.slice(0, 4).map((app) => (
                          <tr key={app.id} className="hover:bg-[#F7F7F7] transition-colors">
                            <td className="py-2 px-3 text-[#214C55]">
                              <span className="block font-black">{app.student_name}</span>
                              <span className="text-[9px] text-[#6B7280] block mt-0.5">{app.register_no}</span>
                            </td>
                            <td className="py-2 px-3 text-slate-700 truncate max-w-[150px]">{app.title}</td>
                            <td className="py-2 px-3">
                              <span className="text-[9px] px-1.5 py-0.5 bg-orange-50 text-[#C76F2B] border border-orange-200 uppercase font-black">{app.type}</span>
                            </td>
                            <td className="py-2 px-3 text-center">
                              <Link to="/mentor/approvals" className="text-[10px] font-extrabold uppercase bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white px-2 py-1 transition-all">Review</Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Students Needing Improvement */}
              <div className="lg:col-span-6 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Students Needing Improvement</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Students below the target threshold score</p>
                </div>
                
                <div className="overflow-x-auto border border-[#D1D5DB]">
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Name</th>
                        <th className="py-2.5 px-3 text-center">Avg</th>
                        <th className="py-2.5 px-3">Weakest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      {loading ? (
                        <tr>
                          <td colSpan={3} className="py-8 text-center bg-[#F7F7F7]">
                            <div className="w-6 h-6 border-2 border-[#C76F2B] border-t-transparent rounded-full animate-spin mx-auto"></div>
                          </td>
                        </tr>
                      ) : totalStudents === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-8 text-center text-[#6B7280] font-black uppercase">
                            No students assigned yet
                          </td>
                        </tr>
                      ) : needyStudents.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-8 text-center text-[#15803D] font-black uppercase">
                            All assigned students are performing above threshold
                          </td>
                        </tr>
                      ) : (
                        needyStudents.slice(0, 5).map((st) => (
                          <tr key={st.id} className="hover:bg-[#F7F7F7] transition-colors">
                            <td className="py-2 px-3 text-[#214C55]">
                              <Link to={`/students/${st.register_no || st.registerNo || st.id}`} className="hover:underline font-black">{st.name}</Link>
                              <span className="block text-[9px] text-[#6B7280] mt-0.5">{st.register_no}</span>
                            </td>
                            <td className="py-2 px-3 text-center">
                              <ScoreBadge score={st.overall_score} />
                            </td>
                            <td className="py-2 px-3">
                              <DomainBadge domain={st.weakest_domain} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Row 2: Recent Student Submissions */}
            <div className="bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
              <div className="border-b border-[#E5E5E5] pb-3">
                <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Recent Student Submissions</h3>
                <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Track status updates for all recent project, certification, and achievement uploads</p>
              </div>
              <div className="overflow-x-auto border border-[#D1D5DB]">
                <table className="w-full text-left border-collapse bg-white">
                  <thead>
                    <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Title</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Date Submitted</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                    {recentSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">
                          <span className="block font-black">{sub.student_name}</span>
                          <span className="text-[9px] text-[#6B7280] block mt-0.5">{sub.register_no}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 truncate max-w-[200px]">{sub.title}</td>
                        <td className="py-2.5 px-3">
                          <span className="text-[9px] px-2 py-0.5 bg-blue-50 text-[#214C55] border border-blue-150 uppercase font-black">{sub.type}</span>
                        </td>
                        <td className="py-2.5 px-3 text-[#6B7280]">{sub.submitted_date}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`text-[9px] px-2 py-0.5 rounded-none font-black uppercase border ${getStatusBadgeStyle(sub.status)}`}>
                            {sub.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Actions for Mentor */}
            <div className="bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#214C55]">Quick Actions</h3>
              <div className="flex flex-wrap gap-3">
                <Link to="/mentor/approvals" className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider">Review Approvals</Link>
                <Link to="/students" className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider">View Student Profiles</Link>
                <Link to="/leaderboard" className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider">Check Performance History</Link>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // ==========================================
  // 3. STUDENT DASHBOARD VIEW
  // ==========================================
  if (role === "student") {
    const defaultProfile = {
      name: user?.name || "Shahul",
      register_no: user?.registerNo || "22AD001",
      overall_score: 88.5,
      strongest_domain: "FullStack",
      weakest_domain: "Aptitude",
      projects: [],
      certifications: [],
      achievements: []
    };

    const activeProfile = studentProfile || defaultProfile;

    const hasCompetencyData = !!(activeProfile.domain_scores && Object.keys(activeProfile.domain_scores).length > 0 && Object.values(activeProfile.domain_scores).some(val => val > 0));

    // Convert student's domain scores for BarChart display
    const studentDomainScores = [
      { name: "DSA", score: activeProfile.domain_scores?.DSA || 0 },
      { name: "DBMS", score: activeProfile.domain_scores?.DBMS || 0 },
      { name: "FullStack", score: activeProfile.domain_scores?.FullStack || 0 },
      { name: "Aptitude", score: activeProfile.domain_scores?.Aptitude || 0 },
      { name: "Coding", score: activeProfile.domain_scores?.Coding || 0 },
      { name: "Academic", score: activeProfile.domain_scores?.Academic || 0 },
      { name: "Technical", score: activeProfile.domain_scores?.Technical || 0 }
    ];

    const approvedAchievementsCount = 
      (activeProfile.projects || []).filter(p => p.status === "Approved").length +
      (activeProfile.certifications || []).filter(c => c.status === "Approved").length +
      (activeProfile.achievements || []).filter(a => a.status === "Approved").length;

    const getStatusBadge = (status) => {
      switch (status) {
        case "Approved":
          return <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-green-50 text-green-700 border border-green-200">Verified</span>;
        case "Pending":
          return <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-amber-50 text-amber-700 border border-amber-250">Pending Review</span>;
        case "Rejected":
          return <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-red-50 text-red-700 border border-red-200">Rejected</span>;
        case "Correction Required":
          return <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-orange-50 text-orange-700 border border-orange-200">Correction Required</span>;
        default:
          return <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-slate-50 text-slate-700 border border-slate-200">{status}</span>;
      }
    };

    const handleProjectSubmit = async (e) => {
      e.preventDefault();
      try {
        if (editingId) {
          await studentSubmissionService.updateProject(activeProfile.register_no, {
            id: editingId,
            ...projectForm,
            file: projectFile
          });
          setSubmissionMessage("Project updated successfully.");
          setStudentProfile(prev => ({
            ...prev,
            projects: prev.projects.map(p => p.id === editingId ? {
              ...p,
              ...projectForm,
              tech_stack: Array.isArray(projectForm.tech_stack)
                ? projectForm.tech_stack
                : projectForm.tech_stack.split(",").map(s => s.trim()).filter(Boolean)
            } : p)
          }));
        } else {
          const res = await studentSubmissionService.submitProject({
            registerNo: activeProfile.register_no,
            ...projectForm,
            file: projectFile
          });
          setSubmissionMessage(res.message);
          setStudentProfile(prev => ({
            ...prev,
            projects: [...(prev.projects || []), res.project]
          }));
        }
        setProjectForm({
          title: "",
          description: "",
          tech_stack: "",
          github_link: "",
          live_link: "",
          project_type: "AI/ML"
        });
        setProjectFile(null);
        setActiveForm(null);
        setEditingId(null);
        setTimeout(() => setSubmissionMessage(""), 4000);
      } catch (err) {
        console.error(err);
      }
    };

    const handleCertSubmit = async (e) => {
      e.preventDefault();
      try {
        if (editingId) {
          await studentSubmissionService.updateCertification(activeProfile.register_no, {
            id: editingId,
            ...certForm,
            file: certFile
          });
          setSubmissionMessage("Certification updated successfully.");
          setStudentProfile(prev => ({
            ...prev,
            certifications: prev.certifications.map(c => c.id === editingId ? {
              ...c,
              ...certForm
            } : c)
          }));
        } else {
          const res = await studentSubmissionService.submitCertification({
            registerNo: activeProfile.register_no,
            ...certForm,
            file: certFile
          });
          setSubmissionMessage(res.message);
          setStudentProfile(prev => ({
            ...prev,
            certifications: [...(prev.certifications || []), res.certification]
          }));
        }
        setCertForm({
          title: "",
          issuer: "",
          credential_id: "",
          issue_date: "",
          expiry_date: "",
          verification_link: ""
        });
        setCertFile(null);
        setActiveForm(null);
        setEditingId(null);
        setTimeout(() => setSubmissionMessage(""), 4000);
      } catch (err) {
        console.error(err);
      }
    };

    const handleAchievementSubmit = async (e) => {
      e.preventDefault();
      try {
        if (editingId) {
          await studentSubmissionService.updateAchievement(activeProfile.register_no, {
            id: editingId,
            ...achievementForm,
            file: achievementFile
          });
          setSubmissionMessage("Achievement updated successfully.");
          setStudentProfile(prev => ({
            ...prev,
            achievements: prev.achievements.map(a => a.id === editingId ? {
              ...a,
              ...achievementForm
            } : a)
          }));
        } else {
          const res = await studentSubmissionService.submitAchievement({
            registerNo: activeProfile.register_no,
            ...achievementForm,
            file: achievementFile
          });
          setSubmissionMessage(res.message);
          setStudentProfile(prev => ({
            ...prev,
            achievements: [...(prev.achievements || []), res.achievement]
          }));
        }
        setAchievementForm({
          title: "",
          type: "Hackathon",
          description: "",
          event: "",
          date: "",
          proof_link: ""
        });
        setAchievementFile(null);
        setActiveForm(null);
        setEditingId(null);
        setTimeout(() => setSubmissionMessage(""), 4000);
      } catch (err) {
        console.error(err);
      }
    };

    const handleSaveCustomization = async (e) => {
      e.preventDefault();
      setCustomizationMessage("");
      try {
        if (user?.role === "student") {
          const payload = {
            hero: {
              welcomeText: customizationForm.hero.welcomeText,
              displayName: customizationForm.hero.displayName,
              headline: customizationForm.hero.headline,
              intro: customizationForm.hero.intro,
              avatarInitials: customizationForm.hero.avatarInitials,
              location: customizationForm.hero.location,
              cgpa: customizationForm.hero.cgpa,
              showCgpa: customizationForm.hero.showCgpa,
              showEmail: customizationForm.hero.showEmail,
              showPhone: customizationForm.hero.showPhone,
              showRegisterNo: customizationForm.hero.showRegisterNo,
              showLocation: customizationForm.hero.showLocation
            },
            skills: {
              technical: customizationForm.skillsStructured.technical.split(",").map(s => s.trim()).filter(Boolean),
              programming: customizationForm.skillsStructured.programming.split(",").map(s => s.trim()).filter(Boolean),
              frameworks: customizationForm.skillsStructured.frameworks.split(",").map(s => s.trim()).filter(Boolean),
              databases: customizationForm.skillsStructured.databases.split(",").map(s => s.trim()).filter(Boolean),
              aiMl: customizationForm.skillsStructured.aiMl.split(",").map(s => s.trim()).filter(Boolean),
              softSkills: customizationForm.skillsStructured.softSkills.split(",").map(s => s.trim()).filter(Boolean),
              areasOfInterest: customizationForm.skillsStructured.areasOfInterest.split(",").map(s => s.trim()).filter(Boolean)
            },
            links: {
              github: customizationForm.links.github,
              linkedin: customizationForm.links.linkedin,
              leetcode: customizationForm.links.leetcode,
              hackerrank: customizationForm.links.hackerrank,
              website: customizationForm.links.website,
              resume: customizationForm.links.resume
            },
            sections: customizationForm.sections,
            music: customizationForm.music
          };

          if (process.env.NODE_ENV === "development") {
            console.log("Saving portfolio customization payload", payload);
          }

          const res = await portfolioCustomizationService.saveStudentPortfolioCustomization(payload);
          if (res && res.success) {
            const currentRegisterNo = user?.register_no || user?.registerNo || activeProfile?.register_no || "22AD001";
            localStorage.setItem(`student360_portfolio_customization_${currentRegisterNo}`, JSON.stringify(payload));
            
            setCustomizationMessage(res.message || "Portfolio customization saved successfully");
            setStudentProfile(prev => ({
              ...prev,
              name: customizationForm.hero.displayName,
              headline: customizationForm.hero.headline,
              about_me: customizationForm.hero.intro,
              location: customizationForm.hero.location,
              cgpa: customizationForm.hero.cgpa ? parseFloat(customizationForm.hero.cgpa) : prev.cgpa
            }));
          } else {
            setCustomizationMessage(res?.message || "Failed to save portfolio customization.");
          }
        } else {
          const res = await portfolioCustomizationService.savePortfolioCustomization(activeProfile.register_no, {
            headline: customizationForm.headline,
            about_me: customizationForm.about_me,
            career_objective: customizationForm.career_objective,
            skills: customizationForm.skills.split(",").map(s => s.trim()).filter(Boolean),
            github_url: customizationForm.github_url,
            linkedin_url: customizationForm.linkedin_url,
            email: customizationForm.email,
            phone: customizationForm.phone,
            location: customizationForm.location,
            theme: customizationForm.theme,
            visibility: customizationForm.visibility
          });
          setCustomizationMessage(res.message);
          setStudentProfile(prev => ({
            ...prev,
            headline: customizationForm.headline,
            about_me: customizationForm.about_me,
            career_objective: customizationForm.career_objective,
            skills: customizationForm.skills.split(",").map(s => s.trim()).filter(Boolean),
            github_url: customizationForm.github_url,
            linkedin_url: customizationForm.linkedin_url,
            email: customizationForm.email,
            phone: customizationForm.phone,
            location: customizationForm.location,
            theme: customizationForm.theme,
            visibility: customizationForm.visibility
          }));
        }
        setTimeout(() => setCustomizationMessage(""), 4000);
      } catch (err) {
        console.error(err);
        setCustomizationMessage(err.response?.data?.detail || "Unable to update portfolio. Please retry.");
        setTimeout(() => setCustomizationMessage(""), 5000);
      }
    };

    const handleRemoveProject = (projId) => {
      try {
        studentSubmissionService.removeProject(activeProfile.register_no, projId);
        setStudentProfile(prev => ({
          ...prev,
          projects: prev.projects.filter(p => p.id !== projId)
        }));
        setSubmissionMessage("Project removed successfully.");
        setTimeout(() => setSubmissionMessage(""), 3000);
      } catch (err) {
        console.error(err);
      }
    };

    const handleRemoveCert = (certId) => {
      try {
        studentSubmissionService.removeCertification(activeProfile.register_no, certId);
        setStudentProfile(prev => ({
          ...prev,
          certifications: prev.certifications.filter(c => c.id !== certId)
        }));
        setSubmissionMessage("Certification removed successfully.");
        setTimeout(() => setSubmissionMessage(""), 3000);
      } catch (err) {
        console.error(err);
      }
    };

    const handleRemoveAchievement = (achId) => {
      try {
        studentSubmissionService.removeAchievement(activeProfile.register_no, achId);
        setStudentProfile(prev => ({
          ...prev,
          achievements: prev.achievements.filter(a => a.id !== achId)
        }));
        setSubmissionMessage("Achievement removed successfully.");
        setTimeout(() => setSubmissionMessage(""), 3000);
      } catch (err) {
        console.error(err);
      }
    };

    const startEditProject = (proj) => {
      setProjectForm({
        title: proj.title,
        description: proj.description,
        tech_stack: Array.isArray(proj.tech_stack) ? proj.tech_stack.join(", ") : proj.tech_stack || "",
        github_link: proj.github_link || "",
        live_link: proj.live_link || "",
        project_type: proj.project_type || "Other"
      });
      setEditingId(proj.id);
      setActiveForm("project");
    };

    const startEditCert = (cert) => {
      setCertForm({
        title: cert.title,
        issuer: cert.issuer || cert.organization || "",
        credential_id: cert.credential_id || "",
        issue_date: cert.issue_date,
        expiry_date: cert.expiry_date || "",
        verification_link: cert.verification_link || ""
      });
      setEditingId(cert.id);
      setActiveForm("certification");
    };

    const startEditAchievement = (ach) => {
      setAchievementForm({
        title: ach.title,
        type: ach.type || "Other",
        description: ach.description,
        event: ach.event || "",
        date: ach.date,
        proof_link: ach.proof_link || ""
      });
      setEditingId(ach.id);
      setActiveForm("achievement");
    };

    return (
      <div className="space-y-6 animate-fade-in text-[#111827]">
        {/* Alerts / Toast messaging */}
        {submissionMessage && (
          <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-none font-bold text-xs uppercase tracking-wider animate-pulse flex items-center justify-between z-40 relative">
            <span>✓ {submissionMessage}</span>
            <button onClick={() => setSubmissionMessage("")} className="text-[10px] font-black uppercase text-green-900">Dismiss</button>
          </div>
        )}
        {customizationMessage && (
          <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-none font-bold text-xs uppercase tracking-wider animate-pulse flex items-center justify-between z-40 relative">
            <span>✓ {customizationMessage}</span>
            <button onClick={() => setCustomizationMessage("")} className="text-[10px] font-black uppercase text-green-900">Dismiss</button>
          </div>
        )}

        {/* Section 1: Dashboard Home */}
        {studentSection === "dashboard" && (
          <>
            {/* KCE Official Banner */}
            <div className="bg-[#163941] p-6 rounded-none border border-[#D1D5DB] text-white shadow-none">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Student Competency Portal</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Karpagam College of Engineering Student Dashboard — Check your scoring history, manage verified projects, and view active portfolios.
              </p>
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard title="My Overall Score" value={safePercent(activeProfile?.overall_score ?? activeProfile?.overallScore, 1)} icon={GraduationCap} description="Cumulative scoring average" />
              <StatCard title="My Strongest Domain" value={activeProfile.strongest_domain} icon={Award} description="Highest skill proficiency" />
              <StatCard title="My Weakest Domain" value={activeProfile.weakest_domain} icon={AlertTriangle} description="Focus needed to improve" />
              <StatCard title="Approved Achievements" value={approvedAchievementsCount} icon={CheckCircle} description="Verified achievements log" />
              <StatCard title="Portfolio Status" value="Live" icon={ShieldCheck} description="Student360 Verified profile" />
            </div>

            {/* Chart and Performance Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Student Domain Scores chart */}
              <div className="lg:col-span-7 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none flex flex-col justify-between">
                <div className="mb-4 border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">My Competency Strengths</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Your proficiency rates across evaluation domains</p>
                </div>
                <div className="h-72 w-full mt-2">
                  {hasCompetencyData ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={studentDomainScores} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                        <XAxis dataKey="name" stroke="#6B7280" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis domain={[0, 100]} stroke="#6B7280" fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip cursor={{ fill: "#F7F7F7" }} contentStyle={{ background: "#163941", border: "1px solid #D1D5DB", color: "#fff", borderRadius: "0px" }} />
                        <Bar dataKey="score" fill="#214C55" radius={[0, 0, 0, 0]}>
                          {studentDomainScores.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#214C55" : "#C76F2B"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center bg-slate-50 border border-dashed border-[#D1D5DB] p-6 text-center animate-fade-in">
                      <Trophy className="w-9 h-9 text-[#6B7280]/70 mb-2.5" />
                      <p className="text-xs font-black uppercase text-[#214C55] tracking-wider">No Competency Data Logged</p>
                      <p className="text-[10px] text-[#6B7280] font-semibold mt-1 max-w-[280px]">Your performance scores have not been uploaded by faculty or mentors yet.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Student Assessment History Preview */}
              <div className="lg:col-span-5 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4 border-b border-[#E5E5E5] pb-3">
                    <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">My Recent Assessments</h3>
                  </div>

                  <div className="overflow-x-auto border border-[#D1D5DB] max-h-[290px] overflow-y-auto">
                    <table className="w-full text-left border-collapse bg-white">
                      <thead>
                        <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider sticky top-0">
                          <th className="py-2.5 px-3">Test</th>
                          <th className="py-2.5 px-3">Domain</th>
                          <th className="py-2.5 px-3 text-center">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                        {studentPerformance.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="py-8 text-center text-[#6B7280] font-bold uppercase tracking-wider">No evaluations logged.</td>
                          </tr>
                        ) : (
                          studentPerformance.slice(0, 5).map((log, idx) => (
                            <tr key={idx} className="hover:bg-[#F7F7F7] transition-colors">
                              <td className="py-3 px-3 text-[#214C55] font-black">{log.assessment_name}</td>
                              <td className="py-3 px-3"><DomainBadge domain={log.category} /></td>
                              <td className="py-3 px-3 text-center"><ScoreBadge score={log.percentage} /></td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions Panel */}
            <div className="bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#214C55]">Quick Actions</h3>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => navigate("/my-profile")} className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all">View Profile</button>
                <button onClick={() => navigate("/my-performance")} className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all">View Performance</button>
                <button onClick={() => navigate("/my-projects")} className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all">Manage Projects</button>
                <button onClick={() => navigate("/my-certifications")} className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all">Manage Certifications</button>
                <button onClick={() => navigate("/my-achievements")} className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all">Manage Achievements</button>
                <button onClick={() => navigate("/my-resume")} className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all">Manage Resume</button>
                <button onClick={() => navigate("/my-portfolio")} className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors">Customize Portfolio</button>
              </div>
            </div>
          </>
        )}

        {/* Section 2: Profile Summary & Edit Form */}
        {studentSection === "profile" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-[#6B7280]">Account Settings</span>
              <button
                onClick={() => navigate("/dashboard")}
                className="px-4 py-1.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all"
              >
                Back to Dashboard
              </button>
            </div>
            <MyProfileSection
              profileData={myProfileData}
              setProfileData={setMyProfileData}
              message={profileMessage}
              setMessage={setProfileMessage}
              user={user}
              updateUser={updateUser}
            />
          </div>
        )}

        {/* Section 2.5: Resume Management Section */}
        {studentSection === "resume" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-[#6B7280]">Resume Builder & Attachment Manager</span>
              <button
                onClick={() => navigate("/dashboard")}
                className="px-4 py-1.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all"
              >
                Back to Dashboard
              </button>
            </div>
            <MyResumeSection
              registerNo={activeProfile.register_no}
              resumeData={resumeData}
              setResumeData={setResumeData}
              message={resumeMessage}
              setMessage={setResumeMessage}
            />
          </div>
        )}

        {/* Section 3: Performance History */}
        {studentSection === "performance" && (
          <div className="bg-white p-6 border border-[#D1D5DB] rounded-none shadow-none space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
              <div>
                <h1 className="text-base font-extrabold uppercase tracking-wider text-[#214C55]">My Performance</h1>
                <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Comprehensive review of your domain-wise competencies and assessment logs.</p>
              </div>
              <button onClick={() => navigate("/dashboard")} className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all">Back to Dashboard</button>
            </div>

            {/* Performance KPI Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 bg-[#F7F7F7] p-5 border border-[#D1D5DB] text-xs font-bold">
              <div>
                <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Overall Score</span>
                <span className="text-lg font-black text-[#214C55]">{safePercent(activeProfile?.overall_score ?? activeProfile?.overallScore, 1)}</span>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Strongest Domain</span>
                <span className="block mt-1"><DomainBadge domain={activeProfile.strongest_domain} /></span>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Weakest Domain</span>
                <span className="block mt-1"><DomainBadge domain={activeProfile.weakest_domain} /></span>
              </div>
              <div>
                <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Evaluation Volume</span>
                <span className="text-lg font-black text-[#C76F2B]">{studentPerformance.length} Tests Logged</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Domain scores chart */}
              <div className="lg:col-span-6 bg-white p-5 border border-[#D1D5DB] shadow-none">
                <h3 className="text-xs font-extrabold text-[#214C55] uppercase tracking-wider border-b border-[#E5E5E5] pb-2 mb-4">Competency Strengths Chart</h3>
                <div className="h-64 w-full">
                  {hasCompetencyData ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={studentDomainScores} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                        <XAxis dataKey="name" stroke="#6B7280" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis domain={[0, 100]} stroke="#6B7280" fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={{ background: "#163941", border: "1px solid #D1D5DB", color: "#fff", borderRadius: "0px" }} />
                        <Bar dataKey="score" fill="#214C55" radius={[0, 0, 0, 0]}>
                          {studentDomainScores.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index % 2 === 0 ? "#214C55" : "#C76F2B"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center bg-slate-50 border border-dashed border-[#D1D5DB] p-6 text-center animate-fade-in">
                      <Trophy className="w-8 h-8 text-[#6B7280]/70 mb-2" />
                      <p className="text-xs font-black uppercase text-[#214C55] tracking-wider">No Competency Data Logged</p>
                      <p className="text-[10px] text-[#6B7280] font-semibold mt-1 max-w-[280px]">Your performance scores have not been uploaded by faculty or mentors yet.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Assessment history table */}
              <div className="lg:col-span-6 bg-white p-5 border border-[#D1D5DB] shadow-none flex flex-col justify-between">
                <div>
                  <h3 className="text-xs font-extrabold text-[#214C55] uppercase tracking-wider border-b border-[#E5E5E5] pb-2 mb-4">Complete Assessment History</h3>
                  <div className="overflow-x-auto border border-[#D1D5DB] max-h-[250px] overflow-y-auto">
                    <table className="w-full text-left border-collapse bg-white">
                      <thead>
                        <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider sticky top-0">
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Assessment Name</th>
                          <th className="py-2 px-3">Category</th>
                          <th className="py-2 px-3 text-center">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                        {studentPerformance.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-[#6B7280] font-bold uppercase tracking-wider">No evaluations logged.</td>
                          </tr>
                        ) : (
                          studentPerformance.map((log, idx) => (
                            <tr key={idx} className="hover:bg-[#F7F7F7] transition-colors">
                              <td className="py-2 px-3 text-slate-500 font-mono">{log.date}</td>
                              <td className="py-2 px-3 text-[#214C55] font-black">{log.assessment_name}</td>
                              <td className="py-2 px-3"><DomainBadge domain={log.category} /></td>
                              <td className="py-2 px-3 text-center text-[#C76F2B]">{log.score}/{log.max_marks} ({log.percentage}%)</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Section 4: Projects Management */}
        {studentSection === "projects" && (
          <div className="bg-white p-6 border border-[#D1D5DB] rounded-none shadow-none space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
              <div>
                <h1 className="text-base font-extrabold uppercase tracking-wider text-[#214C55]">My Projects</h1>
                <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Submit, track, and manage your project work for mentor verification.</p>
              </div>
              <button
                onClick={() => {
                  setEditingId(null);
                  setProjectForm({
                    title: "",
                    description: "",
                    tech_stack: "",
                    github_link: "",
                    live_link: "",
                    project_type: "AI/ML"
                  });
                  setActiveForm("project");
                }}
                className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Add Project
              </button>
            </div>

            {(!activeProfile.projects || activeProfile.projects.length === 0) ? (
              <div className="text-center py-16 border border-dashed border-[#D1D5DB] bg-[#F7F7F7]">
                <p className="text-xs text-[#6B7280] font-extrabold uppercase tracking-wider">No projects submitted yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeProfile.projects.map((proj, idx) => (
                  <div key={proj.id || idx} className="bg-[#F7F7F7] border border-[#D1D5DB] p-4 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between items-start">
                        <h4 className="text-xs font-black uppercase text-[#214C55]">{proj.title}</h4>
                        {getStatusBadge(proj.status)}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-600 leading-relaxed line-clamp-3">{proj.description}</p>
                      {proj.tech_stack && (
                        <div className="flex flex-wrap gap-1">
                          {(Array.isArray(proj.tech_stack) ? proj.tech_stack : proj.tech_stack.split(",")).map((t, i) => (
                            <span key={i} className="text-[9px] px-1 py-0.25 bg-[#E5E5E5] text-[#214C55] uppercase font-bold">{t.trim()}</span>
                          ))}
                        </div>
                      )}
                      <div className="text-[9px] text-[#6B7280] font-bold">
                        Type: <span className="text-[#214C55] uppercase">{proj.project_type || "Other"}</span>
                        {proj.submitted_date && ` | Submitted: ${proj.submitted_date}`}
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-[#E5E5E5] pt-3">
                      <div className="flex space-x-2">
                        {proj.github_link && (
                          <a href={proj.github_link} target="_blank" rel="noopener noreferrer" className="text-[10px] text-slate-500 hover:text-[#C76F2B] font-bold uppercase flex items-center space-x-0.5">
                            <span>GitHub</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                        {proj.live_link && (
                          <a href={proj.live_link} target="_blank" rel="noopener noreferrer" className="text-[10px] text-slate-500 hover:text-[#C76F2B] font-bold uppercase flex items-center space-x-0.5">
                            <span>Live</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setViewingItem({ type: "project", data: proj })}
                          className="px-2.5 py-1 text-[#214C55] bg-white border border-[#214C55] hover:bg-[#214C55] hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          View
                        </button>
                        <button
                          onClick={() => startEditProject(proj)}
                          className="px-2.5 py-1 text-[#C76F2B] bg-white border border-[#C76F2B] hover:bg-[#C76F2B] hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleRemoveProject(proj.id)}
                          className="px-2.5 py-1 text-red-600 bg-white border border-red-200 hover:bg-red-600 hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 5: Certifications Management */}
        {studentSection === "certifications" && (
          <div className="bg-white p-6 border border-[#D1D5DB] rounded-none shadow-none space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
              <div>
                <h1 className="text-base font-extrabold uppercase tracking-wider text-[#214C55]">My Certifications</h1>
                <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Submit certificates for mentor verification.</p>
              </div>
              <button
                onClick={() => {
                  setEditingId(null);
                  setCertForm({
                    title: "",
                    issuer: "",
                    credential_id: "",
                    issue_date: "",
                    expiry_date: "",
                    verification_link: ""
                  });
                  setActiveForm("certification");
                }}
                className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Add Certification
              </button>
            </div>

            {(!activeProfile.certifications || activeProfile.certifications.length === 0) ? (
              <div className="text-center py-16 border border-dashed border-[#D1D5DB] bg-[#F7F7F7]">
                <p className="text-xs text-[#6B7280] font-extrabold uppercase tracking-wider">No certifications submitted yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeProfile.certifications.map((c, idx) => (
                  <div key={c.id || idx} className="bg-[#F7F7F7] border border-[#D1D5DB] p-4 flex flex-col justify-between space-y-4">
                    <div className="space-y-2 text-xs font-bold">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-xs font-black uppercase text-[#214C55]">{c.title}</h4>
                          <span className="text-[9px] text-[#6B7280] block mt-0.5">Issuer: {c.issuer || c.organization}</span>
                        </div>
                        {getStatusBadge(c.status)}
                      </div>
                      
                      {c.credential_id && (
                        <p className="text-[9px] font-mono text-slate-500 uppercase">ID: {c.credential_id}</p>
                      )}

                      <div className="text-[9px] text-slate-500">
                        Issued: {c.issue_date} {c.expiry_date && ` | Expires: ${c.expiry_date}`}
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-[#E5E5E5] pt-3">
                      <div>
                        {c.verification_link && (
                          <a href={c.verification_link} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#C76F2B] hover:underline font-extrabold uppercase flex items-center space-x-0.5">
                            <span>Credentials Link</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setViewingItem({ type: "certification", data: c })}
                          className="px-2.5 py-1 text-[#214C55] bg-white border border-[#214C55] hover:bg-[#214C55] hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          View
                        </button>
                        <button
                          onClick={() => startEditCert(c)}
                          className="px-2.5 py-1 text-[#C76F2B] bg-white border border-[#C76F2B] hover:bg-[#C76F2B] hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleRemoveCert(c.id)}
                          className="px-2.5 py-1 text-red-600 bg-white border border-red-200 hover:bg-red-600 hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 6: Achievements Management */}
        {studentSection === "achievements" && (
          <div className="bg-white p-6 border border-[#D1D5DB] rounded-none shadow-none space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
              <div>
                <h1 className="text-base font-extrabold uppercase tracking-wider text-[#214C55]">My Achievements</h1>
                <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Submit achievements, awards, internships, and participation records for mentor verification.</p>
              </div>
              <button
                onClick={() => {
                  setEditingId(null);
                  setAchievementForm({
                    title: "",
                    type: "Hackathon",
                    description: "",
                    event: "",
                    date: "",
                    proof_link: ""
                  });
                  setActiveForm("achievement");
                }}
                className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                Add Achievement
              </button>
            </div>

            {(!activeProfile.achievements || activeProfile.achievements.length === 0) ? (
              <div className="text-center py-16 border border-dashed border-[#D1D5DB] bg-[#F7F7F7]">
                <p className="text-xs text-[#6B7280] font-extrabold uppercase tracking-wider">No achievements submitted yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeProfile.achievements.map((ach, idx) => (
                  <div key={ach.id || idx} className="bg-[#F7F7F7] border border-[#D1D5DB] p-4 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-xs font-black uppercase text-[#214C55]">{ach.title}</h4>
                          <span className="text-[9px] px-1 py-0.25 bg-[#214C55]/10 text-[#214C55] uppercase font-black tracking-wide rounded-none mt-0.5 inline-block">{ach.type}</span>
                        </div>
                        {getStatusBadge(ach.status)}
                      </div>
                      
                      <p className="text-[11px] font-semibold text-slate-600 leading-relaxed line-clamp-3">{ach.description}</p>
                      
                      <div className="text-[9px] text-[#6B7280] font-bold">
                        Event: <span className="text-[#214C55] uppercase">{ach.event}</span>
                        {ach.date && ` | Date: ${ach.date}`}
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-[#E5E5E5] pt-3">
                      <div>
                        {ach.proof_link && (
                          <a href={ach.proof_link} target="_blank" rel="noopener noreferrer" className="text-[10px] text-[#C76F2B] hover:underline font-extrabold uppercase flex items-center space-x-0.5">
                            <span>Proof Link</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setViewingItem({ type: "achievement", data: ach })}
                          className="px-2.5 py-1 text-[#214C55] bg-white border border-[#214C55] hover:bg-[#214C55] hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          View
                        </button>
                        <button
                          onClick={() => startEditAchievement(ach)}
                          className="px-2.5 py-1 text-[#C76F2B] bg-white border border-[#C76F2B] hover:bg-[#C76F2B] hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleRemoveAchievement(ach.id)}
                          className="px-2.5 py-1 text-red-600 bg-white border border-red-200 hover:bg-red-600 hover:text-white text-[10px] font-black uppercase tracking-wider transition-all"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 7: Portfolio Customization */}
        {studentSection === "portfolio-customization" && (
          <div className="bg-white p-6 border border-[#D1D5DB] rounded-none shadow-none space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4">
              <div>
                <h1 className="text-base font-extrabold uppercase tracking-wider text-[#214C55]">My Portfolio Customization</h1>
                <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Customize your public portfolio content and visibility.</p>
              </div>
              <div className="flex items-center space-x-2">
                <a
                  href={`/portfolio/${activeProfile.register_no || user?.register_no || user?.registerNo || user?.username || ""}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider transition-all flex items-center space-x-1"
                >
                  <span>View Public Portfolio</span>
                  <ExternalLink size={12} />
                </a>
                <button 
                  onClick={() => navigate("/dashboard")}
                  className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider transition-all"
                >
                  Back to Dashboard
                </button>
              </div>

            </div>

            {customizationMessage && (
              <div className={`p-3 text-xs font-bold text-center border ${
                customizationMessage.includes("success") || customizationMessage.includes("updated")
                  ? "bg-green-50 text-green-700 border-green-200" 
                  : "bg-red-50 text-red-700 border-red-200"
              }`}>
                {customizationMessage}
              </div>
            )}

            {user?.role === "student" ? (
              /* Student Customization Form */
              <form onSubmit={handleSaveCustomization} className="space-y-6 font-bold text-xs text-[#214C55]">
                {/* 1. Hero Details */}
                <div className="border border-[#D1D5DB] p-4 space-y-4">
                  <h3 className="text-xs font-black uppercase text-[#C76F2B] border-b border-[#E5E5E5] pb-2">1. Hero Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Welcome Tag Text</label>
                      <input
                        type="text"
                        value={customizationForm.hero.welcomeText}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          hero: { ...customizationForm.hero, welcomeText: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. WELCOME TO MY PORTFOLIO"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Display Name</label>
                      <input
                        type="text"
                        value={customizationForm.hero.displayName}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          hero: { ...customizationForm.hero, displayName: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. SUMANTRAJ B"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Main Headline</label>
                      <input
                        type="text"
                        value={customizationForm.hero.headline}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          hero: { ...customizationForm.hero, headline: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. AI & DS Student | Java Full Stack Developer"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Avatar Initials (e.g. SB)</label>
                      <input
                        type="text"
                        maxLength={3}
                        value={customizationForm.hero.avatarInitials}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          hero: { ...customizationForm.hero, avatarInitials: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white uppercase font-mono"
                        placeholder="e.g. SB"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Short Intro Paragraph</label>
                      <textarea
                        rows={3}
                        value={customizationForm.hero.intro}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          hero: { ...customizationForm.hero, intro: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white font-sans"
                        placeholder="Tell recruiters about yourself..."
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Location</label>
                      <input
                        type="text"
                        value={customizationForm.hero.location}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          hero: { ...customizationForm.hero, location: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. Coimbatore, Tamil Nadu"
                      />
                    </div>
                  </div>
                  {/* Privacy Toggles */}
                  <div className="border-t border-[#E5E5E5] pt-3 space-y-2">
                    <label className="block text-[10px] uppercase font-bold text-[#214C55] mb-1">Privacy & Toggles</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customizationForm.hero.showEmail}
                          onChange={(e) => setCustomizationForm({
                            ...customizationForm,
                            hero: { ...customizationForm.hero, showEmail: e.target.checked }
                          })}
                          className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                        />
                        <span>Show Email</span>
                      </label>
                      <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customizationForm.hero.showPhone}
                          onChange={(e) => setCustomizationForm({
                            ...customizationForm,
                            hero: { ...customizationForm.hero, showPhone: e.target.checked }
                          })}
                          className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                        />
                        <span>Show Phone</span>
                      </label>
                      <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customizationForm.hero.showRegisterNo}
                          onChange={(e) => setCustomizationForm({
                            ...customizationForm,
                            hero: { ...customizationForm.hero, showRegisterNo: e.target.checked }
                          })}
                          className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                        />
                        <span>Show Register No</span>
                      </label>
                      <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customizationForm.hero.showLocation}
                          onChange={(e) => setCustomizationForm({
                            ...customizationForm,
                            hero: { ...customizationForm.hero, showLocation: e.target.checked }
                          })}
                          className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                        />
                        <span>Show Location</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* 2. Academic Details */}
                <div className="border border-[#D1D5DB] p-4 space-y-4">
                  <h3 className="text-xs font-black uppercase text-[#C76F2B] border-b border-[#E5E5E5] pb-2">2. Academic Details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Custom CGPA (0.0 to 10.0)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="10"
                        value={customizationForm.hero.cgpa}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          hero: { ...customizationForm.hero, cgpa: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white font-mono"
                        placeholder="e.g. 8.75"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customizationForm.hero.showCgpa}
                          onChange={(e) => setCustomizationForm({
                            ...customizationForm,
                            hero: { ...customizationForm.hero, showCgpa: e.target.checked }
                          })}
                          className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                        />
                        <span>Show CGPA Badge in Portfolio</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* 3. Skills */}
                <div className="border border-[#D1D5DB] p-4 space-y-4">
                  <h3 className="text-xs font-black uppercase text-[#C76F2B] border-b border-[#E5E5E5] pb-2">3. Skills (comma-separated lists)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Programming Languages</label>
                      <input
                        type="text"
                        value={customizationForm.skillsStructured.programming}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          skillsStructured: { ...customizationForm.skillsStructured, programming: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. Java, Python, C++, SQL"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Frameworks & Tools</label>
                      <input
                        type="text"
                        value={customizationForm.skillsStructured.frameworks}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          skillsStructured: { ...customizationForm.skillsStructured, frameworks: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. React, FastAPI, Node.js, Git"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Database Skills</label>
                      <input
                        type="text"
                        value={customizationForm.skillsStructured.databases}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          skillsStructured: { ...customizationForm.skillsStructured, databases: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. PostgreSQL, MongoDB, Redis"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">AI/ML Skills</label>
                      <input
                        type="text"
                        value={customizationForm.skillsStructured.aiMl}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          skillsStructured: { ...customizationForm.skillsStructured, aiMl: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. PyTorch, TensorFlow, Scikit-Learn"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Technical & Core Skills</label>
                      <input
                        type="text"
                        value={customizationForm.skillsStructured.technical}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          skillsStructured: { ...customizationForm.skillsStructured, technical: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. Data Structures, Algorithms, OOPs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Soft Skills</label>
                      <input
                        type="text"
                        value={customizationForm.skillsStructured.softSkills}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          skillsStructured: { ...customizationForm.skillsStructured, softSkills: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. Communication, Problem Solving"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Areas of Interest</label>
                      <input
                        type="text"
                        value={customizationForm.skillsStructured.areasOfInterest}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          skillsStructured: { ...customizationForm.skillsStructured, areasOfInterest: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none bg-white"
                        placeholder="e.g. Cloud Computing, Cyber Security"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Links */}
                <div className="border border-[#D1D5DB] p-4 space-y-4">
                  <h3 className="text-xs font-black uppercase text-[#C76F2B] border-b border-[#E5E5E5] pb-2">4. Links (validated URLs starting with http:// or https://)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">GitHub URL</label>
                      <input
                        value={customizationForm.links.github}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          links: { ...customizationForm.links, github: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono bg-white"
                        placeholder="https://github.com/username"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">LinkedIn URL</label>
                      <input
                        value={customizationForm.links.linkedin}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          links: { ...customizationForm.links, linkedin: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono bg-white"
                        placeholder="https://linkedin.com/in/username"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">LeetCode URL</label>
                      <input
                        value={customizationForm.links.leetcode}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          links: { ...customizationForm.links, leetcode: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono bg-white"
                        placeholder="https://leetcode.com/username"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">HackerRank URL</label>
                      <input
                        value={customizationForm.links.hackerrank}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          links: { ...customizationForm.links, hackerrank: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono bg-white"
                        placeholder="https://hackerrank.com/username"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Personal Website</label>
                      <input
                        value={customizationForm.links.website}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          links: { ...customizationForm.links, website: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono bg-white"
                        placeholder="https://mywebsite.com"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Resume Doc URL</label>
                      <input
                        value={customizationForm.links.resume}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          links: { ...customizationForm.links, resume: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono bg-white"
                        placeholder="https://drive.google.com/... (optional)"
                      />
                    </div>
                  </div>
                </div>

                {/* 5. Section Visibility & Custom Titles */}
                <div className="border border-[#D1D5DB] p-4 space-y-4">
                  <h3 className="text-xs font-black uppercase text-[#C76F2B] border-b border-[#E5E5E5] pb-2">5. Portfolio Sections Settings</h3>
                  <div className="space-y-4">
                    {Object.keys(customizationForm.sections).map((secKey) => {
                      const sec = customizationForm.sections[secKey];
                      return (
                        <div key={secKey} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-2">
                          <label className="flex items-center space-x-2 font-bold cursor-pointer text-[#214C55] min-w-[160px]">
                            <input
                              type="checkbox"
                              checked={sec.visible}
                              onChange={(e) => {
                                const newSections = { ...customizationForm.sections };
                                newSections[secKey] = { ...newSections[secKey], visible: e.target.checked };
                                setCustomizationForm({ ...customizationForm, sections: newSections });
                              }}
                              className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                            />
                            <span className="capitalize">{secKey} Section</span>
                          </label>
                          <div className="flex-1 w-full max-w-sm flex items-center space-x-2">
                            <span className="text-[10px] font-bold text-[#6B7280] uppercase">Title:</span>
                            <input
                              type="text"
                              value={sec.title}
                              onChange={(e) => {
                                const newSections = { ...customizationForm.sections };
                                newSections[secKey] = { ...newSections[secKey], title: e.target.value };
                                setCustomizationForm({ ...customizationForm, sections: newSections });
                              }}
                              className="flex-1 border border-[#D1D5DB] p-1.5 text-xs bg-white font-bold focus:outline-[#C76F2B]"
                              placeholder={`Title for ${secKey}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6. Music Card */}
                <div className="border border-[#D1D5DB] p-4 space-y-4">
                  <h3 className="text-xs font-black uppercase text-[#C76F2B] border-b border-[#E5E5E5] pb-2">6. Music Player Settings</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex items-end pb-2">
                      <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={customizationForm.music.visible}
                          onChange={(e) => setCustomizationForm({
                            ...customizationForm,
                            music: { ...customizationForm.music, visible: e.target.checked }
                          })}
                          className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                        />
                        <span>Enable Music Card in Portfolio</span>
                      </label>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Song Title</label>
                      <input
                        type="text"
                        disabled={!customizationForm.music.visible}
                        value={customizationForm.music.title}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          music: { ...customizationForm.music, title: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white disabled:opacity-50"
                        placeholder="e.g. Starboy"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-[#214C55]">Artist Name</label>
                      <input
                        type="text"
                        disabled={!customizationForm.music.visible}
                        value={customizationForm.music.artist}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          music: { ...customizationForm.music, artist: e.target.value }
                        })}
                        className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white disabled:opacity-50"
                        placeholder="e.g. The Weeknd"
                      />
                    </div>
                  </div>
                </div>

                {/* Form buttons */}
                <div className="flex gap-3 pt-4 border-t border-[#E5E5E5]">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase transition-colors rounded-none cursor-pointer"
                  >
                    Save Portfolio Settings
                  </button>
                  <Link
                    to={`/portfolio/${activeProfile.register_no}`}
                    className="px-6 py-2.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all rounded-none block text-center"
                  >
                    Preview Portfolio
                  </Link>
                </div>
              </form>
            ) : (
              /* Legacy Customization Form for Non-Students */
              <form onSubmit={handleSaveCustomization} className="space-y-6 font-bold">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#214C55]">Portfolio Headline</label>
                    <input
                      required
                      value={customizationForm.headline}
                      onChange={(e) => setCustomizationForm({ ...customizationForm, headline: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none"
                      placeholder="e.g. AI & DS Student | Full Stack Developer"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#214C55]">Skills (comma-separated)</label>
                    <input
                      required
                      value={customizationForm.skills}
                      onChange={(e) => setCustomizationForm({ ...customizationForm, skills: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none"
                      placeholder="e.g. React, Node.js, Python, PostgreSQL"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">About Me</label>
                  <textarea
                    required
                    rows={4}
                    value={customizationForm.about_me}
                    onChange={(e) => setCustomizationForm({ ...customizationForm, about_me: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-sans"
                    placeholder="Tell visitors about your background, projects, and programming goals..."
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Career Objective</label>
                  <textarea
                    required
                    rows={3}
                    value={customizationForm.career_objective}
                    onChange={(e) => setCustomizationForm({ ...customizationForm, career_objective: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-sans"
                    placeholder="Describe your near-term professional goals and what you hope to contribute..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#214C55]">GitHub URL</label>
                    <input
                      value={customizationForm.github_url}
                      onChange={(e) => setCustomizationForm({ ...customizationForm, github_url: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono"
                      placeholder="https://github.com/username"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#214C55]">LinkedIn URL</label>
                    <input
                      value={customizationForm.linkedin_url}
                      onChange={(e) => setCustomizationForm({ ...customizationForm, linkedin_url: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono"
                      placeholder="https://linkedin.com/in/username"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#214C55]">Email Address</label>
                    <input
                      required
                      type="email"
                      value={customizationForm.email}
                      onChange={(e) => setCustomizationForm({ ...customizationForm, email: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono"
                      placeholder="name@college.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#214C55]">Phone Number</label>
                    <input
                      value={customizationForm.phone}
                      onChange={(e) => setCustomizationForm({ ...customizationForm, phone: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none font-mono"
                      placeholder="+91 9876543210"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#214C55]">Location</label>
                    <input
                      value={customizationForm.location}
                      onChange={(e) => setCustomizationForm({ ...customizationForm, location: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs font-semibold focus:outline-[#C76F2B] rounded-none"
                      placeholder="Coimbatore, Tamil Nadu"
                    />
                  </div>
                </div>

                {/* Visibility checklist */}
                <div className="space-y-2 border-t border-[#E5E5E5] pt-4">
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Section Visibility Settings</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-1">
                    <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizationForm.visibility.showProjects}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          visibility: { ...customizationForm.visibility, showProjects: e.target.checked }
                        })}
                        className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                      />
                      <span>Show Projects</span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizationForm.visibility.showCertifications}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          visibility: { ...customizationForm.visibility, showCertifications: e.target.checked }
                        })}
                        className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                      />
                      <span>Show Certifications</span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizationForm.visibility.showAchievements}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          visibility: { ...customizationForm.visibility, showAchievements: e.target.checked }
                        })}
                        className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                      />
                      <span>Show Achievements</span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizationForm.visibility.showAcademicHighlights}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          visibility: { ...customizationForm.visibility, showAcademicHighlights: e.target.checked }
                        })}
                        className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                      />
                      <span>Show Academic Metrics</span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customizationForm.visibility.showContactLinks}
                        onChange={(e) => setCustomizationForm({
                          ...customizationForm,
                          visibility: { ...customizationForm.visibility, showContactLinks: e.target.checked }
                        })}
                        className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                      />
                      <span>Show Contact Links</span>
                    </label>
                  </div>
                </div>

                {/* Resume Settings inside Portfolio Customization */}
                <div className="bg-slate-50 border border-[#D1D5DB] p-4 space-y-3">
                  <h4 className="text-[10px] uppercase font-bold text-[#214C55] tracking-wide border-b border-[#D1D5DB] pb-1.5 font-sans">Resume Integration Settings</h4>
                  
                  <label className="flex items-center space-x-2 text-xs font-bold text-[#214C55] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!customizationForm.visibility?.showResume}
                      onChange={(e) => setCustomizationForm({
                        ...customizationForm,
                        visibility: { ...customizationForm.visibility, showResume: e.target.checked }
                      })}
                      className="rounded-none border-[#D1D5DB] text-[#C76F2B] focus:ring-0 focus:outline-[#C76F2B] w-4 h-4"
                    />
                    <span>Show Resume in Portfolio</span>
                  </label>

                  {resumeData?.fileName ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold pt-1">
                      <div className="sm:col-span-2">
                        <span className="block text-[9px] uppercase font-bold text-[#6B7280]">Active Resume File</span>
                        <span className="block text-slate-700 font-bold mt-1 text-[11px] truncate">{resumeData.fileName}</span>
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-[#214C55]">Resume Section Title</label>
                        <input
                          type="text"
                          value={customizationForm.resumeSectionTitle || ""}
                          onChange={(e) => setCustomizationForm({ ...customizationForm, resumeSectionTitle: e.target.value })}
                          className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white font-bold"
                          placeholder="e.g. My Resume"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-[#214C55]">Resume Button Label</label>
                        <input
                          type="text"
                          value={customizationForm.resumeButtonLabel || ""}
                          onChange={(e) => setCustomizationForm({ ...customizationForm, resumeButtonLabel: e.target.value })}
                          className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] bg-white font-bold"
                          placeholder="e.g. View Resume"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-orange-600 font-bold uppercase tracking-wider bg-orange-50 p-2 border border-orange-200">
                      Upload resume from My Resume section first.
                    </p>
                  )}
                </div>

                {/* Form buttons */}
                <div className="flex gap-3 pt-4 border-t border-[#E5E5E5]">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase transition-colors rounded-none cursor-pointer"
                  >
                    Save Customization
                  </button>
                  <Link
                    to={`/portfolio/${activeProfile.register_no}`}
                    className="px-6 py-2.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all rounded-none block text-center"
                  >
                    Preview Portfolio
                  </Link>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Modal forms for project, cert, achievements */}
        {activeForm === "project" && (
          <div className="fixed inset-0 bg-[#111827]/60 flex items-center justify-center z-50 animate-fade-in p-4">
            <div className="bg-white border border-[#D1D5DB] rounded-none p-6 max-w-md w-full shadow-2xl space-y-4">
              <div className="border-b border-[#E5E5E5] pb-2">
                <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">{editingId ? "Edit Project" : "Add Project"}</h3>
                <p className="text-[10px] text-[#6B7280] font-bold">Submit technical project for review.</p>
              </div>
              <form onSubmit={handleProjectSubmit} className="space-y-3 font-semibold text-xs text-[#214C55]">
                <div>
                  <label className="block text-[10px] uppercase font-bold">Project Title</label>
                  <input
                    required
                    value={projectForm.title}
                    onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold">Description</label>
                  <textarea
                    required
                    rows={2}
                    value={projectForm.description}
                    onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-sans bg-white font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Tech Stack (comma-separated)</label>
                    <input
                      required
                      value={projectForm.tech_stack}
                      onChange={(e) => setProjectForm({ ...projectForm, tech_stack: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold"
                      placeholder="React, Node.js"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Project Type</label>
                    <select
                      value={projectForm.project_type}
                      onChange={(e) => setProjectForm({ ...projectForm, project_type: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold cursor-pointer"
                    >
                      <option value="AI/ML">AI/ML</option>
                      <option value="Full Stack">Full Stack</option>
                      <option value="Data Science">Data Science</option>
                      <option value="Web Development">Web Development</option>
                      <option value="Mobile App">Mobile App</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold">GitHub Link</label>
                    <input
                      required
                      type="url"
                      value={projectForm.github_link}
                      onChange={(e) => setProjectForm({ ...projectForm, github_link: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                      placeholder="https://github.com/..."
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Live Demo Link</label>
                    <input
                      required
                      type="url"
                      value={projectForm.live_link}
                      onChange={(e) => setProjectForm({ ...projectForm, live_link: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                      placeholder="https://..."
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Upload Proof / Project File (optional)</label>
                  <input
                    key={projectFile ? projectFile.name : "empty"}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setProjectFile(e.target.files[0] || null)}
                    className="w-full mt-1 border border-[#D1D5DB] p-1 text-xs focus:outline-[#C76F2B] rounded-none bg-slate-50 font-bold"
                  />
                </div>

                {projectFile && (
                  <div className="p-2 bg-slate-50 border border-[#D1D5DB] flex items-center gap-3 animate-fade-in">
                    {projectFile.type.startsWith("image/") ? (
                      <img
                        src={URL.createObjectURL(projectFile)}
                        alt="Preview"
                        className="w-10 h-10 object-cover border border-[#D1D5DB]"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 flex-shrink-0">
                        <FileText size={18} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-left">
                      <p className="text-[10px] font-black text-[#214C55] truncate leading-tight">{projectFile.name}</p>
                      <p className="text-[9px] text-[#6B7280] font-semibold mt-0.5">{formatFileSize(projectFile.size)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProjectFile(null)}
                      className="p-1 text-[9px] font-bold uppercase tracking-wider text-rose-600 bg-transparent hover:bg-rose-50 border border-rose-200 rounded-none cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="flex gap-2 pt-3 justify-end">
                  <button
                    type="button"
                    onClick={() => { setActiveForm(null); setEditingId(null); }}
                    className="px-4 py-2 border border-[#D1D5DB] text-slate-700 text-[10px] font-bold uppercase rounded-none hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-[10px] font-bold uppercase rounded-none transition-colors cursor-pointer"
                  >
                    {editingId ? "Save Changes" : "Submit Project"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeForm === "certification" && (
          <div className="fixed inset-0 bg-[#111827]/60 flex items-center justify-center z-50 animate-fade-in p-4">
            <div className="bg-white border border-[#D1D5DB] rounded-none p-6 max-w-md w-full shadow-2xl space-y-4">
              <div className="border-b border-[#E5E5E5] pb-2">
                <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">{editingId ? "Edit Certification" : "Add Certification"}</h3>
                <p className="text-[10px] text-[#6B7280] font-bold">Submit course credential / certificate proof.</p>
              </div>
              <form onSubmit={handleCertSubmit} className="space-y-3 font-semibold text-xs text-[#214C55]">
                <div>
                  <label className="block text-[10px] uppercase font-bold">Certification Title</label>
                  <input
                    required
                    value={certForm.title}
                    onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Issuing Organization</label>
                    <input
                      required
                      value={certForm.issuer}
                      onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold"
                      placeholder="e.g. AWS, Coursera"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Credential / Certificate ID</label>
                    <input
                      required
                      value={certForm.credential_id}
                      onChange={(e) => setCertForm({ ...certForm, credential_id: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Issue Date</label>
                    <input
                      required
                      type="date"
                      value={certForm.issue_date}
                      onChange={(e) => setCertForm({ ...certForm, issue_date: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Expiry Date (optional)</label>
                    <input
                      type="date"
                      value={certForm.expiry_date}
                      onChange={(e) => setCertForm({ ...certForm, expiry_date: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold">Certificate / Verification Link</label>
                  <input
                    required
                    type="url"
                    value={certForm.verification_link}
                    onChange={(e) => setCertForm({ ...certForm, verification_link: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Upload Proof (optional)</label>
                  <input
                    key={certFile ? certFile.name : "empty"}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setCertFile(e.target.files[0] || null)}
                    className="w-full mt-1 border border-[#D1D5DB] p-1 text-xs focus:outline-[#C76F2B] rounded-none bg-slate-50 font-bold"
                  />
                </div>

                {certFile && (
                  <div className="p-2 bg-slate-50 border border-[#D1D5DB] flex items-center gap-3 animate-fade-in">
                    {certFile.type.startsWith("image/") ? (
                      <img
                        src={URL.createObjectURL(certFile)}
                        alt="Preview"
                        className="w-10 h-10 object-cover border border-[#D1D5DB]"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 flex-shrink-0">
                        <FileText size={18} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-left">
                      <p className="text-[10px] font-black text-[#214C55] truncate leading-tight">{certFile.name}</p>
                      <p className="text-[9px] text-[#6B7280] font-semibold mt-0.5">{formatFileSize(certFile.size)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCertFile(null)}
                      className="p-1 text-[9px] font-bold uppercase tracking-wider text-rose-600 bg-transparent hover:bg-rose-50 border border-rose-200 rounded-none cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="flex gap-2 pt-3 justify-end">
                  <button
                    type="button"
                    onClick={() => { setActiveForm(null); setEditingId(null); }}
                    className="px-4 py-2 border border-[#D1D5DB] text-slate-700 text-[10px] font-bold uppercase rounded-none hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-[10px] font-bold uppercase rounded-none transition-colors cursor-pointer"
                  >
                    {editingId ? "Save Changes" : "Submit Certification"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeForm === "achievement" && (
          <div className="fixed inset-0 bg-[#111827]/60 flex items-center justify-center z-50 animate-fade-in p-4">
            <div className="bg-white border border-[#D1D5DB] rounded-none p-6 max-w-md w-full shadow-2xl space-y-4">
              <div className="border-b border-[#E5E5E5] pb-2">
                <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">{editingId ? "Edit Achievement" : "Add Achievement"}</h3>
                <p className="text-[10px] text-[#6B7280] font-bold">Submit honors, hackathons, or co-curricular achievements.</p>
              </div>
              <form onSubmit={handleAchievementSubmit} className="space-y-3 font-semibold text-xs text-[#214C55]">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Achievement Title</label>
                    <input
                      required
                      value={achievementForm.title}
                      onChange={(e) => setAchievementForm({ ...achievementForm, title: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Achievement Type</label>
                    <select
                      value={achievementForm.type}
                      onChange={(e) => setAchievementForm({ ...achievementForm, type: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold cursor-pointer"
                    >
                      <option value="Hackathon">Hackathon</option>
                      <option value="Paper Presentation">Paper Presentation</option>
                      <option value="Competition">Competition</option>
                      <option value="Internship">Internship</option>
                      <option value="Workshop">Workshop</option>
                      <option value="Award">Award</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold">Description</label>
                  <textarea
                    required
                    rows={2}
                    value={achievementForm.description}
                    onChange={(e) => setAchievementForm({ ...achievementForm, description: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-sans bg-white font-bold"
                    placeholder="Summarize the accomplishment, scope, and results..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Event / Organization</label>
                    <input
                      required
                      value={achievementForm.event}
                      onChange={(e) => setAchievementForm({ ...achievementForm, event: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none bg-white font-bold"
                      placeholder="e.g. Ministry of Education"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold">Date</label>
                    <input
                      required
                      type="date"
                      value={achievementForm.date}
                      onChange={(e) => setAchievementForm({ ...achievementForm, date: e.target.value })}
                      className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold">Proof URL / Link</label>
                  <input
                    required
                    type="url"
                    value={achievementForm.proof_link}
                    onChange={(e) => setAchievementForm({ ...achievementForm, proof_link: e.target.value })}
                    className="w-full mt-1 border border-[#D1D5DB] p-2 text-xs focus:outline-[#C76F2B] rounded-none font-mono bg-white font-bold"
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-[#214C55]">Upload Proof (optional)</label>
                  <input
                    key={achievementFile ? achievementFile.name : "empty"}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setAchievementFile(e.target.files[0] || null)}
                    className="w-full mt-1 border border-[#D1D5DB] p-1 text-xs focus:outline-[#C76F2B] rounded-none bg-slate-50 font-bold"
                  />
                </div>

                {achievementFile && (
                  <div className="p-2 bg-slate-50 border border-[#D1D5DB] flex items-center gap-3 animate-fade-in">
                    {achievementFile.type.startsWith("image/") ? (
                      <img
                        src={URL.createObjectURL(achievementFile)}
                        alt="Preview"
                        className="w-10 h-10 object-cover border border-[#D1D5DB]"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 flex-shrink-0">
                        <FileText size={18} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-left">
                      <p className="text-[10px] font-black text-[#214C55] truncate leading-tight">{achievementFile.name}</p>
                      <p className="text-[9px] text-[#6B7280] font-semibold mt-0.5">{formatFileSize(achievementFile.size)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAchievementFile(null)}
                      className="p-1 text-[9px] font-bold uppercase tracking-wider text-rose-600 bg-transparent hover:bg-rose-50 border border-rose-200 rounded-none cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="flex gap-2 pt-3 justify-end">
                  <button
                    type="button"
                    onClick={() => { setActiveForm(null); setEditingId(null); }}
                    className="px-4 py-2 border border-[#D1D5DB] text-slate-700 text-[10px] font-bold uppercase rounded-none hover:bg-slate-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-[10px] font-bold uppercase rounded-none transition-colors cursor-pointer"
                  >
                    {editingId ? "Save Changes" : "Submit Achievement"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: View Details popup */}
        {viewingItem && (
          <div className="fixed inset-0 bg-[#111827]/60 flex items-center justify-center z-50 animate-fade-in p-4">
            <div className="bg-white border border-[#D1D5DB] rounded-none p-6 max-w-md w-full shadow-2xl space-y-4">
              <div className="border-b border-[#E5E5E5] pb-2 flex justify-between items-start">
                <div>
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">
                    View Submitted {viewingItem.type}
                  </h3>
                  <p className="text-[10px] text-[#6B7280] font-bold">Submission Details & Review Status</p>
                </div>
                <button
                  onClick={() => setViewingItem(null)}
                  className="text-xs text-slate-400 hover:text-slate-600 font-extrabold uppercase p-1"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs text-[#111827] font-bold">
                <div>
                  <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Title</span>
                  <span className="font-extrabold text-[#214C55] text-sm uppercase">{viewingItem.data.title}</span>
                </div>

                {viewingItem.type === "project" && (
                  <>
                    <div>
                      <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Description</span>
                      <p className="font-semibold text-slate-700 leading-relaxed font-sans">{viewingItem.data.description}</p>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Tech Stack</span>
                      <span className="font-bold text-slate-800">{Array.isArray(viewingItem.data.tech_stack) ? viewingItem.data.tech_stack.join(", ") : viewingItem.data.tech_stack}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      {viewingItem.data.github_link && (
                        <a href={viewingItem.data.github_link} target="_blank" rel="noopener noreferrer" className="flex items-center space-x-1 text-[#C76F2B] font-extrabold hover:underline">
                          <span>GitHub Repository</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {viewingItem.data.live_link && (
                        <a href={viewingItem.data.live_link} target="_blank" rel="noopener noreferrer" className="flex items-center space-x-1 text-[#C76F2B] font-extrabold hover:underline">
                          <span>Live Demo</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </>
                )}

                {viewingItem.type === "certification" && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Issuer</span>
                        <span className="font-bold">{viewingItem.data.issuer || viewingItem.data.organization}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Credential ID</span>
                        <span className="font-mono">{viewingItem.data.credential_id || "N/A"}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Issue Date</span>
                        <span>{viewingItem.data.issue_date}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Expiry Date</span>
                        <span>{viewingItem.data.expiry_date || "Does not expire"}</span>
                      </div>
                    </div>
                    {viewingItem.data.verification_link && (
                      <a href={viewingItem.data.verification_link} target="_blank" rel="noopener noreferrer" className="flex items-center space-x-1 text-[#C76F2B] font-extrabold hover:underline mt-2">
                        <span>Verification Link</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </>
                )}

                {viewingItem.type === "achievement" && (
                  <>
                    <div>
                      <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Type</span>
                      <span className="font-bold text-[#214C55] uppercase">{viewingItem.data.type}</span>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Description</span>
                      <p className="font-semibold text-slate-700 leading-relaxed font-sans">{viewingItem.data.description}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Event / Organization</span>
                        <span className="font-bold">{viewingItem.data.event}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-[#6B7280] font-extrabold">Achievement Date</span>
                        <span>{viewingItem.data.date}</span>
                      </div>
                    </div>
                    {viewingItem.data.proof_link && (
                      <a href={viewingItem.data.proof_link} target="_blank" rel="noopener noreferrer" className="flex items-center space-x-1 text-[#C76F2B] font-extrabold hover:underline mt-2">
                        <span>Proof / Certificate Link</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </>
                )}

                <div className="bg-[#F7F7F7] p-2.5 border border-[#D1D5DB] flex justify-between items-center mt-3">
                  <span className="text-[9px] uppercase font-extrabold text-[#6B7280]">Verification Status</span>
                  {getStatusBadge(viewingItem.data.status)}
                </div>
              </div>

              <div className="pt-2 border-t border-[#E5E5E5] flex justify-end">
                <button
                  onClick={() => setViewingItem(null)}
                  className="px-4 py-2 bg-[#214C55] text-white text-[10px] font-bold uppercase rounded-none hover:bg-[#163941] transition-colors cursor-pointer"
                >
                  Close Detail
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Helper to switch section and sync sidebar highlight
  const handleSectionSwitch = (section) => {
    if (section === "manage-users") {
      setAdminSection("dashboard");
      return;
    }
    setAdminSection(section);
    if (section === "manage-students") {
      loadAdminStudents();
    }
    window.dispatchEvent(
      new CustomEvent("admin-sidebar-action", {
        detail: section
      })
    );
  };

  // ==========================================
  // 4. ADMIN DASHBOARD VIEW
  // ==========================================
  if (role === "admin") {
    return (
      <div className="space-y-6 animate-fade-in text-[#111827]">
        {/* Render views based on adminSection state */}
        {adminSection === "dashboard" && (
          <>
            {/* KCE Official Banner */}
            <div className="bg-[#163941] p-6 rounded-none border border-[#D1D5DB] text-white shadow-none">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">System Admin Dashboard</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Karpagam College of Engineering Student Intelligence Portal — System administration, verify active accounts, manage database imports, and inspect activity logs.
              </p>
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard title="Total Students" value={totalStudents} icon={Users} description="Registered student accounts" />
              <StatCard title="Total Faculty" value={totalFacultyCount} icon={GraduationCap} description="Registered faculty roles" />
              <StatCard title="Total Mentors" value={totalMentorsCount} icon={CheckSquare} description="Assigned mentors" />
              <StatCard 
                title="Total Uploaded Scores" 
                value={uploadedScoresCount} 
                icon={Upload} 
                description="Assessment sheets processed" 
                onIconClick={() => navigate("/admin/upload-scores")}
              />
              <StatCard title="System Status" value="Online" icon={Settings} description="Database connection live" trend="Active" trendType="positive" />
            </div>

            {/* Admin Sections */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Class / Department Overview */}
              <div className="lg:col-span-7 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Department Analytics Overview</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Aggregated enrollment and average metric indexes by department</p>
                </div>
                
                <div className="overflow-x-auto border border-[#D1D5DB]">
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Department</th>
                        <th className="py-2.5 px-3 text-center">Enrollment</th>
                        <th className="py-2.5 px-3 text-center">Score Avg</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Artificial Intelligence & Data Science</td>
                        <td className="py-2.5 px-3 text-center">45</td>
                        <td className="py-2.5 px-3 text-center">88.5%</td>
                      </tr>
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Information Technology</td>
                        <td className="py-2.5 px-3 text-center">60</td>
                        <td className="py-2.5 px-3 text-center">82.1%</td>
                      </tr>
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Computer Science & Engineering</td>
                        <td className="py-2.5 px-3 text-center">120</td>
                        <td className="py-2.5 px-3 text-center">84.6%</td>
                      </tr>
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Electronics & Communication Engineering</td>
                        <td className="py-2.5 px-3 text-center">90</td>
                        <td className="py-2.5 px-3 text-center">78.9%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Activity Logs */}
              <div className="lg:col-span-5 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Recent Activity Logs</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Recent system transactions and audit trails</p>
                </div>
                
                <div className="space-y-3 font-semibold text-xs text-[#6B7280]">
                  <div className="p-2.5 bg-[#F7F7F7] border border-[#D1D5DB] rounded-none">
                    <span className="text-[9px] text-[#C76F2B] font-extrabold block">TRANS_8371 — TODAY</span>
                    <p className="text-[#111827] mt-0.5">Faculty Ramanujam generated placement recommendations report.</p>
                  </div>
                  <div className="p-2.5 bg-[#F7F7F7] border border-[#D1D5DB] rounded-none">
                    <span className="text-[9px] text-[#C76F2B] font-extrabold block">TRANS_8370 — TODAY</span>
                    <p className="text-[#111827] mt-0.5">Dr. Monisha R verified achievement credentials for Student Shahul.</p>
                  </div>
                  <div className="p-2.5 bg-[#F7F7F7] border border-[#D1D5DB] rounded-none">
                    <span className="text-[9px] text-[#C76F2B] font-extrabold block">TRANS_8369 — YESTERDAY</span>
                    <p className="text-[#111827] mt-0.5">Excel Ingestion Engine compiled assessment score uploads.</p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {adminSection === "manage-students" && (
          <div className="space-y-6">
            <div className="bg-[#163941] p-6 rounded-none text-white border border-[#D1D5DB]">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Manage Students</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Add, edit, remove, and manage student records.
              </p>
            </div>

            <div className="bg-white p-6 border border-[#D1D5DB] rounded-none space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-[#E5E5E5]">
                <h3 className="text-xs font-extrabold text-[#214C55] uppercase tracking-wider">Students Directory</h3>
                <div className="flex space-x-2">
                  <button 
                    onClick={() => setActiveModal('addStudent')} 
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <UserPlus size={14} />
                    Add Student
                  </button>
                  <button 
                    onClick={() => setActiveModal('removeStudentBulk')} 
                    className="px-4 py-2 bg-[#163941] hover:bg-[#214C55] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <UserMinus size={14} />
                    Remove Student Bulk
                  </button>
                  <button 
                    onClick={() => { setBulkUploadType("students"); setIsBulkUploadOpen(true); }}
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <Upload size={14} />
                    Upload Excel
                  </button>
                  <button 
                    onClick={() => handleDownloadTemplate("students")}
                    className="px-4 py-2 bg-white border border-[#C76F2B] text-[#C76F2B] hover:bg-[#C76F2B] hover:text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    Download Template
                  </button>
                </div>
              </div>

              {/* Search Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAdminStudentsSearch(adminStudentsSearchInput);
                  setAdminStudentsPage(1);
                }}
                className="flex items-center gap-2 max-w-md pb-2"
              >
                <input
                  type="text"
                  placeholder="Search students by register no, name, or email..."
                  value={adminStudentsSearchInput}
                  onChange={(e) => setStudentsSearchInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs font-bold text-[#111827] bg-white border border-[#D1D5DB] focus:outline-none focus:border-[#C76F2B]"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#163941] hover:bg-[#214C55] text-white text-xs font-bold uppercase transition-colors rounded-none cursor-pointer"
                >
                  Search
                </button>
                {adminStudentsSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudentsSearchInput("");
                      setAdminStudentsSearch("");
                      setAdminStudentsPage(1);
                    }}
                    className="px-3 py-1.5 border border-[#D1D5DB] text-xs font-bold uppercase hover:bg-slate-50 rounded-none text-slate-600 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </form>

              <div className="overflow-x-auto border border-[#D1D5DB]">
                {adminStudentsLoading ? (
                  <div className="p-8 text-center text-xs font-bold text-slate-500 space-y-2">
                    <div>Loading students from server...</div>
                    {showStudentsWakeup && (
                      <div className="text-[11px] text-[#C76F2B] font-semibold animate-pulse">
                        Server is waking up, please wait...
                      </div>
                    )}
                  </div>
                ) : adminStudentsError ? (
                  <div className="p-8 text-center text-xs font-bold text-red-600">
                    {adminStudentsError}
                  </div>
                ) : adminStudents.length === 0 ? (
                  <div className="p-8 text-center text-xs font-bold text-slate-500">
                    No students found.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-3 px-4">Register No</th>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4 text-center">Year</th>
                        <th className="py-3 px-4 text-center">Section</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      {adminStudents.map((s) => {
                        const displayStatus = s.status || (s.is_active ? "Active" : "Inactive");
                        return (
                          <tr key={s.id} className="hover:bg-[#F7F7F7] transition-colors">
                            <td className="py-2.5 px-4 text-[#C76F2B]">{s.register_no}</td>
                            <td className="py-2.5 px-4 text-[#214C55]">{s.name}</td>
                            <td className="py-2.5 px-4 font-semibold text-slate-600">{s.department}</td>
                            <td className="py-2.5 px-4 text-center">{s.year}</td>
                            <td className="py-2.5 px-4 text-center">{s.section}</td>
                            <td className="py-2.5 px-4 text-center">
                              <span className={`px-2 py-0.5 text-[9px] font-black uppercase border ${
                                displayStatus === "Inactive" 
                                  ? "bg-red-50 text-red-700 border-red-200" 
                                  : "bg-green-50 text-green-700 border-green-200"
                              }`}>
                                {displayStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <div className="flex justify-center space-x-1.5">
                                <button 
                                  onClick={() => { setSelectedItem(s); setActiveModal('viewStudent'); }} 
                                  title="View Details"
                                  className="p-1 text-[#214C55] hover:bg-[#214C55]/10 border border-[#214C55]/20 flex items-center justify-center cursor-pointer"
                                >
                                  <Eye size={13} />
                                </button>
                                <button 
                                  onClick={() => { setSelectedItem(s); setActiveModal('editStudent'); }} 
                                  title="Edit Student"
                                  className="p-1 text-[#C76F2B] hover:bg-[#C76F2B]/10 border border-[#C76F2B]/20 flex items-center justify-center cursor-pointer"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button 
                                  onClick={() => handleAdminResetPassword(s)} 
                                  title="Reset Password"
                                  className="p-1 text-slate-700 hover:bg-slate-100 border border-slate-300 flex items-center justify-center cursor-pointer animate-fade-in"
                                >
                                  <KeyRound size={13} />
                                </button>
                                <button 
                                  onClick={() => handleAdminImpersonateStudent(s)} 
                                  title="Login as Student"
                                  className="p-1 text-[#C76F2B] hover:bg-[#C76F2B]/10 border border-[#C76F2B]/20 flex items-center justify-center cursor-pointer animate-fade-in"
                                >
                                  <LogIn size={13} />
                                </button>
                                <button 
                                  onClick={() => { setSelectedItem(s); setActiveModal('confirmRemoveStudent'); }} 
                                  title="Remove Student"
                                  className="p-1 text-red-650 hover:bg-red-50 border border-red-205 flex items-center justify-center animate-fade-in cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Controls */}
              {!adminStudentsLoading && !adminStudentsError && adminStudents.length > 0 && (
                <div className="flex justify-between items-center pt-4 border-t border-[#E5E5E5] text-xs font-bold text-[#214C55]">
                  <div>
                    Showing {adminStudents.length > 0 ? (adminStudentsPage - 1) * adminStudentsLimit + 1 : 0} to{" "}
                    {Math.min(adminStudentsPage * adminStudentsLimit, adminStudentsTotal)} of {adminStudentsTotal} students
                  </div>
                  <div className="flex space-x-2">
                    <button
                      disabled={adminStudentsPage <= 1}
                      onClick={() => setAdminStudentsPage(prev => Math.max(1, prev - 1))}
                      className="px-3 py-1.5 border border-[#D1D5DB] bg-white hover:bg-[#F7F7F7] disabled:opacity-50 disabled:cursor-not-allowed text-[#214C55] rounded-none cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      disabled={adminStudentsPage * adminStudentsLimit >= adminStudentsTotal}
                      onClick={() => setAdminStudentsPage(prev => prev + 1)}
                      className="px-3 py-1.5 border border-[#D1D5DB] bg-white hover:bg-[#F7F7F7] disabled:opacity-50 disabled:cursor-not-allowed text-[#214C55] rounded-none cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {adminSection === "manage-faculty" && (
          <div className="space-y-6">
            <div className="bg-[#163941] p-6 rounded-none text-white border border-[#D1D5DB]">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Manage Faculty</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Add, edit, remove, and manage faculty accounts.
              </p>
            </div>

            <div className="bg-white p-6 border border-[#D1D5DB] rounded-none space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-[#E5E5E5]">
                <h3 className="text-xs font-extrabold text-[#214C55] uppercase tracking-wider">Faculty Directory</h3>
                <div className="flex space-x-2">
                  <button 
                    onClick={() => setActiveModal('addFaculty')} 
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <UserPlus size={14} />
                    Add Faculty
                  </button>
                  <button 
                    onClick={() => setActiveModal('removeFacultyBulk')} 
                    className="px-4 py-2 bg-[#163941] hover:bg-[#214C55] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <UserMinus size={14} />
                    Remove Faculty Bulk
                  </button>
                  <button 
                    onClick={() => { setBulkUploadType("faculty"); setIsBulkUploadOpen(true); }}
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <Upload size={14} />
                    Upload Excel
                  </button>
                  <button 
                    onClick={() => handleDownloadTemplate("faculty")}
                    className="px-4 py-2 bg-white border border-[#C76F2B] text-[#C76F2B] hover:bg-[#C76F2B] hover:text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    Download Template
                  </button>
                </div>
              </div>

              {/* Search Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setFacultiesSearch(facultiesSearchInput);
                  setFacultiesPage(1);
                }}
                className="flex items-center gap-2 max-w-md pb-2"
              >
                <input
                  type="text"
                  placeholder="Search faculty by name, department, or email..."
                  value={facultiesSearchInput}
                  onChange={(e) => setFacultiesSearchInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs font-bold text-[#111827] bg-white border border-[#D1D5DB] focus:outline-none focus:border-[#C76F2B]"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#163941] hover:bg-[#214C55] text-white text-xs font-bold uppercase transition-colors rounded-none cursor-pointer"
                >
                  Search
                </button>
                {facultiesSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setFacultiesSearchInput("");
                      setFacultiesSearch("");
                      setFacultiesPage(1);
                    }}
                    className="px-3 py-1.5 border border-[#D1D5DB] text-xs font-bold uppercase hover:bg-slate-50 rounded-none text-slate-600 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </form>

              <div className="overflow-x-auto border border-[#D1D5DB]">
                {facultiesLoading ? (
                  <div className="p-8 text-center text-xs font-bold text-slate-500 space-y-2">
                    <div>Loading faculty from server...</div>
                    {showFacultyWakeup && (
                      <div className="text-[11px] text-[#C76F2B] font-semibold animate-pulse">
                        Server is waking up, please wait...
                      </div>
                    )}
                  </div>
                ) : facultiesError ? (
                  <div className="p-8 text-center text-xs font-bold text-red-600">
                    {facultiesError}
                  </div>
                ) : faculties.length === 0 ? (
                  <div className="p-8 text-center text-xs font-bold text-slate-500">
                    No faculty found.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      {faculties.map((f) => (
                        <tr key={f.id} className="hover:bg-[#F7F7F7] transition-colors">
                          <td className="py-2.5 px-4 text-[#214C55]">{f.name}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-600">{f.email}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-600">{f.department}</td>
                          <td className="py-2.5 px-4 uppercase text-[10px] text-[#C76F2B] font-extrabold">{f.role}</td>
                          <td className="py-2.5 px-4 text-center">
                            <span className={`px-2 py-0.5 text-[9px] font-black uppercase border ${
                              f.status === "Inactive" 
                                ? "bg-red-50 text-red-700 border-red-200" 
                                : "bg-green-50 text-green-700 border-green-200"
                            }`}>
                              {f.status || "Active"}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <div className="flex justify-center space-x-1.5">
                              <button 
                                onClick={() => { setSelectedItem(f); setActiveModal('viewFaculty'); }} 
                                title="View Details"
                                className="p-1 text-[#214C55] hover:bg-[#214C55]/10 border border-[#214C55]/20 flex items-center justify-center animate-fade-in cursor-pointer"
                              >
                                <Eye size={13} />
                              </button>
                              <button 
                                onClick={() => { setSelectedItem(f); setActiveModal('editFaculty'); }} 
                                title="Edit Faculty"
                                className="p-1 text-[#C76F2B] hover:bg-[#C76F2B]/10 border border-[#C76F2B]/20 flex items-center justify-center cursor-pointer"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button 
                                onClick={() => { setSelectedItem(f); setActiveModal('confirmRemoveFaculty'); }} 
                                title="Remove Faculty"
                                className="p-1 text-red-650 hover:bg-red-50 border border-red-200 flex items-center justify-center animate-fade-in cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Controls */}
              {!facultiesLoading && !facultiesError && faculties.length > 0 && (
                <div className="flex justify-between items-center pt-4 border-t border-[#E5E5E5] text-xs font-bold text-[#214C55]">
                  <div>
                    Showing {faculties.length > 0 ? (facultiesPage - 1) * facultiesLimit + 1 : 0} to{" "}
                    {Math.min(facultiesPage * facultiesLimit, facultiesTotal)} of {facultiesTotal} faculty
                  </div>
                  <div className="flex space-x-2">
                    <button
                      disabled={facultiesPage <= 1}
                      onClick={() => setFacultiesPage(prev => Math.max(1, prev - 1))}
                      className="px-3 py-1.5 border border-[#D1D5DB] bg-white hover:bg-[#F7F7F7] disabled:opacity-50 disabled:cursor-not-allowed text-[#214C55] rounded-none cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      disabled={facultiesPage * facultiesLimit >= facultiesTotal}
                      onClick={() => setFacultiesPage(prev => prev + 1)}
                      className="px-3 py-1.5 border border-[#D1D5DB] bg-white hover:bg-[#F7F7F7] disabled:opacity-50 disabled:cursor-not-allowed text-[#214C55] rounded-none cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {adminSection === "manage-mentors" && (
          <div className="space-y-6">
            <div className="bg-[#163941] p-6 rounded-none text-white border border-[#D1D5DB]">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Manage Mentors</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Manage class mentors and placement mentors.
              </p>
            </div>

            <div className="bg-white p-6 border border-[#D1D5DB] rounded-none space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-[#E5E5E5]">
                <h3 className="text-xs font-extrabold text-[#214C55] uppercase tracking-wider">Mentors Directory</h3>
                <div className="flex space-x-2">
                  <button 
                    onClick={() => setActiveModal('addMentor')} 
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <UserPlus size={14} />
                    Add Mentor
                  </button>
                  <button 
                    onClick={() => setActiveModal('removeMentorBulk')} 
                    className="px-4 py-2 bg-[#163941] hover:bg-[#214C55] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <UserMinus size={14} />
                    Remove Mentor Bulk
                  </button>
                  <button 
                    onClick={() => { setBulkUploadType("mentors"); setIsBulkUploadOpen(true); }}
                    className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    <Upload size={14} />
                    Upload Excel
                  </button>
                  <button 
                    onClick={() => handleDownloadTemplate("mentors")}
                    className="px-4 py-2 bg-white border border-[#C76F2B] text-[#C76F2B] hover:bg-[#C76F2B] hover:text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors rounded-none"
                  >
                    Download Template
                  </button>
                </div>
              </div>

              {/* Search Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setMentorsSearch(mentorsSearchInput);
                  setMentorsPage(1);
                }}
                className="flex items-center gap-2 max-w-md pb-2"
              >
                <input
                  type="text"
                  placeholder="Search mentors by name, department, or email..."
                  value={mentorsSearchInput}
                  onChange={(e) => setMentorsSearchInput(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs font-bold text-[#111827] bg-white border border-[#D1D5DB] focus:outline-none focus:border-[#C76F2B]"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#163941] hover:bg-[#214C55] text-white text-xs font-bold uppercase transition-colors rounded-none cursor-pointer"
                >
                  Search
                </button>
                {mentorsSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMentorsSearchInput("");
                      setMentorsSearch("");
                      setMentorsPage(1);
                    }}
                    className="px-3 py-1.5 border border-[#D1D5DB] text-xs font-bold uppercase hover:bg-slate-50 rounded-none text-slate-600 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </form>

              <div className="overflow-x-auto border border-[#D1D5DB]">
                {mentorsLoading ? (
                  <div className="p-8 text-center text-xs font-bold text-slate-500 space-y-2">
                    <div>Loading mentors from server...</div>
                    {showMentorsWakeup && (
                      <div className="text-[11px] text-[#C76F2B] font-semibold animate-pulse">
                        Server is waking up, please wait...
                      </div>
                    )}
                  </div>
                ) : mentorsError ? (
                  <div className="p-8 text-center text-xs font-bold text-red-600">
                    {mentorsError}
                  </div>
                ) : mentors.length === 0 ? (
                  <div className="p-8 text-center text-xs font-bold text-slate-500">
                    No mentors found.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Mentor Type</th>
                        <th className="py-3 px-4">Assigned Class</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      {mentors.map((m) => (
                        <tr key={m.id} className="hover:bg-[#F7F7F7] transition-colors">
                          <td className="py-2.5 px-4 text-[#214C55]">{m.name}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-600">{m.email}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-600">{m.department}</td>
                          <td className="py-2.5 px-4">{m.mentorType || "Class Mentor"}</td>
                          <td className="py-2.5 px-4 font-black text-[#C76F2B]">{m.assignedClass || "None"}</td>
                          <td className="py-2.5 px-4 text-center">
                            <span className={`px-2 py-0.5 text-[9px] font-black uppercase border ${
                              m.status === "Inactive" 
                                ? "bg-red-50 text-red-700 border-red-200" 
                                : "bg-green-50 text-green-700 border-green-200"
                            }`}>
                              {m.status || "Active"}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <div className="flex justify-center space-x-1.5">
                              <button 
                                onClick={() => { setSelectedItem(m); setActiveModal('viewMentor'); }} 
                                title="View Details"
                                className="p-1 text-[#214C55] hover:bg-[#214C55]/10 border border-[#214C55]/20 flex items-center justify-center animate-fade-in cursor-pointer"
                              >
                                <Eye size={13} />
                              </button>
                              <button 
                                onClick={() => { setSelectedItem(m); setActiveModal('editMentor'); }} 
                                title="Edit Mentor"
                                className="p-1 text-[#C76F2B] hover:bg-[#C76F2B]/10 border border-[#C76F2B]/20 flex items-center justify-center cursor-pointer"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button 
                                onClick={() => { setSelectedItem(m); setActiveModal('confirmRemoveMentor'); }} 
                                title="Remove Mentor"
                                className="p-1 text-red-650 hover:bg-red-50 border border-red-200 flex items-center justify-center animate-fade-in cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Controls */}
              {!mentorsLoading && !mentorsError && mentors.length > 0 && (
                <div className="flex justify-between items-center pt-4 border-t border-[#E5E5E5] text-xs font-bold text-[#214C55]">
                  <div>
                    Showing {mentors.length > 0 ? (mentorsPage - 1) * mentorsLimit + 1 : 0} to{" "}
                    {Math.min(mentorsPage * mentorsLimit, mentorsTotal)} of {mentorsTotal} mentors
                  </div>
                  <div className="flex space-x-2">
                    <button
                      disabled={mentorsPage <= 1}
                      onClick={() => setMentorsPage(prev => Math.max(1, prev - 1))}
                      className="px-3 py-1.5 border border-[#D1D5DB] bg-white hover:bg-[#F7F7F7] disabled:opacity-50 disabled:cursor-not-allowed text-[#214C55] rounded-none cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      disabled={mentorsPage * mentorsLimit >= mentorsTotal}
                      onClick={() => setMentorsPage(prev => prev + 1)}
                      className="px-3 py-1.5 border border-[#D1D5DB] bg-white hover:bg-[#F7F7F7] disabled:opacity-50 disabled:cursor-not-allowed text-[#214C55] rounded-none cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {adminSection === "assign-mentor" && (
          <div className="space-y-6">
            <div className="bg-[#163941] p-6 rounded-none text-white border border-[#D1D5DB]">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Assign Mentor</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Assign mentors to a class or selected students.
              </p>
            </div>

            <div className="bg-white p-6 border border-[#D1D5DB] rounded-none max-w-xl">
              <AssignMentorInlineForm mentors={mentors} onAssign={handleAssignMentor} />
            </div>
          </div>
        )}



        {adminSection === "system-overview" && (
          <div className="space-y-6">
            <div className="bg-[#163941] p-6 rounded-none text-white border border-[#D1D5DB]">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">System Overview</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                View institution-wide Student360 usage and system status.
              </p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard title="Total Students" value={totalStudents} icon={Users} description="Registered student accounts" />
              <StatCard title="Total Faculty" value="8" icon={GraduationCap} description="Registered faculty roles" />
              <StatCard title="Total Mentors" value="12" icon={CheckSquare} description="Assigned mentors" />
              <StatCard 
                title="Total Uploaded Scores" 
                value={uploadedScoresCount} 
                icon={Upload} 
                description="Assessment sheets processed" 
                onIconClick={() => navigate("/admin/upload-scores")}
              />
              <StatCard title="System Status" value="Online" icon={Settings} description="Database connection live" trend="Active" trendType="positive" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Department Analytics Overview</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Aggregated enrollment and average metric indexes by department</p>
                </div>
                
                <div className="overflow-x-auto border border-[#D1D5DB]">
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Department</th>
                        <th className="py-2.5 px-3 text-center">Enrollment</th>
                        <th className="py-2.5 px-3 text-center">Score Avg</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Artificial Intelligence & Data Science</td>
                        <td className="py-2.5 px-3 text-center">45</td>
                        <td className="py-2.5 px-3 text-center">88.5%</td>
                      </tr>
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Information Technology</td>
                        <td className="py-2.5 px-3 text-center">60</td>
                        <td className="py-2.5 px-3 text-center">82.1%</td>
                      </tr>
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Computer Science & Engineering</td>
                        <td className="py-2.5 px-3 text-center">120</td>
                        <td className="py-2.5 px-3 text-center">84.6%</td>
                      </tr>
                      <tr className="hover:bg-[#F7F7F7] transition-colors">
                        <td className="py-2.5 px-3 text-[#214C55]">Electronics & Communication Engineering</td>
                        <td className="py-2.5 px-3 text-center">90</td>
                        <td className="py-2.5 px-3 text-center">78.9%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Recent Activity Logs</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Recent system transactions and audit trails</p>
                </div>
                
                <div className="space-y-3 font-semibold text-xs text-[#6B7280]">
                  <div className="p-2.5 bg-[#F7F7F7] border border-[#D1D5DB] rounded-none">
                    <span className="text-[9px] text-[#C76F2B] font-extrabold block">TRANS_8371 — TODAY</span>
                    <p className="text-[#111827] mt-0.5">Faculty Ramanujam generated placement recommendations report.</p>
                  </div>
                  <div className="p-2.5 bg-[#F7F7F7] border border-[#D1D5DB] rounded-none">
                    <span className="text-[9px] text-[#C76F2B] font-extrabold block">TRANS_8370 — TODAY</span>
                    <p className="text-[#111827] mt-0.5">Dr. Monisha R verified achievement credentials for Student Shahul.</p>
                  </div>
                  <div className="p-2.5 bg-[#F7F7F7] border border-[#D1D5DB] rounded-none">
                    <span className="text-[9px] text-[#C76F2B] font-extrabold block">TRANS_8369 — YESTERDAY</span>
                    <p className="text-[#111827] mt-0.5">Excel Ingestion Engine compiled assessment score uploads.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {adminSection === "password-reset-logs" && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-[#163941] p-6 rounded-none text-white border border-[#D1D5DB]">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Password Reset & Access Logs</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Review audit trails for password resets, verification attempts, and student impersonation events.
              </p>
            </div>

            <div className="bg-white p-6 border border-[#D1D5DB] rounded-none space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-[#E5E5E5]">
                <h3 className="text-xs font-extrabold text-[#214C55] uppercase tracking-wider">Audit Transaction Log</h3>
                <button 
                  onClick={fetchAuditLogs} 
                  disabled={auditLogsLoading}
                  className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {auditLogsLoading ? "Refreshing..." : "Refresh Logs"}
                </button>
              </div>

              {auditLogsLoading ? (
                <div className="p-8 text-center text-xs font-bold text-slate-500">
                  Loading transaction logs from database...
                </div>
              ) : auditLogsError ? (
                <div className="p-8 text-center text-xs font-bold text-rose-600">
                  {auditLogsError}
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="p-8 text-center text-xs font-bold text-slate-500">
                  No log entries recorded.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#D1D5DB]">
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-2.5 px-4">Timestamp</th>
                        <th className="py-2.5 px-4">Event Type</th>
                        <th className="py-2.5 px-4">Target User</th>
                        <th className="py-2.5 px-4">Performed By</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      {auditLogs.map((log) => {
                        const dateFormatted = new Date(log.created_at).toLocaleString();
                        let eventBadgeColor = "bg-slate-100 text-slate-800 border-slate-200";
                        if (log.action === "impersonation_started") {
                          eventBadgeColor = "bg-amber-50 text-amber-800 border-amber-200";
                        } else if (log.action.includes("success")) {
                          eventBadgeColor = "bg-green-50 text-green-800 border-green-200";
                        } else if (log.action.includes("failure")) {
                          eventBadgeColor = "bg-rose-50 text-rose-800 border-rose-200";
                        }

                        return (
                          <tr key={log.id} className="hover:bg-[#F7F7F7] transition-colors">
                            <td className="py-2.5 px-4 text-slate-500 font-semibold">{dateFormatted}</td>
                            <td className="py-2.5 px-4">
                              <span className={`px-2 py-0.5 text-[9px] font-black uppercase border ${eventBadgeColor}`}>
                                {log.action.replace("_", " ")}
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              {log.register_no ? (
                                <span className="text-[#C76F2B] font-extrabold">{log.register_no}</span>
                              ) : log.email ? (
                                <span className="text-[#214C55] font-semibold">{log.email}</span>
                              ) : (
                                <span className="text-slate-400 font-normal">N/A</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-600">
                              {log.admin_id ? `Admin (ID: ${log.admin_id})` : "User / System"}
                            </td>
                            <td className="py-2.5 px-4">
                              <span className={`px-1.5 py-0.5 text-[9px] font-black uppercase ${
                                log.status === "success" ? "text-green-700 bg-green-50 border border-green-100" : "text-rose-700 bg-rose-50 border border-rose-100"
                              }`}>
                                {log.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-650 max-w-xs truncate" title={log.message}>
                              {log.message}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {adminSection === "profile" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-[#6B7280]">Account Settings</span>
              <button
                onClick={() => navigate("/dashboard")}
                className="px-4 py-1.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all"
              >
                Back to Dashboard
              </button>
            </div>
            <MyProfileSection
              profileData={myProfileData}
              setProfileData={setMyProfileData}
              message={profileMessage}
              setMessage={setProfileMessage}
              user={user}
              updateUser={updateUser}
            />
          </div>
        )}

        {/* Overlay forms and confirmations */}
        <AddStudentModal
          isOpen={activeModal === 'addStudent'}
          onClose={() => setActiveModal(null)}
          onSave={handleAddStudent}
        />
        <ViewStudentModal
          isOpen={activeModal === 'viewStudent'}
          onClose={() => setActiveModal(null)}
          student={selectedItem}
          onEditClick={(student) => { setSelectedItem(student); setActiveModal('editStudent'); }}
        />
        <EditStudentModal
          isOpen={activeModal === 'editStudent'}
          onClose={() => setActiveModal(null)}
          student={selectedItem}
          onSave={handleEditStudent}
        />
        <ConfirmRemoveStudentModal
          isOpen={activeModal === 'confirmRemoveStudent'}
          onClose={() => setActiveModal(null)}
          student={selectedItem}
          onRemove={handleRemoveStudent}
        />
        <RemoveStudentModal
          isOpen={activeModal === 'removeStudentBulk'}
          onClose={() => setActiveModal(null)}
          onRemove={handleRemoveStudent}
        />

        {/* Faculty Overlay Modals */}
        <AddFacultyModal
          isOpen={activeModal === 'addFaculty'}
          onClose={() => setActiveModal(null)}
          onSave={handleAddFaculty}
        />
        <ViewFacultyModal
          isOpen={activeModal === 'viewFaculty'}
          onClose={() => setActiveModal(null)}
          faculty={selectedItem}
          onEditClick={(fac) => { setSelectedItem(fac); setActiveModal('editFaculty'); }}
        />
        <EditFacultyModal
          isOpen={activeModal === 'editFaculty'}
          onClose={() => setActiveModal(null)}
          faculty={selectedItem}
          onSave={handleEditFaculty}
        />
        <ConfirmRemoveFacultyModal
          isOpen={activeModal === 'confirmRemoveFaculty'}
          onClose={() => setActiveModal(null)}
          faculty={selectedItem}
          onRemove={handleRemoveFaculty}
        />
        <RemoveFacultyModal
          isOpen={activeModal === 'removeFacultyBulk'}
          onClose={() => setActiveModal(null)}
          onRemove={handleRemoveFaculty}
        />

        {/* Mentor Overlay Modals */}
        <AddMentorModal
          isOpen={activeModal === 'addMentor'}
          onClose={() => setActiveModal(null)}
          onSave={handleAddMentor}
        />
        <ViewMentorModal
          isOpen={activeModal === 'viewMentor'}
          onClose={() => setActiveModal(null)}
          mentor={selectedItem}
          onEditClick={(men) => { setSelectedItem(men); setActiveModal('editMentor'); }}
        />
        <EditMentorModal
          isOpen={activeModal === 'editMentor'}
          onClose={() => setActiveModal(null)}
          mentor={selectedItem}
          onSave={handleEditMentor}
        />
        <ConfirmRemoveMentorModal
          isOpen={activeModal === 'confirmRemoveMentor'}
          onClose={() => setActiveModal(null)}
          mentor={selectedItem}
          onRemove={handleRemoveMentor}
        />
        <RemoveMentorModal
          isOpen={activeModal === 'removeMentorBulk'}
          onClose={() => setActiveModal(null)}
          onRemove={handleRemoveMentor}
        />

        {/* Users Overlay Modals */}
        <ViewUserModal
          isOpen={activeModal === 'viewUser'}
          onClose={() => setActiveModal(null)}
          user={selectedItem}
        />
        <EditUserModal
          isOpen={activeModal === 'editUser'}
          onClose={() => setActiveModal(null)}
          user={selectedItem}
          onSave={handleEditUser}
        />
        <ConfirmRemoveUserModal
          isOpen={activeModal === 'confirmRemoveUser'}
          onClose={() => setActiveModal(null)}
          user={selectedItem}
          onRemove={handleRemoveUser}
        />
        <BulkUploadModal
          isOpen={isBulkUploadOpen}
          onClose={() => setIsBulkUploadOpen(false)}
          type={bulkUploadType}
          onUploadSuccess={async () => {
            if (bulkUploadType === "students") {
              const updated = await studentService.getAllStudents();
              setStudents(updated);
              loadAdminStudents();
            } else if (bulkUploadType === "faculty") {
              const updated = await adminUploadService.getFacultyList();
              setFaculties(updated);
            } else if (bulkUploadType === "mentors") {
              const updated = await adminUploadService.getMentorsList();
              setMentors(updated);
            }
          }}
        />

        {tempPasswordModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[1000] p-4 animate-fade-in">
            <div className="bg-white border border-[#D1D5DB] w-full max-w-md shadow-2xl rounded-none overflow-hidden animate-scale-up">
              <div className="bg-[#C76F2B] text-white px-5 py-3 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
                  <KeyRound size={16} /> Temporary Password Generated
                </h3>
                <button 
                  onClick={() => setTempPasswordModalOpen(false)}
                  className="text-white hover:text-slate-100 bg-transparent border-none text-base font-bold cursor-pointer"
                >
                  &times;
                </button>
              </div>
              <div className="p-6 space-y-4 text-xs font-semibold text-slate-700">
                <div className="bg-amber-50 border border-amber-200 p-3.5 text-amber-800 text-xs font-semibold leading-relaxed">
                  <strong>IMPORTANT SECURITY NOTE:</strong> This password is shown exactly once. It has been hashed with bcrypt and saved to the database. Make sure to copy this password now.
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-extrabold text-[#214C55] tracking-wider block">Student Name</span>
                  <span className="text-sm font-black text-slate-800 block">{resetStudentName}</span>
                </div>
                <div className="space-y-2">
                  <span className="text-[10px] uppercase font-extrabold text-[#214C55] tracking-wider block">Temporary Password</span>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      readOnly 
                      value={tempPasswordValue}
                      className="flex-1 bg-slate-100 border border-[#D1D5DB] px-3 py-2 text-sm font-mono font-bold text-center text-[#C76F2B] select-all focus:outline-none"
                    />
                    <button 
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(tempPasswordValue);
                        alert("Temporary password copied to clipboard.");
                      }}
                      className="px-4 bg-[#214C55] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#163941] cursor-pointer rounded-none transition-colors"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
              <div className="bg-slate-50 px-5 py-3 border-t border-[#E5E5E5] flex justify-end">
                <button 
                  type="button"
                  onClick={() => setTempPasswordModalOpen(false)}
                  className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider cursor-pointer rounded-none transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // 5. PLACEMENT MENTOR DASHBOARD VIEW
  // ==========================================
  if (role === "placement_mentor") {
    const readyStudents = students.filter((s) => s.overall_score >= 82);
    const needTraining = students.filter((s) => s.overall_score < 78);

    return (
      <div className="space-y-6 animate-fade-in text-[#111827]">
        {staffSection === "profile" ? (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-[#6B7280]">Account Settings</span>
              <button
                onClick={() => setStaffSection("dashboard")}
                className="px-4 py-1.5 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase transition-all"
              >
                Back to Dashboard
              </button>
            </div>
            <MyProfileSection
              profileData={myProfileData}
              setProfileData={setMyProfileData}
              message={profileMessage}
              setMessage={setProfileMessage}
              user={user}
              updateUser={updateUser}
            />
          </div>
        ) : (
          <>
            {/* KCE Official Banner */}
            <div className="bg-[#163941] p-6 rounded-none border border-[#D1D5DB] text-white shadow-none">
              <h1 className="text-xl font-extrabold uppercase tracking-wider text-white">Placement Intelligence Dashboard</h1>
              <p className="text-xs text-[#E5E5E5] font-semibold mt-1.5 leading-relaxed">
                Karpagam College of Engineering Student Intelligence Portal — Shortlist candidates ready for recruitment, analyze coding competencies, and track training targets.
              </p>
            </div>

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard title="Placement Ready Students" value={readyStudents.length} icon={Users} description="Scoring above 82% threshold" />
              <StatCard title="Top Coding Candidates" value={students.filter((s) => (s.domain_scores.Coding || 0) >= 90).length} icon={Award} description="Coding scores >= 90%" />
              <StatCard title="Top Aptitude Candidates" value={students.filter((s) => (s.domain_scores.Aptitude || 0) >= 80).length} icon={GraduationCap} description="Aptitude scores >= 80%" />
              <StatCard title="Top Full Stack Candidates" value={students.filter((s) => (s.domain_scores.FullStack || 0) >= 90).length} icon={Cpu} description="Full Stack scores >= 90%" />
              <StatCard title="Students Needing Training" value={needTraining.length} icon={AlertTriangle} description="Averages below 78% proficiency" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Top Students for Placement */}
              <div className="lg:col-span-7 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Placement Eligible Roster</h3>
                    <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Top shortlist matching candidate eligibility thresholds</p>
                  </div>
                  <Link to="/recommendations" className="text-xs font-bold text-[#C76F2B] hover:text-[#A8561F] hover:underline uppercase tracking-wider">
                    Generate Full List
                  </Link>
                </div>

                <div className="overflow-x-auto border border-[#D1D5DB]">
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3 text-center">Score</th>
                        <th className="py-2.5 px-3">Strongest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      {readyStudents.map((st) => (
                        <tr key={st.id} className="hover:bg-[#F7F7F7] transition-colors">
                          <td className="py-2 px-3 text-[#214C55]">
                            <Link to={`/students/${st.register_no || st.registerNo || st.id}`} className="hover:underline font-black">{st.name}</Link>
                            <span className="block text-[9px] text-[#6B7280] mt-0.5">{st.register_no}</span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <ScoreBadge score={st.overall_score} />
                          </td>
                          <td className="py-2 px-3">
                            <DomainBadge domain={st.strongest_domain} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Students Needing Training */}
              <div className="lg:col-span-5 bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-4">
                <div className="border-b border-[#E5E5E5] pb-3">
                  <h3 className="text-sm font-extrabold text-[#214C55] uppercase tracking-wider">Training Priority Targets</h3>
                  <p className="text-xs text-[#6B7280] font-semibold mt-0.5">Students prioritized for skill remediation</p>
                </div>

                <div className="overflow-x-auto border border-[#D1D5DB]">
                  <table className="w-full text-left border-collapse bg-white">
                    <thead>
                      <tr className="bg-[#E5E5E5] border-b border-[#D1D5DB] text-[10px] font-extrabold text-[#214C55] uppercase tracking-wider">
                        <th className="py-2.5 px-3">Student</th>
                        <th className="py-2.5 px-3 text-center">Score</th>
                        <th className="py-2.5 px-3">Weakest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5] text-xs font-bold text-[#111827]">
                      {needTraining.slice(0, 5).map((st) => (
                        <tr key={st.id} className="hover:bg-[#F7F7F7] transition-colors">
                          <td className="py-2 px-3 text-[#214C55]">
                            <Link to={`/students/${st.register_no || st.registerNo || st.id}`} className="hover:underline font-black">{st.name}</Link>
                            <span className="block text-[9px] text-[#6B7280] mt-0.5">{st.register_no}</span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <ScoreBadge score={st.overall_score} />
                          </td>
                          <td className="py-2 px-3">
                            <DomainBadge domain={st.weakest_domain} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Quick Actions for placement mentor */}
            <div className="bg-white p-5 rounded-none border border-[#D1D5DB] shadow-none space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#214C55]">Placement Utilities</h3>
              <div className="flex flex-wrap gap-3">
                <Link to="/recommendations" className="px-4 py-2 bg-[#C76F2B] hover:bg-[#A8561F] text-white text-xs font-bold uppercase tracking-wider">Query Talent List</Link>
                <Link to="/leaderboard" className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider">View Leaderboards</Link>
                <Link to="/students" className="px-4 py-2 bg-white border border-[#214C55] text-[#214C55] hover:bg-[#214C55] hover:text-white text-xs font-bold uppercase tracking-wider">View Student Profiles</Link>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // Fallback default
  return null;
};
export default FacultyDashboard;
