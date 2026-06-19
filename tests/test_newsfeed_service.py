from backend.newsfeed import service
from backend.newsfeed.schemas import NewsfeedItem


def test_validate_feed_url_rejects_non_allowlisted_host():
    try:
        service._validate_feed_url('https://example.com/feed.xml')
    except ValueError as exc:
        assert 'allowlist' in str(exc).lower()
    else:
        raise AssertionError('Expected ValueError for non-allowlisted host')


def test_validate_feed_url_rejects_private_host():
    try:
        service._validate_feed_url('http://127.0.0.1/rss.xml')
    except ValueError as exc:
        assert 'allowlist' in str(exc).lower() or 'private' in str(exc).lower()
    else:
        raise AssertionError('Expected ValueError for private host')


def test_dedupe_items_caps_cache_size():
    items = [
        NewsfeedItem(
            id=f'item-{index if index < 3 else 1}',
            title=f'Title {index}',
            summary='summary',
            source='Test',
            publishedAt='Moi cap nhat',
        )
        for index in range(6)
    ]

    deduped = service._dedupe_items(items, limit=3)

    assert [item.id for item in deduped] == ['item-0', 'item-1', 'item-2']
    assert len(deduped) == 3


def test_get_newsfeed_returns_bounded_cached_items(monkeypatch):
    cached_items = [
        NewsfeedItem(
            id=f'cached-{index}',
            title=f'Cached {index}',
            summary='summary',
            source='Cache',
            publishedAt='Moi cap nhat',
        )
        for index in range(5)
    ]
    monkeypatch.setitem(service._CACHE, 'items', cached_items)
    monkeypatch.setitem(service._CACHE, 'expires_at', service.datetime.now(service.UTC) + service.timedelta(minutes=5))

    payload = service.get_newsfeed(limit=2)

    assert len(payload['items']) == 2
    assert payload['items'][0]['id'] == 'cached-0'


def test_generate_motivational_lines_falls_back_to_exact_ten(monkeypatch):
    monkeypatch.setattr(service.settings, 'mistral_api_key', '')

    lines = service.generate_motivational_lines()

    assert len(lines) == 10
    assert all(isinstance(line, str) and line.strip() for line in lines)
