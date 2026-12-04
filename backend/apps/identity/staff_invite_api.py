"""Accepting an invitation to join the provider's staff (/staff/invite/<token> in the app, M29)."""

from datetime import datetime

from ninja import Field, Router, Schema

from core.auth import session_auth

from . import staff_invites

router = Router(tags=["identity"])


class StaffInvitePreviewOut(Schema):
    email: str
    name: str
    invited_by: str
    roles: list[str]
    main_area: str
    expires_at: datetime


class StaffInviteIn(Schema):
    token: str = Field(..., min_length=10, max_length=800)


class StaffInviteAcceptedOut(Schema):
    main_area: str


@router.get("/preview", response=StaffInvitePreviewOut, auth=None)
def preview_staff_invite(request, token: str):
    return staff_invites.preview(token)


@router.post("/accept", response=StaffInviteAcceptedOut, auth=session_auth)
def accept_staff_invite(request, body: StaffInviteIn):
    profile = staff_invites.accept(token=body.token, user=request.user)
    return {"main_area": profile.main_area}
