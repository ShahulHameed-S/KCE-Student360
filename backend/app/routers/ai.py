from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.dependencies import get_db, get_current_user, RoleRequired
from app.models.user import User
from app.models.student import Student
from app.schemas.ai import AISummaryRequest, AISummaryResponse, FacultyQueryRequest, FacultyQueryResponse, AIAssistantRequest, AIAssistantResponse
from app.services.ai_service import generate_student_ai_summary, execute_faculty_query, execute_assistant_query
from app.services.mentor_assignment_service import get_assigned_student_ids

router = APIRouter()

@router.post("/generate-summary", response_model=AISummaryResponse)
async def generate_summary(
    payload: AISummaryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generates or retrieves an AI-driven student performance summary.
    Requires authentication and role-based access to the target student.
    """
    from sqlalchemy import func
    from app.routers.students import check_student_profile_access

    reg_no = (payload.register_no or payload.registerNo or "").strip()
    if not reg_no:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Student register number is required in request payload"
        )

    student = db.query(Student).filter(func.lower(Student.register_no) == reg_no.lower()).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with register number '{reg_no}' not found"
        )

    check_student_profile_access(db, current_user, student)

    summary_report = await generate_student_ai_summary(db, student.id)
    return summary_report

@router.post("/faculty-query", response_model=FacultyQueryResponse)
async def faculty_query(
    payload: FacultyQueryRequest,
    current_user: User = Depends(RoleRequired(["admin", "faculty", "mentor"])),
    db: Session = Depends(get_db)
):
    """
    Parses and answers natural language requests submitted by faculty/mentors/admins
    regarding student toppers, placement readiness, and performance warning flags.
    Mentor queries are strictly scoped to their assigned students.
    """
    if not payload.query:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Query string is required"
        )

    allowed_student_ids = None
    if current_user.role == "mentor":
        allowed_student_ids = get_assigned_student_ids(db, current_user.id)

    result = execute_faculty_query(db, payload.query, allowed_student_ids=allowed_student_ids)
    return result

@router.post("/assistant", response_model=AIAssistantResponse)
async def ai_assistant(
    payload: AIAssistantRequest,
    current_user: User = Depends(RoleRequired(["admin", "faculty", "mentor"])),
    db: Session = Depends(get_db)
):
    """
    Unified AI Assistant endpoint for faculty/mentors/admins. Performs authorized
    database-first querying (mentor-scoped) and returns conversational analysis.
    Accepts both 'query' and 'message' fields in request payload.
    """
    user_query = payload.query or payload.message
    if not user_query or not user_query.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Query or message string is required"
        )

    allowed_student_ids = None
    if current_user.role == "mentor":
        allowed_student_ids = get_assigned_student_ids(db, current_user.id)

    result = await execute_assistant_query(db, user_query, allowed_student_ids=allowed_student_ids)
    return result
