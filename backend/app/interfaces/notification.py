from abc import ABC, abstractmethod


class INotificationService(ABC):
    """Contrato para servicios de notificación (email, SMS, etc.)."""

    @abstractmethod
    async def send_welcome(self, email: str, full_name: str) -> None:
        """Envía email de bienvenida al usuario recién registrado."""
        ...

    @abstractmethod
    async def send_otp(self, email: str, otp_code: str) -> None:
        """Envía código OTP para verificación. Preparado para activación futura."""
        ...

    @abstractmethod
    async def send_event_confirmation(
        self, email: str, full_name: str, event_title: str
    ) -> None:
        """Notifica al asistente que su registro al evento fue confirmado."""
        ...