import hashlib
import secrets
from cryptography.fernet import Fernet, InvalidToken
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from app.config import settings


def _get_fernet() -> Fernet:
    key = settings.ENCRYPTION_KEY.encode("utf-8")
    return Fernet(key)


def encrypt_secret(plaintext: str | None) -> str | None:
    if not plaintext:
        return None
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str | None) -> str | None:
    if not ciphertext:
        return None
    try:
        return _get_fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except (InvalidToken, ValueError):
        return None


def generate_session_token() -> str:
    return secrets.token_urlsafe(40)


def hash_session_token(raw_token: str) -> str:
    return hashlib.sha256(f"{settings.SESSION_SECRET}:{raw_token}".encode("utf-8")).hexdigest()


def sign_oauth_state(payload: dict) -> str:
    s = URLSafeTimedSerializer(settings.SESSION_SECRET, salt="devsync-github-oauth")
    return s.dumps(payload)


def verify_oauth_state(state: str, max_age: int = 600) -> dict | None:
    s = URLSafeTimedSerializer(settings.SESSION_SECRET, salt="devsync-github-oauth")
    try:
        data = s.loads(state, max_age=max_age)
        return data if isinstance(data, dict) else None
    except (BadSignature, SignatureExpired):
        return None
