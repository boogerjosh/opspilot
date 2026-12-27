from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    opspilot_env: str = "development"
    opspilot_demo_mode: bool = True
    database_url: str = "postgresql://opspilot:opspilot@localhost:5432/opspilot"
    redis_url: str = "redis://localhost:6379/0"
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    llm_model: str = "gpt-4o-mini"

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
