"""drop organizations, move to the five-role model, lowercase emails

Revision ID: a7b8c9d0e1f2
Revises: f6a7b8c9d0e1

Irreversible: back up first. Aborts (changing nothing) if any row is org-scoped, because
removing scoping would expose org-only content and make org admins global.
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "a7b8c9d0e1f2"
down_revision: str | Sequence[str] | None = "f6a7b8c9d0e1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Dropping a column also drops its index; no unique constraint included org_id.
_ORG_TABLES = (
    "assessment",
    "audit_log",
    "course",
    "credential_status_history",
    "lab",
    "lab_cell_execution",
    "problem",
    "submission",
    "subscription",
    "user",
    "user_badge",
    "user_lab_progress",
    "xp_ledger",
)


def upgrade() -> None:
    conn = op.get_bind()
    scoped = [
        table
        for table in _ORG_TABLES
        if conn.scalar(sa.text(f'SELECT 1 FROM "{table}" WHERE org_id IS NOT NULL LIMIT 1'))
    ]
    if scoped:
        raise RuntimeError(f"Rows with a non-null org_id in: {', '.join(scoped)}. Resolve first.")

    duplicates = conn.scalar(
        sa.text(
            'SELECT count(*) FROM (SELECT 1 FROM "user" GROUP BY lower(email) '
            "HAVING count(*) > 1) AS d"
        )
    )
    if duplicates:
        raise RuntimeError(f"{duplicates} emails differ only by case. Merge those accounts first.")

    op.execute('UPDATE "user" SET email = lower(email) WHERE email <> lower(email)')
    op.execute(
        """
        UPDATE "user" SET role = CASE role
            WHEN 'user' THEN 'student'
            WHEN 'instructor' THEN 'author'
            WHEN 'platform_ops' THEN 'super_admin'
            WHEN 'org_admin' THEN 'admin'
            ELSE role
        END
        """
    )
    op.create_check_constraint(
        op.f("user_role_check"),
        "user",
        "role IN ('super_admin', 'admin', 'author', 'intern', 'student')",
    )

    for table in _ORG_TABLES:
        op.drop_column(table, "org_id")
    op.drop_table("org")


def downgrade() -> None:
    raise NotImplementedError("Organizations and the old roles cannot be restored; use a backup.")
