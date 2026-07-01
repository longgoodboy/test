from __future__ import annotations

import hashlib
import json
import re
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings
from backend.database.vocabulary_examples import build_vocabulary_example, infer_vocabulary_part_of_speech


LEVELS = ("A1", "A2", "B1", "B2")
DIFFICULTY_BY_LEVEL = {"A1": "a1", "A2": "a2", "B1": "b1", "B2": "b2"}
DIFFICULTY_SCORE = {"A1": 1, "A2": 2, "B1": 3, "B2": 4}
WORD_RE = re.compile(r"[^a-z0-9-]+")


CURATED_VOCAB: dict[str, dict[str, list[tuple[str, str, str]]]] = {
    "family": {
        "A1": [("mother", "noun", "mẹ"), ("father", "noun", "bố"), ("parent", "noun", "cha hoặc mẹ"), ("child", "noun", "đứa trẻ"), ("sister", "noun", "chị/em gái")],
        "A2": [("relative", "noun", "họ hàng"), ("cousin", "noun", "anh/chị/em họ"), ("married", "adjective", "đã kết hôn"), ("single", "adjective", "độc thân"), ("surname", "noun", "họ")],
        "B1": [("generation", "noun", "thế hệ"), ("household", "noun", "hộ gia đình"), ("supportive", "adjective", "hay giúp đỡ"), ("upbringing", "noun", "sự nuôi dạy"), ("depend on", "verb", "phụ thuộc vào")],
        "B2": [("kinship", "noun", "quan hệ họ hàng"), ("inheritance", "noun", "di sản thừa kế"), ("guardian", "noun", "người giám hộ"), ("reconcile", "verb", "hòa giải"), ("family-oriented", "adjective", "hướng về gia đình")],
    },
    "school": {
        "A1": [("student", "noun", "học sinh"), ("teacher", "noun", "giáo viên"), ("class", "noun", "lớp học"), ("lesson", "noun", "bài học"), ("book", "noun", "quyển sách")],
        "A2": [("homework", "noun", "bài tập về nhà"), ("subject", "noun", "môn học"), ("exam", "noun", "kỳ thi"), ("grade", "noun", "điểm số"), ("library", "noun", "thư viện")],
        "B1": [("assignment", "noun", "bài được giao"), ("timetable", "noun", "thời khóa biểu"), ("attendance", "noun", "sự chuyên cần"), ("revise", "verb", "ôn tập"), ("classmate", "noun", "bạn cùng lớp")],
        "B2": [("curriculum", "noun", "chương trình học"), ("assessment", "noun", "sự đánh giá"), ("discipline", "noun", "kỷ luật"), ("academic", "adjective", "thuộc học thuật"), ("enroll", "verb", "ghi danh")],
    },
    "food-and-drinks": {
        "A1": [("rice", "noun", "cơm; gạo"), ("bread", "noun", "bánh mì"), ("water", "noun", "nước"), ("fruit", "noun", "trái cây"), ("breakfast", "noun", "bữa sáng")],
        "A2": [("menu", "noun", "thực đơn"), ("dish", "noun", "món ăn"), ("taste", "verb", "nếm; có vị"), ("hungry", "adjective", "đói"), ("bottle", "noun", "chai")],
        "B1": [("ingredient", "noun", "nguyên liệu"), ("recipe", "noun", "công thức nấu ăn"), ("portion", "noun", "khẩu phần"), ("flavour", "noun", "hương vị"), ("grill", "verb", "nướng")],
        "B2": [("nutrition", "noun", "dinh dưỡng"), ("preservative", "noun", "chất bảo quản"), ("appetite", "noun", "sự ngon miệng"), ("sustainable", "adjective", "bền vững"), ("cuisine", "noun", "ẩm thực")],
    },
    "animals": {
        "A1": [("cat", "noun", "con mèo"), ("dog", "noun", "con chó"), ("bird", "noun", "con chim"), ("fish", "noun", "con cá"), ("horse", "noun", "con ngựa")],
        "A2": [("wild", "adjective", "hoang dã"), ("pet", "noun", "thú cưng"), ("insect", "noun", "côn trùng"), ("tail", "noun", "đuôi"), ("feed", "verb", "cho ăn")],
        "B1": [("habitat", "noun", "môi trường sống"), ("species", "noun", "loài"), ("predator", "noun", "động vật săn mồi"), ("prey", "noun", "con mồi"), ("migrate", "verb", "di cư")],
        "B2": [("biodiversity", "noun", "đa dạng sinh học"), ("endangered", "adjective", "có nguy cơ tuyệt chủng"), ("conservation", "noun", "sự bảo tồn"), ("ecosystem", "noun", "hệ sinh thái"), ("nocturnal", "adjective", "hoạt động về đêm")],
    },
    "daily-routines": {
        "A1": [("wake up", "verb", "thức dậy"), ("sleep", "verb", "ngủ"), ("eat", "verb", "ăn"), ("work", "verb", "làm việc"), ("home", "noun", "nhà")],
        "A2": [("shower", "noun", "việc tắm vòi sen"), ("brush", "verb", "chải"), ("commute", "verb", "đi làm/đi học hằng ngày"), ("usually", "adverb", "thường xuyên"), ("weekend", "noun", "cuối tuần")],
        "B1": [("routine", "noun", "thói quen hằng ngày"), ("schedule", "noun", "lịch trình"), ("errand", "noun", "việc vặt"), ("prepare", "verb", "chuẩn bị"), ("habit", "noun", "thói quen")],
        "B2": [("prioritize", "verb", "ưu tiên"), ("productivity", "noun", "năng suất"), ("consistency", "noun", "sự nhất quán"), ("distraction", "noun", "sự xao nhãng"), ("self-discipline", "noun", "tính tự kỷ luật")],
    },
    "clothes": {
        "A1": [("shirt", "noun", "áo sơ mi"), ("dress", "noun", "váy"), ("shoe", "noun", "giày"), ("coat", "noun", "áo khoác"), ("hat", "noun", "mũ")],
        "A2": [("size", "noun", "kích cỡ"), ("try on", "verb", "mặc thử"), ("pocket", "noun", "túi áo/quần"), ("comfortable", "adjective", "thoải mái"), ("cheap", "adjective", "rẻ")],
        "B1": [("fabric", "noun", "vải"), ("casual", "adjective", "thường ngày"), ("formal", "adjective", "trang trọng"), ("fit", "verb", "vừa vặn"), ("pattern", "noun", "hoa văn")],
        "B2": [("tailored", "adjective", "được may đo"), ("durable", "adjective", "bền"), ("garment", "noun", "quần áo"), ("trend", "noun", "xu hướng"), ("ethical fashion", "noun", "thời trang có đạo đức")],
    },
    "weather": {
        "A1": [("sunny", "adjective", "có nắng"), ("rain", "noun", "mưa"), ("hot", "adjective", "nóng"), ("cold", "adjective", "lạnh"), ("wind", "noun", "gió")],
        "A2": [("cloudy", "adjective", "nhiều mây"), ("storm", "noun", "bão"), ("temperature", "noun", "nhiệt độ"), ("forecast", "noun", "dự báo"), ("season", "noun", "mùa")],
        "B1": [("humidity", "noun", "độ ẩm"), ("heatwave", "noun", "đợt nắng nóng"), ("drizzle", "noun", "mưa phùn"), ("mild", "adjective", "ôn hòa"), ("freeze", "verb", "đóng băng")],
        "B2": [("climate", "noun", "khí hậu"), ("drought", "noun", "hạn hán"), ("flood", "noun", "lũ lụt"), ("meteorologist", "noun", "nhà khí tượng học"), ("unpredictable", "adjective", "khó dự đoán")],
    },
    "transportation": {
        "A1": [("car", "noun", "ô tô"), ("bus", "noun", "xe buýt"), ("train", "noun", "tàu hỏa"), ("bike", "noun", "xe đạp"), ("ticket", "noun", "vé")],
        "A2": [("station", "noun", "nhà ga"), ("airport", "noun", "sân bay"), ("journey", "noun", "hành trình"), ("passenger", "noun", "hành khách"), ("arrive", "verb", "đến nơi")],
        "B1": [("vehicle", "noun", "phương tiện"), ("traffic jam", "noun", "kẹt xe"), ("route", "noun", "tuyến đường"), ("departure", "noun", "sự khởi hành"), ("public transport", "noun", "giao thông công cộng")],
        "B2": [("infrastructure", "noun", "cơ sở hạ tầng"), ("emission", "noun", "khí thải"), ("commuter", "noun", "người đi làm xa"), ("congestion", "noun", "sự tắc nghẽn"), ("navigation", "noun", "sự định hướng")],
    },
    "house-and-furniture": {
        "A1": [("room", "noun", "phòng"), ("bed", "noun", "giường"), ("chair", "noun", "ghế"), ("table", "noun", "bàn"), ("door", "noun", "cửa")],
        "A2": [("kitchen", "noun", "nhà bếp"), ("bathroom", "noun", "phòng tắm"), ("sofa", "noun", "ghế sofa"), ("lamp", "noun", "đèn"), ("rent", "verb", "thuê")],
        "B1": [("apartment", "noun", "căn hộ"), ("furniture", "noun", "đồ nội thất"), ("decorate", "verb", "trang trí"), ("spacious", "adjective", "rộng rãi"), ("neighbourhood", "noun", "khu dân cư")],
        "B2": [("renovate", "verb", "cải tạo"), ("property", "noun", "bất động sản"), ("layout", "noun", "bố cục"), ("insulation", "noun", "vật liệu cách nhiệt"), ("minimalist", "adjective", "tối giản")],
    },
    "hobbies": {
        "A1": [("music", "noun", "âm nhạc"), ("game", "noun", "trò chơi"), ("sport", "noun", "thể thao"), ("dance", "verb", "nhảy múa"), ("draw", "verb", "vẽ")],
        "A2": [("collect", "verb", "sưu tầm"), ("painting", "noun", "bức tranh; việc vẽ"), ("guitar", "noun", "đàn ghi-ta"), ("free time", "noun", "thời gian rảnh"), ("practice", "verb", "luyện tập")],
        "B1": [("creative", "adjective", "sáng tạo"), ("competition", "noun", "cuộc thi"), ("performance", "noun", "buổi biểu diễn"), ("photography", "noun", "nhiếp ảnh"), ("improve", "verb", "cải thiện")],
        "B2": [("craftsmanship", "noun", "tay nghề thủ công"), ("recreational", "adjective", "mang tính giải trí"), ("dedication", "noun", "sự cống hiến"), ("amateur", "noun", "người nghiệp dư"), ("fulfilling", "adjective", "đem lại thỏa mãn")],
    },
    "travel": {
        "A1": [("hotel", "noun", "khách sạn"), ("map", "noun", "bản đồ"), ("beach", "noun", "bãi biển"), ("city", "noun", "thành phố"), ("visit", "verb", "thăm")],
        "A2": [("luggage", "noun", "hành lý"), ("tourist", "noun", "du khách"), ("passport", "noun", "hộ chiếu"), ("guide", "noun", "hướng dẫn viên"), ("souvenir", "noun", "quà lưu niệm")],
        "B1": [("destination", "noun", "điểm đến"), ("itinerary", "noun", "lịch trình du lịch"), ("accommodation", "noun", "chỗ ở"), ("explore", "verb", "khám phá"), ("landmark", "noun", "địa danh")],
        "B2": [("expedition", "noun", "chuyến thám hiểm"), ("cultural immersion", "noun", "sự hòa mình vào văn hóa"), ("sustainable tourism", "noun", "du lịch bền vững"), ("remote", "adjective", "xa xôi"), ("overcrowded", "adjective", "quá đông đúc")],
    },
    "health": {
        "A1": [("body", "noun", "cơ thể"), ("head", "noun", "đầu"), ("doctor", "noun", "bác sĩ"), ("sick", "adjective", "ốm"), ("pain", "noun", "cơn đau")],
        "A2": [("medicine", "noun", "thuốc"), ("fever", "noun", "sốt"), ("exercise", "noun", "bài tập thể dục"), ("healthy", "adjective", "khỏe mạnh"), ("appointment", "noun", "cuộc hẹn")],
        "B1": [("symptom", "noun", "triệu chứng"), ("treatment", "noun", "sự điều trị"), ("recover", "verb", "hồi phục"), ("balanced diet", "noun", "chế độ ăn cân bằng"), ("mental health", "noun", "sức khỏe tinh thần")],
        "B2": [("diagnosis", "noun", "chẩn đoán"), ("prevention", "noun", "sự phòng ngừa"), ("chronic", "adjective", "mãn tính"), ("well-being", "noun", "sự khỏe mạnh"), ("rehabilitation", "noun", "sự phục hồi chức năng")],
    },
    "technology": {
        "A1": [("phone", "noun", "điện thoại"), ("computer", "noun", "máy tính"), ("email", "noun", "thư điện tử"), ("screen", "noun", "màn hình"), ("click", "verb", "nhấp chuột")],
        "A2": [("website", "noun", "trang web"), ("password", "noun", "mật khẩu"), ("download", "verb", "tải xuống"), ("battery", "noun", "pin"), ("message", "noun", "tin nhắn")],
        "B1": [("software", "noun", "phần mềm"), ("device", "noun", "thiết bị"), ("update", "verb", "cập nhật"), ("privacy", "noun", "quyền riêng tư"), ("connection", "noun", "kết nối")],
        "B2": [("algorithm", "noun", "thuật toán"), ("automation", "noun", "tự động hóa"), ("cybersecurity", "noun", "an ninh mạng"), ("interface", "noun", "giao diện"), ("data-driven", "adjective", "dựa trên dữ liệu")],
    },
    "environment": {
        "A1": [("tree", "noun", "cây"), ("river", "noun", "sông"), ("flower", "noun", "hoa"), ("clean", "adjective", "sạch"), ("nature", "noun", "thiên nhiên")],
        "A2": [("pollution", "noun", "ô nhiễm"), ("recycle", "verb", "tái chế"), ("plastic", "noun", "nhựa"), ("forest", "noun", "rừng"), ("save energy", "verb", "tiết kiệm năng lượng")],
        "B1": [("waste", "noun", "rác thải"), ("renewable", "adjective", "có thể tái tạo"), ("protect", "verb", "bảo vệ"), ("carbon footprint", "noun", "dấu chân carbon"), ("wildlife", "noun", "động vật hoang dã")],
        "B2": [("sustainability", "noun", "tính bền vững"), ("deforestation", "noun", "nạn phá rừng"), ("biodiversity loss", "noun", "suy giảm đa dạng sinh học"), ("climate policy", "noun", "chính sách khí hậu"), ("ecological", "adjective", "thuộc sinh thái")],
    },
    "education": {
        "A1": [("learn", "verb", "học"), ("read", "verb", "đọc"), ("write", "verb", "viết"), ("answer", "noun", "câu trả lời"), ("question", "noun", "câu hỏi")],
        "A2": [("course", "noun", "khóa học"), ("skill", "noun", "kỹ năng"), ("training", "noun", "sự đào tạo"), ("mistake", "noun", "lỗi sai"), ("explain", "verb", "giải thích")],
        "B1": [("knowledge", "noun", "kiến thức"), ("progress", "noun", "sự tiến bộ"), ("feedback", "noun", "phản hồi"), ("motivation", "noun", "động lực"), ("independent study", "noun", "tự học")],
        "B2": [("pedagogy", "noun", "phương pháp sư phạm"), ("critical thinking", "noun", "tư duy phản biện"), ("lifelong learning", "noun", "học tập suốt đời"), ("literacy", "noun", "khả năng đọc viết"), ("evaluate", "verb", "đánh giá")],
    },
    "jobs-and-careers": {
        "A1": [("job", "noun", "công việc"), ("worker", "noun", "người lao động"), ("office", "noun", "văn phòng"), ("boss", "noun", "sếp"), ("money", "noun", "tiền")],
        "A2": [("career", "noun", "sự nghiệp"), ("salary", "noun", "lương"), ("interview", "noun", "phỏng vấn"), ("meeting", "noun", "cuộc họp"), ("customer", "noun", "khách hàng")],
        "B1": [("colleague", "noun", "đồng nghiệp"), ("responsibility", "noun", "trách nhiệm"), ("deadline", "noun", "hạn chót"), ("promotion", "noun", "sự thăng chức"), ("apply for", "verb", "ứng tuyển")],
        "B2": [("entrepreneur", "noun", "doanh nhân"), ("workforce", "noun", "lực lượng lao động"), ("leadership", "noun", "khả năng lãnh đạo"), ("negotiate", "verb", "đàm phán"), ("professional development", "noun", "phát triển chuyên môn")],
    },
    "culture": {
        "A1": [("song", "noun", "bài hát"), ("art", "noun", "nghệ thuật"), ("festival", "noun", "lễ hội"), ("food", "noun", "ẩm thực; thức ăn"), ("language", "noun", "ngôn ngữ")],
        "A2": [("custom", "noun", "phong tục"), ("tradition", "noun", "truyền thống"), ("museum", "noun", "bảo tàng"), ("holiday", "noun", "ngày lễ"), ("celebrate", "verb", "ăn mừng")],
        "B1": [("identity", "noun", "bản sắc"), ("heritage", "noun", "di sản"), ("belief", "noun", "niềm tin"), ("symbol", "noun", "biểu tượng"), ("respect", "verb", "tôn trọng")],
        "B2": [("multicultural", "adjective", "đa văn hóa"), ("assimilation", "noun", "sự đồng hóa"), ("cultural exchange", "noun", "trao đổi văn hóa"), ("stereotype", "noun", "khuôn mẫu"), ("preserve", "verb", "gìn giữ")],
    },
    "science": {
        "A1": [("earth", "noun", "trái đất"), ("space", "noun", "không gian vũ trụ"), ("plant", "noun", "thực vật"), ("light", "noun", "ánh sáng"), ("rock", "noun", "đá")],
        "A2": [("experiment", "noun", "thí nghiệm"), ("energy", "noun", "năng lượng"), ("material", "noun", "vật liệu"), ("measure", "verb", "đo lường"), ("result", "noun", "kết quả")],
        "B1": [("research", "noun", "nghiên cứu"), ("evidence", "noun", "bằng chứng"), ("theory", "noun", "lý thuyết"), ("chemical", "adjective", "thuộc hóa học"), ("observe", "verb", "quan sát")],
        "B2": [("hypothesis", "noun", "giả thuyết"), ("innovation", "noun", "sự đổi mới"), ("genetic", "adjective", "thuộc di truyền"), ("quantitative", "adjective", "định lượng"), ("breakthrough", "noun", "bước đột phá")],
    },
}


def normalize_vocab_word(word: str) -> str:
    normalized = WORD_RE.sub("", (word or "").strip().lower())
    if len(normalized) > 4 and normalized.endswith("ies"):
        return f"{normalized[:-3]}y"
    if len(normalized) > 4 and normalized.endswith(("ses", "xes", "zes", "ches", "shes")):
        return normalized[:-2]
    if len(normalized) > 3 and normalized.endswith("s") and not normalized.endswith("ss"):
        return normalized[:-1]
    return normalized


def definition_for(word: str, topic_name: str) -> str:
    return f"A vocabulary item for talking about {topic_name.lower()}."


def example_for(word: str, topic_name: str, topic_slug: str = "", part_of_speech: str = "") -> str:
    return build_vocabulary_example(
        word,
        topic_slug=topic_slug,
        topic_name=topic_name,
        part_of_speech=part_of_speech,
    )


def content_hash(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()


def validate_dataset() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    seen_lemmas: dict[str, str] = {}
    for topic_slug, by_level in CURATED_VOCAB.items():
        for level, entries in by_level.items():
            if level not in LEVELS:
                raise ValueError(f"Unsupported CEFR level: {level}")
            for word, part_of_speech, meaning_vi in entries:
                lemma = normalize_vocab_word(word)
                part_of_speech = infer_vocabulary_part_of_speech(
                    word,
                    topic_slug=topic_slug,
                    part_of_speech=part_of_speech,
                )
                if not lemma:
                    raise ValueError(f"Empty normalized word for {word!r}")
                previous = seen_lemmas.get(lemma)
                if previous:
                    raise ValueError(f"Duplicate normalized lemma {lemma!r}: {previous} and {topic_slug}/{level}/{word}")
                seen_lemmas[lemma] = f"{topic_slug}/{level}/{word}"
                rows.append(
                    {
                        "topic_slug": topic_slug,
                        "level": level,
                        "word": word,
                        "normalized_word": lemma,
                        "type": part_of_speech,
                        "meaning": meaning_vi,
                    }
                )
    return rows


def main() -> None:
    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    rows = validate_dataset()
    backup_dir = Path(__file__).resolve().parent / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    backup_path = backup_dir / f"english_quiz_data_backup_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.json"

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            backup: dict[str, Any] = {"created_at": datetime.now(UTC).isoformat(), "tables": {}}
            for table in ("quiz_bank_options", "quiz_bank_questions", "reading_passages", "dictionary_word_topics", "dictionary_words"):
                cur.execute(f"select * from {table}")
                backup["tables"][table] = [dict(row) for row in cur.fetchall()]
            backup_path.write_text(json.dumps(backup, ensure_ascii=False, indent=2, default=str), encoding="utf-8")

            cur.execute(
                """
                update quiz_session_questions
                set bank_question_id = null,
                    passage_id = null,
                    dictionary_word_id = null
                where bank_question_id is not null
                   or passage_id is not null
                   or dictionary_word_id is not null
                """
            )
            detached_session_questions = cur.rowcount

            cur.execute("delete from quiz_bank_options")
            deleted_options = cur.rowcount
            cur.execute("delete from quiz_bank_questions")
            deleted_questions = cur.rowcount
            cur.execute("delete from reading_passages")
            deleted_passages = cur.rowcount
            cur.execute("delete from dictionary_word_topics")
            deleted_word_topics = cur.rowcount

            cur.execute("delete from dictionary_words")
            deleted_dictionary = cur.rowcount
            archived_dictionary = 0

            cur.execute("select id::text, slug, name from quiz_topics where is_active = true")
            topics = {row["slug"]: dict(row) for row in cur.fetchall()}
            missing_topics = sorted(set(CURATED_VOCAB) - set(topics))
            if missing_topics:
                raise RuntimeError(f"Missing quiz topics: {', '.join(missing_topics)}")

            inserted_dictionary = 0
            inserted_questions = 0
            inserted_word_topics = 0
            for row in rows:
                topic = topics[row["topic_slug"]]
                level = row["level"]
                topic_name = topic["name"]
                example = example_for(row["word"], topic_name, row["topic_slug"], row["type"])
                definition_en = definition_for(row["word"], topic_name)
                external_id = f"curated-vocab:{row['topic_slug']}:{level}:{row['normalized_word']}"
                hash_value = content_hash(external_id, row["word"], row["meaning"], level)

                cur.execute(
                    """
                    insert into dictionary_words (
                      word, type, meaning, example, pronunciation, difficulty_level, is_active,
                      normalized_word, cefr_level, definition_en, meaning_vi, status, tags,
                      created_at, updated_at
                    )
                    values (%s, %s, %s, %s, %s, %s, true, %s, %s, %s, %s, 'published', %s::jsonb, now(), now())
                    returning id::text
                    """,
                    (
                        row["word"],
                        row["type"],
                        row["meaning"],
                        example,
                        "",
                        DIFFICULTY_BY_LEVEL[level],
                        row["normalized_word"],
                        level,
                        definition_en,
                        row["meaning"],
                        json.dumps([row["topic_slug"], level, "curated"], ensure_ascii=False),
                    ),
                )
                dictionary_word_id = cur.fetchone()["id"]
                inserted_dictionary += 1

                cur.execute(
                    """
                    insert into dictionary_word_topics (dictionary_word_id, topic_id, is_primary, created_at)
                    values (%s::uuid, %s::uuid, true, now())
                    """,
                    (dictionary_word_id, topic["id"]),
                )
                inserted_word_topics += cur.rowcount

                cur.execute(
                    """
                    insert into quiz_bank_questions (
                      topic_id, dictionary_word_id, cefr_level, skill, interaction_type, subtype,
                      instruction, question_text, explanation, difficulty, question_payload,
                      correct_answer_payload, status, external_id, content_hash, created_at, updated_at
                    )
                    values (
                      %s::uuid, %s::uuid, %s, 'vocabulary', 'multiple_choice', 'flashcard',
                      %s, %s, %s, %s, %s::jsonb, %s::jsonb, 'published', %s, %s, now(), now()
                    )
                    """,
                    (
                        topic["id"],
                        dictionary_word_id,
                        level,
                        "Tap the card to see the Vietnamese meaning.",
                        row["word"],
                        example,
                        DIFFICULTY_SCORE[level],
                        json.dumps(
                            {
                                "frontText": row["word"],
                                "topic": row["topic_slug"],
                                "partOfSpeech": row["type"],
                                "example": example,
                            },
                            ensure_ascii=False,
                        ),
                        json.dumps({"answer": row["meaning"], "normalizedWord": row["normalized_word"]}, ensure_ascii=False),
                        external_id,
                        hash_value,
                    ),
                )
                inserted_questions += cur.rowcount

        conn.commit()

    print(f"backup_path={backup_path}")
    print(f"curated_words={len(rows)}")
    print(f"detached_session_questions={detached_session_questions}")
    print(f"deleted_quiz_bank_options={deleted_options}")
    print(f"deleted_quiz_bank_questions={deleted_questions}")
    print(f"deleted_reading_passages={deleted_passages}")
    print(f"deleted_dictionary_word_topics={deleted_word_topics}")
    print(f"deleted_dictionary_words={deleted_dictionary}")
    print(f"archived_dictionary_words={archived_dictionary}")
    print(f"inserted_dictionary_words={inserted_dictionary}")
    print(f"inserted_dictionary_word_topics={inserted_word_topics}")
    print(f"inserted_quiz_bank_questions={inserted_questions}")


if __name__ == "__main__":
    main()
