from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    DATABASE_URL: str = "sqlite:///./students_test.db"
    JWT_SECRET_KEY: str = "super-secret-dev-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_FALLBACK_MODELS: str = ""
    GEMINI_MAX_RETRIES: int = 4
    GEMINI_CHUNK_MAX_CHARS: int = 8000
    GEMINI_MAX_OUTPUT_TOKENS: int = 32768
    GEMINI_CHUNK_INTERVAL_SECONDS: float = 1.0
    GEMINI_RETRY_BASE_SECONDS: float = 2.0
    GEMINI_RETRY_MAX_DELAY_SECONDS: float = 15.0
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"

    DEFAULT_ADMIN_USERNAME: str = "admin"
    DEFAULT_ADMIN_PASSWORD: str = "12345678"

    VAPID_PUBLIC_KEY: str = "BIL1XNd0SlvRSMOz__Uwn_AQyw8Fdcd3o5G-Pn-S96SO3uzZCroKPlE5oqVBaSVDDDkCq-Vucu7brCvf1z5X4WA"
    VAPID_PRIVATE_KEY: str = "-----BEGIN PRIVATE KEY-----\nMIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgkko3uIe8pZUclDbtftvUkbhR0zzjZFWVIRq11LEW85yhRANCAASC9VzXdEpb0UjDs//1MJ/wEMsPBXXHd6ORvj5/kvekjt7s2Qq6Cj5ROaKlQWklQww5AqvlbnLu26wr39c+V+Fg\n-----END PRIVATE KEY-----"
    VAPID_SUBJECT: str = "mailto:admin@students-test.local"


settings = Settings()
