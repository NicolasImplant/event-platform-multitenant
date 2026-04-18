from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient

from tests.conftest import get_token


def future_event_payload(days_from_now: int = 7) -> dict:
    start = datetime.now(timezone.utc) + timedelta(days=days_from_now)
    end = start + timedelta(hours=4)
    return {
        "title": "Evento de prueba",
        "description": "Descripción del evento",
        "location": "Bogotá, Colombia",
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "max_capacity": 100,
    }


@pytest.mark.asyncio
async def test_create_event_as_promotor(client: AsyncClient, tenant, promotor_user) -> None:
    token = await get_token(client, tenant.slug, "promotor@test.com", "Promotor1234")
    resp = await client.post(
        "/api/v1/events/",
        json=future_event_payload(),
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201
    assert resp.json()["title"] == "Evento de prueba"
    assert resp.json()["status"] == "draft"


@pytest.mark.asyncio
async def test_asistente_cannot_create_event(client: AsyncClient, tenant, asistente_user) -> None:
    token = await get_token(client, tenant.slug, "asistente@test.com", "Asistente1234")
    resp = await client.post(
        "/api/v1/events/",
        json=future_event_payload(),
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_list_events(client: AsyncClient, tenant, admin_user) -> None:
    token = await get_token(client, tenant.slug, "admin@test.com", "Admin1234")
    resp = await client.get(
        "/api/v1/events/",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert "items" in resp.json()
    assert "total" in resp.json()


@pytest.mark.asyncio
async def test_search_event_by_name(client: AsyncClient, tenant, promotor_user) -> None:
    token = await get_token(client, tenant.slug, "promotor@test.com", "Promotor1234")
    payload = future_event_payload()
    payload["title"] = "Festival de Jazz 2025"
    await client.post(
        "/api/v1/events/",
        json=payload,
        headers={"Authorization": f"Bearer {token}"},
    )

    resp = await client.get(
        "/api/v1/events/?q=Jazz",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert any("Jazz" in e["title"] for e in items)


@pytest.mark.asyncio
async def test_end_date_before_start_date_fails(client: AsyncClient, tenant, promotor_user) -> None:
    token = await get_token(client, tenant.slug, "promotor@test.com", "Promotor1234")
    now = datetime.now(timezone.utc)
    resp = await client.post(
        "/api/v1/events/",
        json={
            "title": "Mal evento",
            "location": "Bogotá",
            "start_date": (now + timedelta(days=5)).isoformat(),
            "end_date": (now + timedelta(days=2)).isoformat(),
            "max_capacity": 50,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_get_event_detail(client: AsyncClient, tenant, promotor_user) -> None:
    token = await get_token(client, tenant.slug, "promotor@test.com", "Promotor1234")
    create = await client.post(
        "/api/v1/events/",
        json=future_event_payload(),
        headers={"Authorization": f"Bearer {token}"},
    )
    event_id = create.json()["id"]

    resp = await client.get(
        f"/api/v1/events/{event_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert resp.json()["id"] == event_id


@pytest.mark.asyncio
async def test_update_event_as_owner(client: AsyncClient, tenant, promotor_user) -> None:
    token = await get_token(client, tenant.slug, "promotor@test.com", "Promotor1234")
    create = await client.post(
        "/api/v1/events/",
        json=future_event_payload(),
        headers={"Authorization": f"Bearer {token}"},
    )
    event_id = create.json()["id"]

    resp = await client.put(
        f"/api/v1/events/{event_id}",
        json={"title": "Título actualizado"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    assert resp.json()["title"] == "Título actualizado"