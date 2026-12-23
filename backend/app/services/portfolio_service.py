import json
from datetime import date, datetime
from sqlalchemy.orm import Session

from app.models.student import Student
from app.models.profile import StudentAbout, UserProfile
from app.models.resume import Resume
from app.models.score import StudentAnalytics, AssessmentScore
from app.models.submission import StudentProject, StudentCertification, StudentAchievement
from app.models.portfolio import PortfolioCustomization
from app.models.ai_summary import AISummary

DEFAULT_HEADLINE = "AI & DS Student | Java Full Stack Developer | Aspiring AI Engineer"
DEFAULT_ABOUT_ME = (
    "I am Shahul, an Artificial Intelligence and Data Science student at Karpagam College of Engineering. "
    "I am passionate about building useful software solutions that combine AI, full stack development, "
    "and real-world problem solving."
)
DEFAULT_CAREER_OBJ = (
    "To build a strong career as an AI Engineer and Java Full Stack Developer by using my knowledge in "
    "Artificial Intelligence, Data Science, and software development to create innovative, practical, "
    "and impactful solutions."
)
DEFAULT_SKILLS = [
    "AI & Data Science", "Java", "React", "Full Stack Development", 
    "Python", "DSA", "DBMS", "FastAPI", "PostgreSQL"
]

def to_dict(obj):
    if not obj:
        return {}
    d = {}
    for col in obj.__table__.columns:
        val = getattr(obj, col.name)
        if isinstance(val, (date, datetime)):
            d[col.name] = val.isoformat()
        else:
            d[col.name] = val
    return d

def get_public_portfolio(db: Session, register_no: str) -> dict:
    """
    Aggregates all profile, submissions, performance averages, resume details,
    customization configurations, and AI analytics for a public student portfolio.
    """
    from sqlalchemy import func
    student = db.query(Student).filter(func.lower(Student.register_no) == func.lower(register_no)).first()
    if not student:
        return None

    # Fetch all raw profile records
    analytics_obj = db.query(StudentAnalytics).filter(StudentAnalytics.student_id == student.id).first()
    about_obj = db.query(StudentAbout).filter(StudentAbout.student_id == student.id).first()
    resume_obj = db.query(Resume).filter(Resume.student_id == student.id).first()
    custom_obj = db.query(PortfolioCustomization).filter(PortfolioCustomization.student_id == student.id).first()
    ai_sum_obj = db.query(AISummary).filter(AISummary.student_id == student.id).first()

    # Safe debug in development logging
    import os
    if os.environ.get("ENV") == "development" or os.environ.get("APP_ENV") == "development" or os.environ.get("ENVIRONMENT") == "development":
        has_cust = custom_obj is not None
        cust_student_id = custom_obj.student_id if has_cust else "None"
        cgpa_in_json = "None"
        if has_cust and custom_obj.section_visibility_json:
            try:
                js = json.loads(custom_obj.section_visibility_json)
                cgpa_in_json = js.get("hero", {}).get("cgpa", "None") if isinstance(js, dict) else "None"
            except Exception:
                pass
        print(f"[DEBUG_PUBLIC_PORTFOLIO] identifier: {register_no} | student.id: {student.id} | student.register_no: {student.register_no} | student.user_id: {student.user_id} | customization_exists: {has_cust} | cust.student_id: {cust_student_id} | cgpa_in_json: {cgpa_in_json}")

    # Public portfolios must NEVER expose Pending or Rejected submissions or their proof files.
    projects = db.query(StudentProject).filter(
        StudentProject.student_id == student.id,
        StudentProject.status == "Approved"
    ).all()
    
    certifications = db.query(StudentCertification).filter(
        StudentCertification.student_id == student.id,
        StudentCertification.status == "Approved"
    ).all()

    achievements = db.query(StudentAchievement).filter(
        StudentAchievement.student_id == student.id,
        StudentAchievement.status == "Approved"
    ).all()

    scores = db.query(AssessmentScore).filter(
        AssessmentScore.student_id == student.id
    ).order_by(AssessmentScore.assessment_date.desc()).all()

    # 1. Resolve profile image priority: Student.profile_image -> UserProfile.profile_image -> None fallback
    profile_image = student.profile_image
    if not profile_image:
        user_prof = db.query(UserProfile).filter(UserProfile.user_id == student.user_id).first()
        if user_prof:
            profile_image = user_prof.profile_image
            
    # 2. Parse Customization JSON & Set Priorities
    custom_data = {}
    if custom_obj and custom_obj.section_visibility_json:
        try:
            custom_data = json.loads(custom_obj.section_visibility_json)
        except Exception:
            pass
    if not isinstance(custom_data, dict):
        custom_data = {}

    hero_data = custom_data.get("hero", {})
    skills_data = custom_data.get("skills", {})
    links_data = custom_data.get("links", {})
    sections_data = custom_data.get("sections", {})
    music_data = custom_data.get("music", {})

    # Display Name
    custom_name = hero_data.get("displayName")
    display_name = custom_name if (custom_name and custom_name.strip()) else (student.name or "Student")

    # Welcome Text
    welcome_text = hero_data.get("welcomeText") or "WELCOME TO MY PORTFOLIO"

    # Avatar Initials
    avatar_initials = hero_data.get("avatarInitials")
    if not avatar_initials or not avatar_initials.strip():
        avatar_initials = "".join([n[0] for n in display_name.split() if n]).upper()[:2] if display_name else "ST"

    # Headline
    headline = None
    custom_headline = hero_data.get("headline")
    if custom_headline and custom_headline.strip():
        headline = custom_headline
    elif custom_obj and custom_obj.headline:
        headline = custom_obj.headline
    elif resume_obj and (resume_obj.preferred_role or resume_obj.resume_title):
        headline = resume_obj.preferred_role or resume_obj.resume_title
    elif about_obj and about_obj.headline:
        headline = about_obj.headline
    else:
        headline = DEFAULT_HEADLINE

    # About Me / Intro
    about_me = None
    custom_intro = hero_data.get("intro")
    if custom_intro and custom_intro.strip():
        about_me = custom_intro
    elif custom_obj and custom_obj.about_me:
        about_me = custom_obj.about_me
    elif resume_obj and resume_obj.career_objective:
        about_me = resume_obj.career_objective
    elif about_obj and about_obj.about_me:
        about_me = about_obj.about_me
    else:
        about_me = DEFAULT_ABOUT_ME

    # Career Objective
    career_objective = None
    if custom_obj and custom_obj.career_objective:
        career_objective = custom_obj.career_objective
    elif resume_obj and resume_obj.career_objective:
        career_objective = resume_obj.career_objective
    elif about_obj and about_obj.career_objective:
        career_objective = about_obj.career_objective
    else:
        career_objective = DEFAULT_CAREER_OBJ

    # Location
    location = None
    custom_loc = hero_data.get("location")
    if custom_loc and custom_loc.strip():
        location = custom_loc
    elif custom_obj and custom_obj.location:
        location = custom_obj.location
    elif getattr(student, "location", None):
        location = student.location
    else:
        location = "Coimbatore, Tamil Nadu"

    # Skills Categorized & Flat compatibility list
    skills_categorized = {
        "technical": skills_data.get("technical", []),
        "programming": skills_data.get("programming", []),
        "frameworks": skills_data.get("frameworks", []),
        "databases": skills_data.get("databases", []),
        "aiMl": skills_data.get("aiMl", []),
        "softSkills": skills_data.get("softSkills", []),
        "areasOfInterest": skills_data.get("areasOfInterest", [])
    }

    skills = None
    flat_custom_skills = []
    for cat in ["technical", "programming", "frameworks", "databases", "aiMl", "softSkills", "areasOfInterest"]:
        cat_list = skills_categorized.get(cat)
        if cat_list and isinstance(cat_list, list):
            flat_custom_skills.extend(cat_list)

    if flat_custom_skills:
        skills = flat_custom_skills
    elif custom_obj and custom_obj.skills_json:
        try:
            skills = json.loads(custom_obj.skills_json)
        except Exception:
            pass

    if not skills and resume_obj and resume_obj.key_skills_json:
        try:
            skills = json.loads(resume_obj.key_skills_json)
        except Exception:
            pass
            
    if not skills and about_obj and about_obj.skills_json:
        try:
            skills = json.loads(about_obj.skills_json)
        except Exception:
            pass

    if not skills:
        skills = DEFAULT_SKILLS

    # CGPA Resolution
    custom_cgpa = hero_data.get("cgpa")
    if custom_cgpa is None or str(custom_cgpa).strip() == "":
        custom_cgpa = custom_data.get("customCGPA")
    if custom_cgpa is None or str(custom_cgpa).strip() == "":
        custom_cgpa = custom_data.get("customCgpa")
    if custom_cgpa is None or str(custom_cgpa).strip() == "":
        custom_cgpa = custom_data.get("cgpa")

    if custom_cgpa is not None and str(custom_cgpa).strip() != "":
        try:
            cgpa_str = f"{float(custom_cgpa):.2f}"
        except ValueError:
            cgpa_str = ""
    elif getattr(student, "cgpa", None) is not None:
        cgpa_str = f"{student.cgpa:.2f}"
    elif analytics_obj and analytics_obj.academic_average is not None:
        cgpa_str = f"{analytics_obj.academic_average / 10:.2f}"
    else:
        cgpa_str = ""

    # Normalize customization_data structure to guarantee hero.cgpa is returned
    if "hero" not in custom_data or not isinstance(custom_data["hero"], dict):
        custom_data["hero"] = {}
    custom_data["hero"]["cgpa"] = cgpa_str

    # Toggles (support hero camelCase and top-level snake_case fallback)
    show_cgpa = bool(hero_data.get("showCgpa", custom_data.get("show_cgpa", True)))
    show_email = bool(hero_data.get("showEmail", custom_data.get("show_email", True)))
    show_phone = bool(hero_data.get("showPhone", custom_data.get("show_phone", True)))
    show_register_no = bool(hero_data.get("showRegisterNo", custom_data.get("show_register_no", True)))
    show_location = bool(hero_data.get("showLocation", custom_data.get("show_location", True)))

    # Social & Resume Links
    github_url = links_data.get("github") or (custom_obj.github_url if custom_obj and custom_obj.github_url else "")
    linkedin_url = links_data.get("linkedin") or (custom_obj.linkedin_url if custom_obj and custom_obj.linkedin_url else "")
    leetcode_url = links_data.get("leetcode") or ""
    hackerrank_url = links_data.get("hackerrank") or ""
    website_url = links_data.get("website") or ""
    resume_url_custom = links_data.get("resume") or ""

    # Email & Phone fallback
    email = None
    custom_email = hero_data.get("email") or links_data.get("email")
    if custom_email and custom_email.strip():
        email = custom_email
    elif custom_obj and custom_obj.email:
        email = custom_obj.email
    elif student.email:
        email = student.email
    else:
        email = "Not added yet"

    phone = None
    custom_phone = hero_data.get("phone") or links_data.get("phone")
    if custom_phone and custom_phone.strip():
        phone = custom_phone
    elif custom_obj and custom_obj.phone:
        phone = custom_obj.phone
    elif getattr(student, "phone", None):
        phone = student.phone
    else:
        phone = "Not added yet"

    # Section Visibilities & Titles
    sections_config = {
        "about": {"visible": True, "title": "About"},
        "performance": {"visible": True, "title": "Performance"},
        "resume": {"visible": True, "title": "Resume"},
        "projects": {"visible": True, "title": "Projects"},
        "achievements": {"visible": True, "title": "Achievements"},
        "contact": {"visible": True, "title": "Contact"},
        "certifications": {"visible": True, "title": "Certifications"},
        "internships": {"visible": True, "title": "Internships"},
        "hackathons": {"visible": True, "title": "Hackathons"},
        "publications": {"visible": True, "title": "Publications"},
        "workshops": {"visible": True, "title": "Workshops"}
    }
    
    # Merge existing section_visibility_json config if it's the new format
    for sec_name, sec_def in sections_config.items():
        if sec_name in sections_data:
            if "visible" in sections_data[sec_name]:
                sec_def["visible"] = bool(sections_data[sec_name]["visible"])
            if "title" in sections_data[sec_name] and sections_data[sec_name]["title"]:
                sec_def["title"] = str(sections_data[sec_name]["title"])
        # Support fallback from old flat section visibilities if present
        elif isinstance(custom_data, dict):
            old_mapping = {
                "projects": "showProjects",
                "certifications": "showCertifications",
                "achievements": "showAchievements",
                "performance": "showAcademicHighlights",
                "contact": "showContactLinks",
                "resume": "showResume"
            }
            old_key = old_mapping.get(sec_name)
            if old_key and old_key in custom_data:
                sec_def["visible"] = bool(custom_data[old_key])
            elif sec_name == "resume" and "show_resume" in custom_data:
                sec_def["visible"] = bool(custom_data["show_resume"])

    # Fail-closed: honor DB boolean column resume_visibility in addition to JSON flags
    if custom_obj is not None and custom_obj.resume_visibility is False:
        sections_config["resume"]["visible"] = False

    legacy_visibility = {
        "showProjects": sections_config["projects"]["visible"],
        "showCertifications": sections_config["certifications"]["visible"],
        "showAchievements": sections_config["achievements"]["visible"],
        "showAcademicHighlights": sections_config["performance"]["visible"],
        "showContactLinks": sections_config["contact"]["visible"],
        "showResume": sections_config["resume"]["visible"]
    }

    # Music Configuration
    music_config = {
        "visible": False,
        "title": "INTERSTELLAR THEME",
        "artist": "Hans Zimmer"
    }
    if music_data:
        if "visible" in music_data:
            music_config["visible"] = bool(music_data["visible"])
        if "title" in music_data and music_data["title"]:
            music_config["title"] = str(music_data["title"])
        if "artist" in music_data and music_data["artist"]:
            music_config["artist"] = str(music_data["artist"])

    # Portfolio URLs resolution
    ext_portfolio_url = custom_data.get("external_portfolio_url") or links_data.get("external_portfolio_url") or ""
    from app.utils.url_utils import build_portfolio_urls
    port_urls = build_portfolio_urls(student.register_no, ext_portfolio_url)

    # 3. Format Student section (strict server-side privacy redaction + signed URLs)
    from app.utils.file_utils import resolve_storage_url
    safe_profile_image = resolve_storage_url(profile_image) if profile_image else ""
    safe_email = email if show_email else ""
    safe_phone = phone if show_phone else ""
    safe_cgpa_num = (
        (float(custom_cgpa) if (custom_cgpa is not None and str(custom_cgpa).strip() != "") else (getattr(student, "cgpa", None) or 0.0))
        if show_cgpa else None
    )
    safe_cgpa_str = cgpa_str if show_cgpa else ""

    student_dict = {
        "id": student.id,
        "register_no": student.register_no,
        "registerNo": student.register_no,
        "name": display_name,
        "email": safe_email,
        "phone": safe_phone,
        "department": student.department,
        "year": student.year,
        "section": student.section,
        "batch": student.batch,
        "cgpa": safe_cgpa_num,
        "avatar_url": safe_profile_image,
        "profile_image_url": safe_profile_image,
        "image_url": safe_profile_image,
        "profile_image": safe_profile_image,
        "profileImage": safe_profile_image,
        "external_portfolio_url": port_urls["external_portfolio_url"],
        "default_portfolio_url": port_urls["default_portfolio_url"],
        "student360_portfolio_url": port_urls["student360_portfolio_url"]
    }

    # 4. Format Resume validation (only expose resume URL when BOTH show_resume and use_in_portfolio are True)
    resume_dict = None
    show_resume = sections_config["resume"]["visible"]
    expose_resume = bool(show_resume and resume_obj and resume_obj.use_in_portfolio)

    if resume_obj and expose_resume:
        resume_skills = []
        if resume_obj.key_skills_json:
            try:
                resume_skills = json.loads(resume_obj.key_skills_json)
            except Exception:
                pass
        signed_resume_url = resolve_storage_url(resume_obj.file_path) if resume_obj.file_path else ""
        resume_dict = {
            "id": resume_obj.id,
            "resume_title": resume_obj.resume_title,
            "resumeTitle": resume_obj.resume_title,
            "title": resume_obj.resume_title,
            "preferred_role": resume_obj.preferred_role or "",
            "preferredRole": resume_obj.preferred_role or "",
            "primary_role": resume_obj.preferred_role or "",
            "primaryRole": resume_obj.preferred_role or "",
            "career_objective": resume_obj.career_objective or "",
            "careerObjective": resume_obj.career_objective or "",
            "key_skills": resume_skills,
            "keySkills": resume_skills,
            "skills_json": resume_obj.key_skills_json,
            "skillsJson": resume_obj.key_skills_json,
            "file_name": resume_obj.file_name or "",
            "fileName": resume_obj.file_name or "",
            "file_url": signed_resume_url,
            "fileUrl": signed_resume_url,
            "file_path": signed_resume_url,
            "filePath": signed_resume_url,
            "resume_url": signed_resume_url,
            "resumeUrl": signed_resume_url,
            "github_url": github_url,
            "linkedin_url": linkedin_url,
            "portfolio_url": resume_obj.portfolio_url or "",
            "use_in_portfolio": True,
            "useInPortfolio": True,
            "uploaded_at": resume_obj.updated_at.isoformat() if resume_obj.updated_at else "",
            "updated_at": resume_obj.updated_at.isoformat() if resume_obj.updated_at else "",
            "updatedAt": resume_obj.updated_at.isoformat() if resume_obj.updated_at else ""
        }

    # Deep-copy custom_data to redact hidden contact/resume fields server-side
    import copy
    redacted_custom_data = copy.deepcopy(custom_data) if isinstance(custom_data, dict) else {}
    if isinstance(redacted_custom_data.get("hero"), dict):
        if not show_email:
            redacted_custom_data["hero"].pop("email", None)
        if not show_phone:
            redacted_custom_data["hero"].pop("phone", None)
        if not show_cgpa:
            redacted_custom_data["hero"].pop("cgpa", None)
    if isinstance(redacted_custom_data.get("links"), dict):
        if not show_email:
            redacted_custom_data["links"].pop("email", None)
        if not show_phone:
            redacted_custom_data["links"].pop("phone", None)
        if not expose_resume:
            redacted_custom_data["links"].pop("resume", None)

    # 5. Format Customizations details
    custom_dict = {
        "headline": headline,
        "about_me": about_me,
        "aboutMe": about_me,
        "career_objective": career_objective,
        "careerObjective": career_objective,
        "skills": skills,
        "github_url": github_url,
        "githubUrl": github_url,
        "linkedin_url": linkedin_url,
        "linkedinUrl": linkedin_url,
        "external_portfolio_url": port_urls["external_portfolio_url"],
        "default_portfolio_url": port_urls["default_portfolio_url"],
        "student360_portfolio_url": port_urls["student360_portfolio_url"],
        "email": safe_email,
        "phone": safe_phone,
        "location": location if show_location else "",
        "theme": custom_obj.theme if custom_obj else "Dark Minimal",
        "section_visibility_json": legacy_visibility,
        "sectionVisibility": legacy_visibility,
        "resume_visibility": show_resume,
        "resumeVisibility": show_resume,
        
        # Extended custom structures
        "displayName": display_name,
        "welcomeText": welcome_text,
        "avatarInitials": avatar_initials,
        "cgpa": safe_cgpa_str,
        "showCgpa": show_cgpa,
        "showEmail": show_email,
        "showPhone": show_phone,
        "showRegisterNo": show_register_no,
        "showLocation": show_location,
        "skillsCategorized": skills_categorized,
        "links": {
            "github": github_url,
            "linkedin": linkedin_url,
            "leetcode": leetcode_url,
            "hackerrank": hackerrank_url,
            "website": website_url,
            "resume": resolve_storage_url(resume_url_custom) if expose_resume else "",
            "external_portfolio_url": port_urls["external_portfolio_url"]
        },
        "sections": sections_config,
        "music": music_config,
        "customization_data": redacted_custom_data
    }

    # 6. Format Performance dictionary
    performance_dict = {}
    if analytics_obj:
        domain_scores = {
            "DSA": analytics_obj.dsa_average,
            "DBMS": analytics_obj.dbms_average,
            "FullStack": analytics_obj.fullstack_average,
            "Aptitude": analytics_obj.aptitude_average,
            "Coding": analytics_obj.coding_average,
            "Academic": analytics_obj.academic_average,
            "Technical": analytics_obj.technical_average
        }

        score_history = []
        for sc in scores:
            iso_date = sc.assessment_date.date().isoformat()
            score_history.append({
                "id": sc.id,
                "date": iso_date,
                "assessment_date": iso_date,
                "assessmentDate": iso_date,
                "assessment_name": sc.assessment_name,
                "assessmentName": sc.assessment_name,
                "category": sc.category,
                "score": sc.score,
                "max_marks": sc.max_marks,
                "maxMarks": sc.max_marks,
                "percentage": sc.percentage
            })

        performance_dict = {
            "overall_score": analytics_obj.overall_score,
            "overallScore": analytics_obj.overall_score,
            "domain_scores": domain_scores,
            "domainScores": domain_scores,
            "strongest_domain": analytics_obj.strongest_domain,
            "weakest_domain": analytics_obj.weakest_domain,
            "score_history": score_history,
            "scoreHistory": score_history
        }

    # 7. Format Submissions lists (strictly Approved AND section visible; fail-closed)
    serialized_projects = []
    if sections_config["projects"]["visible"]:
        for p in projects:
            pd = to_dict(p)
            tech_list = []
            if p.tech_stack:
                try:
                    if p.tech_stack.startswith("["):
                        tech_list = json.loads(p.tech_stack)
                    else:
                        tech_list = [s.strip() for s in p.tech_stack.split(",") if s.strip()]
                except Exception:
                    tech_list = [p.tech_stack]
            pd["tech_stack"] = tech_list
            pd["techStack"] = tech_list
            signed_p_proof = resolve_storage_url(p.proof_file) if (p.proof_file and p.status == "Approved") else ""
            pd["proofFile"] = signed_p_proof
            pd["proof_file"] = signed_p_proof
            pd["githubLink"] = p.github_link or ""
            pd["github_link"] = p.github_link or ""
            pd["liveDemoLink"] = p.live_demo_link or ""
            pd["live_demo_link"] = p.live_demo_link or ""
            pd["mentorFeedback"] = p.mentor_feedback or ""
            pd["mentor_feedback"] = p.mentor_feedback or ""
            serialized_projects.append(pd)

    serialized_certs = []
    if sections_config["certifications"]["visible"]:
        for c in certifications:
            cd = to_dict(c)
            signed_c_proof = resolve_storage_url(c.proof_file) if (c.proof_file and c.status == "Approved") else ""
            cd["proofFile"] = signed_c_proof
            cd["proof_file"] = signed_c_proof
            cd["certificateLink"] = c.certificate_link or ""
            cd["certificate_link"] = c.certificate_link or ""
            cd["credentialId"] = c.credential_id or ""
            cd["credential_id"] = c.credential_id or ""
            cd["mentorFeedback"] = c.mentor_feedback or ""
            cd["mentor_feedback"] = c.mentor_feedback or ""
            serialized_certs.append(cd)

    serialized_achs = []
    if sections_config["achievements"]["visible"]:
        for a in achievements:
            ad = to_dict(a)
            signed_a_proof = resolve_storage_url(a.proof_file) if (a.proof_file and a.status == "Approved") else ""
            ad["proofFile"] = signed_a_proof
            ad["proof_file"] = signed_a_proof
            ad["proofLink"] = a.proof_link or ""
            ad["proof_link"] = a.proof_link or ""
            ad["achievementType"] = a.achievement_type
            ad["achievement_type"] = a.achievement_type
            ad["mentorFeedback"] = a.mentor_feedback or ""
            ad["mentor_feedback"] = a.mentor_feedback or ""
            serialized_achs.append(ad)

    # AI Summary
    ai_sum_dict = {}
    if ai_sum_obj:
        ai_sum_dict = {
            "summary": ai_sum_obj.summary,
            "strengths": json.loads(ai_sum_obj.strengths_json) if ai_sum_obj.strengths_json else [],
            "weaknesses": json.loads(ai_sum_obj.weaknesses_json) if ai_sum_obj.weaknesses_json else [],
            "recommendations": json.loads(ai_sum_obj.recommendations_json) if ai_sum_obj.recommendations_json else [],
            "placement_advice": ai_sum_obj.placement_advice or ""
        }

    # Combined payload returning both flat and nested parameters
    portfolio = {
        "student": student_dict,
        "about": {
            "headline": headline,
            "about_me": about_me,
            "aboutMe": about_me,
            "career_objective": career_objective,
            "careerObjective": career_objective,
            "skills": skills
        },
        "headline": headline,
        "career_objective": career_objective,
        "careerObjective": career_objective,
        "skills": skills,
        "github_url": github_url,
        "linkedin_url": linkedin_url,
        "external_portfolio_url": port_urls["external_portfolio_url"],
        "default_portfolio_url": port_urls["default_portfolio_url"],
        "student360_portfolio_url": port_urls["student360_portfolio_url"],
        "resume_url": resume_dict.get("file_path") if resume_dict else "",
        "has_resume": bool(resume_dict and resume_dict.get("file_path")),
        "resume": resume_dict,
        "performance": performance_dict,
        "projects": serialized_projects,
        "certifications": serialized_certs,
        "achievements": serialized_achs,
        "portfolio_customization": custom_dict,
        "portfolioCustomization": custom_dict,
        "visibility": custom_dict.get("sectionVisibility") or {
            "showProjects": True,
            "showCertifications": True,
            "showAchievements": True,
            "showAcademicHighlights": True,
            "showContactLinks": True,
            "showResume": True
        },
        "ai_summary": ai_sum_dict,
        "aiSummary": ai_sum_dict,
        "avatar_url": safe_profile_image,
        "profile_image_url": safe_profile_image,
        "image_url": safe_profile_image,
        "profile_image": safe_profile_image,
        "profileImage": safe_profile_image,
        "cgpa": safe_cgpa_str
    }

    return portfolio
