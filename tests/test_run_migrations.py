from pathlib import Path

import pytest

from backend.database.run_migrations import (
    inspect_applied_migrations,
    iter_migration_files,
    migration_checksum,
    pending_migrations,
)


def write_migration(path: Path, content: str) -> Path:
    path.write_text(content, encoding="utf-8")
    return path


def test_iter_migration_files_skips_reset_migrations(tmp_path):
    reset = write_migration(tmp_path / "000_reset_app_schema.sql", "drop table example;")
    first = write_migration(tmp_path / "001_initial_schema.sql", "create table example(id int);")
    second = write_migration(tmp_path / "002_add_column.sql", "alter table example add column name text;")

    files = iter_migration_files(tmp_path)

    assert files == [first, second]
    assert reset not in files


def test_pending_migrations_returns_unapplied_files(tmp_path):
    first = write_migration(tmp_path / "001_initial_schema.sql", "create table example(id int);")
    second = write_migration(tmp_path / "002_add_column.sql", "alter table example add column name text;")
    applied = {first.name: migration_checksum(first)}

    assert pending_migrations([first, second], applied) == [second]


def test_pending_migrations_rejects_changed_applied_file(tmp_path):
    first = write_migration(tmp_path / "001_initial_schema.sql", "create table example(id int);")
    applied = {first.name: "old-checksum"}

    with pytest.raises(RuntimeError, match="checksum mismatch"):
        pending_migrations([first], applied)


class FakeConnection:
    def __init__(self, table_exists: bool):
        self.table_exists = table_exists
        self.executed = []

    def execute(self, query: str):
        self.executed.append(query)
        if "to_regclass" in query:
            return FakeResult(("public.schema_migrations",) if self.table_exists else (None,))
        return FakeResult(("001_initial_schema.sql", "checksum"))


class FakeResult:
    def __init__(self, row):
        self.row = row

    def fetchone(self):
        return self.row

    def fetchall(self):
        return [self.row]


def test_inspect_applied_migrations_does_not_create_table_when_missing():
    connection = FakeConnection(table_exists=False)

    assert inspect_applied_migrations(connection) == {}
    assert all("create table" not in query.lower() for query in connection.executed)


def test_inspect_applied_migrations_reads_existing_table():
    connection = FakeConnection(table_exists=True)

    assert inspect_applied_migrations(connection) == {"001_initial_schema.sql": "checksum"}
