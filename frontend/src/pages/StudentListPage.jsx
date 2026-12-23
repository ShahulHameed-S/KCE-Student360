import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { studentService } from "../services/studentService";
import { mentorService } from "../services/mentorService";
import { useAuth } from "../hooks/useAuth";
import DataTable from "../components/common/DataTable";
import ScoreBadge from "../components/common/ScoreBadge";
import DomainBadge from "../components/common/DomainBadge";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { ExternalLink, UserSquare2 } from "lucide-react";
import { getStudentImageUrl } from "../utils/imageUtils";

export const StudentListPage = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        setLoading(true);
        setError("");
        
        let response;
        if (user?.role === "mentor") {
          response = await mentorService.getAssignedStudents();
        } else {
          response = await studentService.getAllStudents();
        }

        // Safe normalization
        const studentsData = Array.isArray(response)
          ? response
          : Array.isArray(response?.items)
            ? response.items
            : Array.isArray(response?.students)
              ? response.students
              : [];

        if (!import.meta.env.PROD) {
          console.log("StudentListPage role:", user?.role);
          console.log("StudentListPage API used:", user?.role === "mentor" ? "/mentor/students" : "studentService");
          console.log("StudentListPage students count:", studentsData.length);
          console.log("First student:", studentsData[0]);
        }

        setStudents(studentsData);
      } catch (err) {
        console.error("Student list directory load failed:", {
          url: user?.role === "mentor" ? "/mentor/students" : "/students",
          status: err.response?.status,
          message: err.response?.data?.detail || err.message
        });
        setError(err.response?.data?.detail || err.message || "Failed to load students directory");
      } finally {
        setLoading(false);
      }
    };

    fetchStudents();
  }, [user]);

  const columns = [
    {
      key: "register_no",
      label: "Register No",
      sortable: true,
      render: (row) => row.register_no || row.registerNo || "Not added"
    },
    {
      key: "name",
      label: "Name",
      sortable: true,
      className: "font-bold text-[#214C55]",
      render: (row) => {
        const avatarUrl = getStudentImageUrl(row);
        const nameText = row.name || row.full_name || "Student";
        return (
          <div className="flex items-center space-x-2.5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={nameText}
                className="w-7 h-7 rounded-full object-cover border border-[#D1D5DB]"
                onError={(e) => {
                  e.target.style.display = "none";
                  const fallback = e.target.parentElement?.querySelector('.avatar-fallback');
                  if (fallback) fallback.style.display = "flex";
                }}
              />
            ) : null}
            <div
              className={`avatar-fallback w-7 h-7 rounded-full bg-[#214C55] text-white font-black text-[10px] uppercase items-center justify-center ${
                avatarUrl ? "hidden" : "flex"
              }`}
            >
              {nameText.charAt(0)}
            </div>
            <span>{nameText}</span>
          </div>
        );
      }
    },
    {
      key: "department",
      label: "Department",
      sortable: true,
      render: (row) => row.department || "Not added"
    },
    {
      key: "year_sec",
      label: "Year - Sec",
      render: (row) => {
        const yr = row.year;
        const sec = row.section;
        if (yr && sec) {
          return `Year ${yr} - ${sec}`;
        }
        if (yr) {
          return `Year ${yr}`;
        }
        if (sec) {
          return `Sec ${sec}`;
        }
        return "Not added";
      }
    },
    {
      key: "overall_score",
      label: "Overall Score",
      sortable: true,
      render: (row) => {
        const score = row.overall_score ?? row.overallScore;
        if (score === undefined || score === null || score === 0 || score === 0.0) {
          return <span className="text-[#6B7280] font-bold">Not added</span>;
        }
        return <ScoreBadge score={score} />;
      }
    },
    {
      key: "strongest_domain",
      label: "Strongest Domain",
      render: (row) => {
        const dom = row.strongest_domain || row.strongestDomain;
        if (!dom || dom === "Not added") {
          return <span className="text-[#6B7280] font-bold">Not added</span>;
        }
        return <DomainBadge domain={dom} />;
      }
    },
    {
      key: "weakest_domain",
      label: "Weakest Domain",
      render: (row) => {
        const dom = row.weakest_domain || row.weakestDomain;
        if (!dom || dom === "Not added") {
          return <span className="text-[#6B7280] font-bold">Not added</span>;
        }
        return <DomainBadge domain={dom} />;
      }
    },
    {
      key: "actions",
      label: "Actions",
      className: "text-center",
      render: (row) => {
        const regNo = row.register_no || row.registerNo || row.student_register_no || "";
        const extUrl = row.external_portfolio_url;
        return (
          <div className="flex items-center justify-center space-x-2">
            <Link
              to={`/students/${encodeURIComponent(regNo)}`}
              className="text-xs font-bold text-[#214C55] hover:text-white bg-[#F7F7F7] hover:bg-[#214C55] border border-[#214C55] px-2.5 py-1 rounded-none inline-flex items-center space-x-1.5 transition-all shadow-none"
            >
              <UserSquare2 size={13} />
              <span>Profile</span>
            </Link>
            {extUrl ? (
              <a
                href={extUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open Student's External Personal Portfolio"
                className="text-xs font-bold text-[#C76F2B] hover:text-white bg-[#F7F7F7] hover:bg-[#C76F2B] border border-[#C76F2B] px-2.5 py-1 rounded-none inline-flex items-center space-x-1.5 transition-all shadow-none"
              >
                <span>Portfolio</span>
                <ExternalLink size={13} />
              </a>
            ) : (
              <Link
                to={`/portfolio/${regNo}`}
                className="text-xs font-bold text-[#C76F2B] hover:text-white bg-[#F7F7F7] hover:bg-[#C76F2B] border border-[#C76F2B] px-2.5 py-1 rounded-none inline-flex items-center space-x-1.5 transition-all shadow-none"
              >
                <span>Portfolio</span>
                <ExternalLink size={13} />
              </Link>
            )}
          </div>
        );
      }
    }
  ];

  if (loading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto w-full animate-pulse">
        {/* Header Skeleton */}
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-5 w-48 bg-slate-200"></div>
            <div className="h-3 w-64 bg-slate-200"></div>
          </div>
          <div className="h-8 w-32 bg-slate-200"></div>
        </div>

        {/* Filters Panel Skeleton */}
        <div className="bg-white p-4 border border-[#D1D5DB] flex flex-wrap gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 w-32 bg-slate-100 flex-1"></div>
          ))}
        </div>

        {/* Grid List Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white p-5 border border-[#D1D5DB] space-y-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-slate-200"></div>
                <div className="space-y-1.5 flex-1">
                  <div className="h-3.5 bg-slate-200 w-3/4"></div>
                  <div className="h-2.5 bg-slate-200 w-1/2"></div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-3 bg-slate-100 w-full"></div>
                <div className="h-3 bg-slate-100 w-5/6"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-[#B91C1C] px-6 py-6 rounded-none max-w-lg mx-auto text-center mt-12 shadow-none font-bold space-y-3">
        <h3 className="font-extrabold text-base uppercase tracking-wider">Unable to Load Students Directory</h3>
        <p className="text-xs font-semibold">{error || "Unable to load students. Please try again."}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-[#214C55] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#163941] transition-all rounded-none shadow-none cursor-pointer"
        >
          Retry Loading Directory
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="border-b border-[#D1D5DB] pb-4">
        <h1 className="text-xl font-extrabold text-[#214C55] uppercase tracking-wider">Student Intelligence Directory</h1>
        <p className="text-xs text-[#6B7280] font-semibold mt-1">
          Search students by register number or name, filter by strongest domain, and inspect individual performance scores.
        </p>
      </div>

      {/* Mode Status Banner */}
      <div className="flex items-center space-x-2 p-4 bg-white border border-[#D1D5DB] rounded-none shadow-none">
        <div className="w-2.5 h-2.5 rounded-full bg-[#C76F2B]" />
        <span className="text-xs font-black uppercase tracking-wider text-[#214C55]">
          Live Data Mode — Showing uploaded students from database
        </span>
      </div>

      {/* Main Table Wrapper */}
      <DataTable
        columns={columns}
        data={students}
        searchPlaceholder="Search by name or register number..."
        searchKey="" // Search both name and register_no
        filterConfig={{
          key: "strongest_domain",
          label: "Strongest Competency",
          options: ["DSA", "DBMS", "FullStack", "Aptitude", "Coding", "Academic", "Technical"]
        }}
        emptyTitle={user?.role === "mentor" ? "No students assigned yet" : "No Students Found"}
        emptyDescription={user?.role === "mentor" ? "No students assigned yet. Please ask admin to assign students by register number." : "We couldn't find any students matching those search filters."}
      />
    </div>
  );
};

export default StudentListPage;
