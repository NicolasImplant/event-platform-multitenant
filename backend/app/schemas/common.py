from pydantic import BaseModel


class PaginationParams(BaseModel):
    offset: int = 0
    limit: int = 20


class PaginatedResponse[T](BaseModel):
    total: int
    offset: int
    limit: int
    items: list[T]


class MessageResponse(BaseModel):
    message: str


class ErrorResponse(BaseModel):
    error_code: str
    message: str
    details: dict = {}
    request_id: str | None = None