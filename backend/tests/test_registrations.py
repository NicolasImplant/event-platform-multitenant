from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.event import Event, EventStatus
from app.models.user import User
from tests.conftest import get_token


async def create_published_event(
    db_session: AsyncSession, tenant_id, organizer_id, capacity: int = 10
) -> Event:
    start = datetime.now(timezone.utc) + timedelta(days=3)
    event = Event(
        tenant_id=tenant_id,
        organizer_id=organizer_id,
        title="Evento Publicado",
        location="Medellín",
        start_date=start,
        end_date=start + timedelta(hours=2),
        max_capacity=capacity,
        status=EventStatus.PUBLISHED,
    )
    db_session.add(event)
    await db_session.commit()
    await db_session.refresh(event)
    return event


@pytest.mark.asyncio
async def test_asistente_registers_to_event(
    client: AsyncClient, db_session: AsyncSession, tenant, promotor_user, asistente_user
) -> None:
    event = await create_published_event(db_session, tenant.id, promotor_user.id)
    token = await get_token(client, tenant.slug, "asistente@test.com", "Asistente1234")

    resp = await client.post(
        f"/api/v1/events/{event.id}/register",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201
    assert resp.json()["status"] == "confirmed"


@pytest.mark.asyncio
async def test_double_registration_fails(
    client: AsyncClient, db_session: AsyncSession, tenant, promotor_user, asistente_user
) -> None:
    event = await create_published_event(db_session, tenant.id, promotor_user.id)
    token = await get_token(client, tenant.slug, "asistente@test.com", "Asistente1234")

    await client.post(
        f"/api/v1/events/{event.id}/register",
        headers={"Authorization": f"Bearer {token}"},
    )
    resp = await client.post(
        f"/api/v1/events/{event.id}/register",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 422
    assert resp.json()["error_code"] == "ALREADY_REGISTERED"


@pytest.mark.asyncio
async def test_cancel_registration(
    client: AsyncClient, db_session: AsyncSession, tenant, promotor_user, asistente_user
) -> None:
    event = await create_published_event(db_session, tenant.id, promotor_user.id)
    token = await get_token(client, tenant.slug, "asistente@test.com", "Asistente1234")

    await client.post(
        f"/api/v1/events/{event.id}/register",
        headers={"Authorization": f"Bearer {token}"},
    )
    resp = await client.delete(
        f"/api/v1/events/{event.id}/register",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 204


@pytest.mark.asyncio
async def test_register_to_draft_event_fails(
    client: AsyncClient, db_session: AsyncSession, tenant, promotor_user, asistente_user
) -> None:
    start = datetime.now(timezone.utc) + timedelta(days=3)
    draft_event = Event(
        tenant_id=tenant.id,
        organizer_id=promotor_user.id,
        title="Draft",
        location="Cali",
        start_date=start,
        end_date=start + timedelta(hours=2),
        max_capacity=50,
        status=EventStatus.DRAFT,
    )
    db_session.add(draft_event)
    await db_session.commit()
    await db_session.refresh(draft_event)

    token = await get_token(client, tenant.slug, "asistente@test.com", "Asistente1234")
    resp = await client.post(
        f"/api/v1/events/{draft_event.id}/register",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 422
    assert resp.json()["error_code"] == "EVENT_NOT_PUBLISHED"


@pytest.mark.asyncio
async def test_my_registrations(
    client: AsyncClient, db_session: AsyncSession, tenant, promotor_user, asistente_user
) -> None:
    event = await create_published_event(db_session, tenant.id, promotor_user.id)
    token = await get_token(client, tenant.slug, "asistente@test.com", "Asistente1234")

    await client.post(
        f"/api/v1/events/{event.id}/register",
        headers={"Authorization": f"Bearer {token}"},
    )
    resp = await client.get(
        "/api/v1/events/my-registrations",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert len(resp.json()) >= 1


@pytest.mark.asyncio
async def test_admin_can_see_attendees(
    client: AsyncClient, db_session: AsyncSession, tenant, promotor_user, asistente_user, admin_user
) -> None:
    event = await create_published_event(db_session, tenant.id, promotor_user.id)
    asistente_token = await get_token(client, tenant.slug, "asistente@test.com", "Asistente1234")
    await client.post(
        f"/api/v1/events/{event.id}/register",
        headers={"Authorization": f"Bearer {asistente_token}"},
    )

    admin_token = await get_token(client, tenant.slug, "admin@test.com", "Admin1234")
    resp = await client.get(
        f"/api/v1/events/{event.id}/attendees",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert resp.status_code == 200
    assert len(resp.json()) >= 1