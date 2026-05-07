"""Authentication endpoints — phone OTP + password fallback."""
import random
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token
from app.models.user import User, UserRole
from app.schemas.auth import RegisterRequest, LoginRequest, OTPRequest, OTPVerify, TokenResponse, UserOut
from app.api.deps import current_user

router = APIRouter(prefix="/auth", tags=["auth"])

# In-memory OTP store — replace with Redis in production
_OTP_STORE: dict[str, str] = {}


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.phone == payload.phone).first():
        raise HTTPException(409, "Phone already registered")
    user = User(
        phone=payload.phone,
        full_name=payload.full_name,
        email=payload.email,
        role=payload.role,
        preferred_language=payload.preferred_language,
        password_hash=hash_password(payload.password) if payload.password else None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.phone == payload.phone).first()
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")
    token = create_access_token(user.id, user.role.value)
    return TokenResponse(access_token=token, role=user.role, user_id=user.id)


@router.post("/otp/request")
def otp_request(payload: OTPRequest):
    """Generate a 6-digit OTP and (in production) send via Africa's Talking SMS."""
    code = f"{random.randint(100000, 999999)}"
    _OTP_STORE[payload.phone] = code
    # TODO: integrate Africa's Talking / Twilio here
    return {"sent": True, "debug_code_dev_only": code}


@router.post("/otp/verify", response_model=TokenResponse)
def otp_verify(payload: OTPVerify, db: Session = Depends(get_db)):
    expected = _OTP_STORE.get(payload.phone)
    if not expected or expected != payload.code:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "OTP invalid or expired")
    _OTP_STORE.pop(payload.phone, None)

    user = db.query(User).filter(User.phone == payload.phone).first()
    if not user:
        # auto-register OTP-only users as RIDER
        user = User(phone=payload.phone, full_name=payload.phone, role=UserRole.RIDER, is_verified=True)
        db.add(user); db.commit(); db.refresh(user)
    else:
        user.is_verified = True
        db.commit()

    token = create_access_token(user.id, user.role.value)
    return TokenResponse(access_token=token, role=user.role, user_id=user.id)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user
