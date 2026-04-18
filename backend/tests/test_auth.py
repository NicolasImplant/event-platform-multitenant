import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_new_tenant(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "tenant_slug": "mi-empresa",
            "tenant_name": "Mi Empresa",
            "full_name": "Juan Admin",
            "email": "juan@miempresa.com",
            "password": "Segura1234",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_register_duplicate_tenant_fails(client: AsyncClient) -> None:
    payload = {
        "tenant_slug": "duplicado",
        "tenant_name": "Duplicado SA",
        "full_name": "Admin",
        "email": "admin@dup.com",
        "password": "Segura1234",
    }
    await client.post("/api/v1/auth/register", json=payload)
    resp = await client.post("/api/v1/auth/register", json=payload)
    assert resp.status_code == 409
    assert resp.json()["error_code"] == "ALREADY_EXISTS"


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, tenant, admin_user) -> None:
    resp = await client.post(
        "/api/v1/auth/login",
        json={
            "tenant_slug": tenant.slug,
            "email": "admin@test.com",
            "password": "Admin1234",
        },
    )
    assert resp.status_code == 200
    assert "access_token" in resp.json()


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient, tenant, admin_user) -> None:
    resp = await client.post(
        "/api/v1/auth/login",
        json={
            "tenant_slug": tenant.slug,
            "email": "admin@test.com",
            "password": "wrongpassword",
        },
    )
    assert resp.status_code == 401
    assert resp.json()["error_code"] == "INVALID_CREDENTIALS"


@pytest.mark.asyncio
async def test_login_unknown_tenant(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/auth/login",
        json={
            "tenant_slug": "no-existe",
            "email": "x@x.com",
            "password": "password123",
        },
    )
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_me_authenticated(client: AsyncClient, tenant, admin_user) -> None:
    login = await client.post(
        "/api/v1/auth/login",
        json={"tenant_slug": tenant.slug, "email": "admin@test.com", "password": "Admin1234"},
    )
    token = login.json()["access_token"]

    resp = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["email"] == "admin@test.com"
    assert resp.json()["role"] == "admin"


@pytest.mark.asyncio
async def test_me_unauthenticated(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/auth/me")
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_refresh_token(client: AsyncClient, tenant, admin_user) -> None:
    login = await client.post(
        "/api/v1/auth/login",
        json={"tenant_slug": tenant.slug, "email": "admin@test.com", "password": "Admin1234"},
    )
    refresh_token = login.json()["refresh_token"]

    resp = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert resp.status_code == 200
    assert "access_token" in resp.json()


@pytest.mark.asyncio
async def test_password_too_short(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/auth/register",
        json={
            "tenant_slug": "nuevo",
            "tenant_name": "Nuevo",
            "full_name": "Test",
            "email": "test@nuevo.com",
            "password": "123",
        },
    )
    assert resp.status_code == 422