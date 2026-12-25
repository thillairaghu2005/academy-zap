# ruff: noqa: ASYNC250, T201 - a one-off interactive command
"""Create (or promote) the first super admin: `python -m platform_core.core.bootstrap_superadmin`.

Prompts for everything, so no password is ever seeded, logged or left in shell history.
Safe to re-run. Promoting an existing account also sets a new password and ends its sessions:
registration does not verify email, so someone else may have created it.
"""

import asyncio
import getpass
import uuid

from pydantic import ValidationError

from platform_core.core.db.session import get_session
from platform_core.core.models.user import User
from platform_core.core.rbac import Role
from platform_core.core.repositories.user import UserRepository
from platform_core.core.schemas.auth import RegisterInput
from platform_core.core.security import hash_password


def _new_password() -> str:
    password = getpass.getpass("Password (8+ characters): ")
    if getpass.getpass("Repeat password: ") != password:
        raise SystemExit("Passwords do not match.")
    return password


async def main() -> None:
    email = input("Email: ").strip().lower()
    async for session in get_session():
        users = UserRepository(session)
        user = await users.get_by_email(email)
        if user is None:
            data = RegisterInput(
                email=email,
                display_name=input("Display name: ").strip(),
                password=_new_password(),
            )
            user = await users.create(
                User(id=uuid.uuid4(), email=email, display_name=data.display_name)
            )
            password = data.password
        else:
            if input(f"{email} exists. Make it super admin? [y/N] ").lower() != "y":
                raise SystemExit("Nothing changed.")
            password = RegisterInput(
                email=email, display_name=user.display_name, password=_new_password()
            ).password
            user.token_version += 1
        user.hashed_password = hash_password(password)
        user.role = Role.SUPER_ADMIN
        user.is_active = True
        user.email_verified = True
        await session.commit()
    print(f"{email} is a super admin.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except ValidationError as exc:
        raise SystemExit(str(exc)) from None
