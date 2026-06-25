import pytest
from fastapi import HTTPException
import threading
import time

from backend.database import store as store_module
from backend.database.seed_data import COMPANION_MODELS, ROOM_BACKGROUNDS
from backend.database.store import AppStore


def memory_store(monkeypatch) -> AppStore:
    monkeypatch.setattr(store_module, "postgres_db", None)
    monkeypatch.setattr(store_module, "supabase", None)
    return AppStore()


def first_shop_model_id() -> str:
    return next(item["id"] for item in COMPANION_MODELS if item.get("source") == "shop")


def first_locked_background_id() -> str:
    return next(item["id"] for item in ROOM_BACKGROUNDS if item["id"] != "cozy-night")


def test_purchase_model_success_updates_coins_and_inventory(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "store-success-user"
    model_id = first_shop_model_id()
    price = next(item["price"] for item in COMPANION_MODELS if item["id"] == model_id)

    app_store.update_stats(user_id, {"coins": price + 10})

    settings = app_store.purchase_model(user_id, model_id)

    assert model_id in app_store.get_unlocked_model_ids(user_id)
    assert app_store.get_stats(user_id)["coins"] == 10
    assert settings["active_buddy_id"]


def test_purchase_background_success_updates_inventory(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "store-background-user"
    background_id = first_locked_background_id()
    price = next(item["price"] for item in ROOM_BACKGROUNDS if item["id"] == background_id)

    app_store.update_stats(user_id, {"coins": price + 5})

    app_store.purchase_background(user_id, background_id)

    assert background_id in app_store.get_unlocked_background_ids(user_id)
    assert app_store.get_stats(user_id)["coins"] == 5


def test_purchase_model_rejects_when_coins_are_insufficient(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "store-low-coins-user"
    model_id = first_shop_model_id()

    app_store.update_stats(user_id, {"coins": 0})

    with pytest.raises(HTTPException) as error:
        app_store.purchase_model(user_id, model_id)

    assert error.value.status_code == 400
    assert error.value.detail == "Not enough coins"
    assert model_id not in app_store.get_unlocked_model_ids(user_id)


def test_purchase_model_rejects_when_item_does_not_exist(monkeypatch):
    app_store = memory_store(monkeypatch)

    with pytest.raises(HTTPException) as error:
        app_store.purchase_model("store-missing-item-user", "missing-model")

    assert error.value.status_code == 404


def test_purchase_model_rejects_duplicate_unique_purchase(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "store-duplicate-user"
    model_id = first_shop_model_id()
    price = next(item["price"] for item in COMPANION_MODELS if item["id"] == model_id)

    app_store.update_stats(user_id, {"coins": price * 2})
    app_store.purchase_model(user_id, model_id)
    coins_after_first_purchase = app_store.get_stats(user_id)["coins"]

    with pytest.raises(HTTPException) as error:
        app_store.purchase_model(user_id, model_id)

    assert error.value.status_code == 409
    assert error.value.detail == "3D model already owned"
    assert app_store.get_stats(user_id)["coins"] == coins_after_first_purchase


def test_purchase_model_double_click_only_charges_once(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "store-double-click-user"
    model_id = first_shop_model_id()
    price = next(item["price"] for item in COMPANION_MODELS if item["id"] == model_id)

    app_store.update_stats(user_id, {"coins": price * 3})

    app_store.purchase_model(user_id, model_id)
    with pytest.raises(HTTPException):
        app_store.purchase_model(user_id, model_id)

    assert app_store.get_stats(user_id)["coins"] == price * 2


def test_purchase_model_does_not_wait_for_notification(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "store-fast-response-user"
    model_id = first_shop_model_id()
    price = next(item["price"] for item in COMPANION_MODELS if item["id"] == model_id)
    finished = threading.Event()

    def slow_notification(**kwargs):
        time.sleep(0.2)
        finished.set()

    monkeypatch.setattr(app_store, "_emit_shop_unlock_notification", slow_notification)
    app_store.update_stats(user_id, {"coins": price + 3})

    started_at = time.perf_counter()
    app_store.purchase_model(user_id, model_id)
    elapsed = time.perf_counter() - started_at

    assert elapsed < 0.15
    assert finished.wait(1.0)


class _FailingUnlockSet(set):
    def add(self, element):  # type: ignore[override]
        raise RuntimeError("inventory write failed")


def test_purchase_model_rolls_back_when_inventory_write_fails(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "store-rollback-user"
    model_id = first_shop_model_id()
    price = next(item["price"] for item in COMPANION_MODELS if item["id"] == model_id)

    app_store.update_stats(user_id, {"coins": price + 9})
    app_store._unlocked_models[user_id] = _FailingUnlockSet()

    with pytest.raises(RuntimeError):
        app_store.purchase_model(user_id, model_id)

    assert app_store.get_stats(user_id)["coins"] == price + 9
    assert model_id not in app_store.get_unlocked_model_ids(user_id)
