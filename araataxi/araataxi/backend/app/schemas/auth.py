"""Pydantic schemas for authentication & user management."""
from pydantic import BaseModel, EmailStr, Field
from app.models.user import UserRole


class RegisterRequest(BaseModel):
    phone: str = Field(..., pattern=r"^\+?[1-9]\d{7,14}$")
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str | None = Field(None, min_length=6)
    email: EmailStr | None = None
    role: UserRole = UserRole.RIDER
    preferred_language: str = "en"


class OTPRequest(BaseModel):
    phone: str = Field(..., pattern=r"^\+?[1-9]\d{7,14}$")


class OTPVerify(BaseModel):
    phone: str
    code: str = Field(..., min_length=4, max_length=8)


class LoginRequest(BaseModel):
    phone: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    user_id: int


class UserOut(BaseModel):
    id: int
    phone: str
    full_name: str
    email: str | None
    role: UserRole
    preferred_language: str
    is_verified: bool
    avatar_url: str | None

    class Config:
        from_attributes = True
