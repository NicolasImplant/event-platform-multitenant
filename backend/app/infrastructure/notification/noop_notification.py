import structlog

from app.interfaces.notification import INotificationService

logger = structlog.get_logger(__name__)


class NoopNotificationService(INotificationService):
    """
    Implementación no-op para cuando las notificaciones están deshabilitadas.
    Loguea la intención sin enviar nada. Útil en desarrollo y tests.
    """

    async def send_welcome(self, email: str, full_name: str) -> None:
        logger.debug("noop_notification", type="welcome", email=email, full_name=full_name)

    async def send_otp(self, email: str, otp_code: str) -> None:
        logger.debug("noop_notification", type="otp", email=email, otp_code=otp_code)

    async def send_event_confirmation(
        self, email: str, full_name: str, event_title: str
    ) -> None:
        logger.debug(
            "noop_notification",
            type="event_confirmation",
            email=email,
            full_name=full_name,
            event_title=event_title,
        )