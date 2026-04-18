from app.core.config import settings
from app.interfaces.notification import INotificationService


class NotificationFactory:
    """
    Factory Method para instanciar el servicio de notificaciones.
    Preparado para conectar con SMTP, SendGrid, Twilio, etc., según env.
    """

    @staticmethod
    def create() -> INotificationService:
        if not settings.OTP_ENABLED:
            from app.infrastructure.notification.noop_notification import NoopNotificationService
            return NoopNotificationService()

        # Cuando OTP_ENABLED=true, conectar aquí el proveedor real
        raise NotImplementedError(
            "OTP habilitado pero ningún proveedor de notificación está configurado. "
            "Implementa SMTPNotificationService o similar."
        )