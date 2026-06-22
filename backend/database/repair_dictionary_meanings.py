from __future__ import annotations

from backend.core.config import settings

import psycopg
from psycopg.rows import dict_row


TRANSLATIONS: dict[str, str] = {
    "ability": "khả năng",
    "abiotic": "phi sinh học",
    "absence": "sự vắng mặt",
    "accessories": "phụ kiện",
    "accordance": "sự phù hợp",
    "according": "theo",
    "achieve": "đạt được",
    "activities": "hoạt động",
    "activity": "hoạt động",
    "acts": "hành động",
    "adapt": "thích nghi",
    "adapted": "đã thích nghi",
    "adaptive": "có tính thích nghi",
    "adding": "việc thêm vào",
    "additives": "phụ gia",
    "adults": "người lớn",
    "adventure": "cuộc phiêu lưu",
    "affect": "ảnh hưởng",
    "affected": "bị ảnh hưởng",
    "affects": "ảnh hưởng đến",
    "afford": "có đủ khả năng chi trả",
    "africa": "Châu Phi",
    "again": "lại",
    "airplane": "máy bay",
    "airplanes": "máy bay",
    "airports": "sân bay",
    "alcoholic": "có cồn",
    "allows": "cho phép",
    "along": "dọc theo",
    "ambipolar": "lưỡng cực",
    "america": "Châu Mỹ",
    "american": "người Mỹ; thuộc Mỹ",
    "among": "giữa; trong số",
    "amounts": "lượng; số lượng",
    "ancient": "cổ đại",
    "animals": "động vật",
    "another": "một cái khác",
    "anthropologist": "nhà nhân học",
    "anthropologists": "các nhà nhân học",
    "anthropology": "nhân học",
    "antioxidants": "chất chống oxy hóa",
    "antiques": "đồ cổ",
    "anxiety": "sự lo âu",
    "apart": "tách rời",
    "appetizer": "món khai vị",
    "appetizers": "món khai vị",
    "apple": "quả táo",
    "areas": "khu vực",
    "around": "xung quanh",
    "arrange": "sắp xếp",
    "articles": "bài viết; vật phẩm",
    "arts": "nghệ thuật",
    "artwork": "tác phẩm nghệ thuật",
    "aside": "sang một bên",
    "aspects": "khía cạnh",
    "astronomy": "thiên văn học",
    "atmosphere": "bầu khí quyển",
    "atmospheric": "thuộc khí quyển",
    "avoid": "tránh",
    "banana": "quả chuối",
    "bans": "lệnh cấm",
    "base": "cơ sở; nền tảng",
    "basic": "cơ bản",
    "beach": "bãi biển",
    "became": "đã trở thành",
    "become": "trở thành",
    "been": "đã từng",
    "beer": "bia",
    "being": "sinh vật; sự tồn tại",
    "beings": "sinh vật",
    "better": "tốt hơn",
    "billie": "Billie",
    "biological": "thuộc sinh học",
    "biologists": "các nhà sinh vật học",
    "bison": "bò rừng",
    "bodies": "cơ thể",
    "books": "sách",
    "both": "cả hai",
    "bother": "làm phiền",
    "bound": "bị ràng buộc; hướng tới",
    "bread": "bánh mì",
    "break": "nghỉ; phá vỡ",
    "breakfast": "bữa sáng",
    "brothers": "anh em trai",
    "buildings": "tòa nhà",
    "burning": "sự cháy; đang cháy",
    "cable": "dây cáp",
    "called": "được gọi là",
    "came": "đã đến",
    "camping": "cắm trại",
    "canals": "kênh đào",
    "cannot": "không thể",
    "captain": "thuyền trưởng; đội trưởng",
    "carbohydrates": "carbohydrate; chất bột đường",
    "cared": "đã chăm sóc",
    "cars": "ô tô",
    "cases": "trường hợp; ca bệnh",
    "catching": "bắt; lây nhiễm",
    "catechism": "giáo lý vấn đáp",
    "catholic": "Công giáo",
    "causes": "nguyên nhân; gây ra",
    "cells": "tế bào",
    "century": "thế kỷ",
    "certain": "nhất định; chắc chắn",
    "chance": "cơ hội",
    "changed": "đã thay đổi",
    "changes": "thay đổi",
    "changing": "đang thay đổi",
    "charged": "được sạc; bị buộc tội",
    "cheaper": "rẻ hơn",
    "cheese": "phô mai",
    "children": "trẻ em",
    "chopsticks": "đũa",
    "circulation": "sự lưu thông",
    "classroom": "lớp học",
    "climate": "khí hậu",
    "clothes": "quần áo",
    "clothing": "quần áo",
    "club": "câu lạc bộ",
    "clubs": "câu lạc bộ",
    "coats": "áo khoác",
    "collect": "sưu tầm; thu thập",
    "collecting": "việc sưu tầm; thu thập",
    "colleges": "trường cao đẳng; đại học",
    "collinson": "Collinson",
    "color": "màu sắc",
    "comes": "đến; xuất hiện",
    "common": "phổ biến; chung",
    "communication": "giao tiếp; truyền thông",
    "companies": "công ty",
    "computer": "máy tính",
    "conditions": "điều kiện; tình trạng",
    "contains": "chứa",
    "continue": "tiếp tục",
    "control": "kiểm soát",
    "coral": "san hô",
    "countries": "quốc gia",
    "crafts": "đồ thủ công; nghề thủ công",
    "crane": "cần cẩu; sếu",
    "credits": "tín chỉ; công lao",
    "cultural": "thuộc văn hóa",
    "culture": "văn hóa",
    "cultures": "các nền văn hóa",
    "damage": "thiệt hại; gây hại",
    "decorations": "đồ trang trí",
    "deforestation": "nạn phá rừng",
    "degree": "bằng cấp; mức độ",
    "dermatologist": "bác sĩ da liễu",
    "designed": "được thiết kế",
    "destinations": "điểm đến",
    "development": "sự phát triển",
    "diagnose": "chẩn đoán",
    "dinner": "bữa tối",
    "discovery": "sự khám phá",
    "disease": "bệnh",
    "diseases": "bệnh tật",
    "diving": "lặn",
    "docks": "bến tàu",
    "does": "làm; thực hiện",
    "doing": "việc làm; đang làm",
    "driver's": "của người lái xe",
    "during": "trong suốt",
    "each": "mỗi",
    "earn": "kiếm được",
    "easier": "dễ hơn",
    "eaten": "đã ăn",
    "eating": "việc ăn uống",
    "economic": "thuộc kinh tế",
    "education": "giáo dục",
    "educational": "thuộc giáo dục",
    "electric": "điện",
    "electromagnetic": "điện từ",
    "elements": "yếu tố; nguyên tố",
    "else": "khác",
    "empire": "đế chế",
    "employer": "người sử dụng lao động",
    "endurance": "sức bền",
    "engineers": "kỹ sư",
    "enjoy": "thưởng thức; thích",
    "environments": "môi trường",
    "especially": "đặc biệt là",
    "established": "được thành lập",
    "estimates": "ước tính",
    "etymology": "từ nguyên học",
    "eukaryotes": "sinh vật nhân thực",
    "europe": "Châu Âu",
    "even": "thậm chí; ngay cả",
    "experiments": "thí nghiệm",
    "expression": "sự biểu đạt; biểu thức",
    "factors": "yếu tố",
    "falls": "thác nước; rơi",
    "families": "gia đình",
    "family": "gia đình",
    "fashion": "thời trang",
    "feel": "cảm thấy",
    "feelings": "cảm xúc",
    "field": "lĩnh vực; cánh đồng",
    "fields": "lĩnh vực; cánh đồng",
    "firefighter": "lính cứu hỏa",
    "fires": "đám cháy; lửa",
    "first": "đầu tiên",
    "flying": "bay",
    "foods": "thực phẩm",
    "found": "được tìm thấy; đã tìm thấy",
    "four": "bốn",
    "fungi": "nấm",
    "games": "trò chơi",
    "genetics": "di truyền học",
    "geysers": "mạch nước phun",
    "globalization": "toàn cầu hóa",
    "goals": "mục tiêu",
    "going": "đi; đang diễn ra",
    "golden": "màu vàng; bằng vàng",
    "goods": "hàng hóa",
    "gravity": "trọng lực",
    "greek": "Hy Lạp",
    "green": "màu xanh lá",
    "green-eyed": "mắt xanh; ghen tị",
    "greenhorn": "người non kinh nghiệm",
    "groups": "nhóm",
    "helped": "đã giúp",
    "hobbies": "sở thích",
    "hobby": "sở thích",
    "home": "nhà",
    "houses": "nhà",
    "human": "con người; thuộc con người",
    "humans": "con người",
    "hundreds": "hàng trăm",
    "hypotheses": "giả thuyết",
    "ideas": "ý tưởng",
    "include": "bao gồm",
    "includes": "bao gồm",
    "increase": "tăng lên",
    "individual": "cá nhân",
    "industry": "ngành công nghiệp",
    "interactions": "sự tương tác",
    "interacts": "tương tác",
    "international": "quốc tế",
    "internet": "internet",
    "inventions": "phát minh",
    "invertebrates": "động vật không xương sống",
    "involve": "liên quan đến",
    "islamic": "Hồi giáo",
    "japanese": "Nhật Bản; tiếng Nhật",
    "jobs": "công việc",
    "kingdom": "vương quốc",
    "knowing": "việc biết; hiểu biết",
    "knowledge": "kiến thức",
    "known": "được biết đến",
    "land": "đất liền; đất",
    "largest": "lớn nhất",
    "last": "cuối cùng; vừa qua",
    "later": "sau đó",
    "leadership": "khả năng lãnh đạo",
    "learners": "người học",
    "lets": "cho phép",
    "levels": "cấp độ",
    "lice": "chấy; rận",
    "life": "sự sống; cuộc sống",
    "lighthouse": "ngọn hải đăng",
    "like": "thích; giống như",
    "litter": "rác; xả rác",
    "lives": "cuộc sống; sống",
    "living": "đang sống; sự sống",
    "local": "địa phương",
    "location": "địa điểm",
    "looked": "đã nhìn",
    "louse": "con rận",
    "lunch": "bữa trưa",
    "machines": "máy móc",
    "made": "được làm; đã làm",
    "makeup": "đồ trang điểm; sự cấu tạo",
    "making": "việc làm; tạo ra",
    "many": "nhiều",
    "materials": "vật liệu",
    "meals": "bữa ăn",
    "mean": "có nghĩa là",
    "means": "phương tiện; có nghĩa là",
    "measure": "đo lường",
    "meat": "thịt",
    "meetings": "cuộc họp",
    "members": "thành viên",
    "mental": "thuộc tinh thần",
    "meters": "mét",
    "methods": "phương pháp",
    "milk": "sữa",
    "million": "triệu",
    "mission": "sứ mệnh; nhiệm vụ",
    "model": "mô hình",
    "model-building": "việc xây dựng mô hình",
    "modern": "hiện đại",
    "monster": "quái vật",
    "musical": "thuộc âm nhạc",
    "must": "phải",
    "naked": "khỏa thân; trần trụi",
    "nasa": "NASA",
    "national": "quốc gia",
    "natural": "tự nhiên",
    "non-living": "không sống; vô sinh",
    "normal": "bình thường",
    "north": "phía bắc",
    "nuclear": "hạt nhân",
    "nutrition": "dinh dưỡng",
    "oars": "mái chèo",
    "often": "thường xuyên",
    "only": "chỉ; duy nhất",
    "operations": "hoạt động; thao tác",
    "organism": "sinh vật",
    "organization": "tổ chức",
    "orville": "Orville",
    "others": "những người/cái khác",
    "particles": "hạt",
    "parts": "bộ phận",
    "passed": "đã vượt qua; đã trôi qua",
    "person's": "của một người",
    "physical": "thuộc thể chất; vật lý",
    "places": "địa điểm",
    "plants": "thực vật; cây",
    "playing": "đang chơi",
    "pollution": "ô nhiễm",
    "popular": "phổ biến",
    "pressure": "áp suất; áp lực",
    "primary": "chính; tiểu học",
    "problems": "vấn đề",
    "processed": "được xử lý; chế biến",
    "products": "sản phẩm",
    "progress": "tiến bộ; tiến trình",
    "proper": "phù hợp; đúng",
    "public": "công cộng; công chúng",
    "puzzles": "câu đố",
    "railway": "đường sắt",
    "railways": "đường sắt",
    "rain": "mưa",
    "refers": "đề cập đến",
    "region": "khu vực",
    "regular": "đều đặn; thông thường",
    "religion": "tôn giáo",
    "repair": "sửa chữa",
    "reporter": "phóng viên",
    "research": "nghiên cứu",
    "resources": "tài nguyên; nguồn lực",
    "rises": "tăng lên; mọc lên",
    "roads": "đường bộ",
    "rocket": "tên lửa",
    "rooms": "phòng",
    "root": "rễ; gốc",
    "rowed": "đã chèo",
    "sailor": "thủy thủ",
    "scholars": "học giả",
    "schools": "trường học",
    "sciences": "khoa học",
    "scientific": "thuộc khoa học",
    "scientists": "nhà khoa học",
    "seaports": "cảng biển",
    "secondary": "thứ cấp; trung học",
    "separate": "riêng biệt; tách ra",
    "serve": "phục vụ",
    "serving": "khẩu phần; việc phục vụ",
    "severe": "nghiêm trọng",
    "shapes": "hình dạng",
    "share": "chia sẻ",
    "ship": "tàu",
    "shore": "bờ biển",
    "signals": "tín hiệu",
    "single-parent": "đơn thân",
    "snow": "tuyết",
    "social": "xã hội",
    "soil": "đất",
    "someone": "ai đó",
    "something": "điều gì đó",
    "special": "đặc biệt",
    "states": "tiểu bang; trạng thái",
    "stations": "nhà ga; trạm",
    "step": "bước",
    "struct": "cấu trúc",
    "students": "học sinh; sinh viên",
    "studying": "việc học; đang học",
    "styles": "phong cách",
    "subjects": "môn học; chủ đề",
    "suffixes": "hậu tố",
    "sunlight": "ánh sáng mặt trời",
    "systems": "hệ thống",
    "tattoos": "hình xăm",
    "teach": "dạy",
    "technology": "công nghệ",
    "them": "họ; chúng",
    "thick": "dày",
    "things": "đồ vật; sự việc",
    "thought": "suy nghĩ; đã nghĩ",
    "toilet": "nhà vệ sinh",
    "tourism": "du lịch",
    "tourists": "du khách",
    "traffic": "giao thông",
    "train": "tàu hỏa; huấn luyện",
    "trains": "tàu hỏa",
    "types": "loại",
    "university": "trường đại học",
    "used": "được sử dụng; đã dùng",
    "uses": "công dụng; sử dụng",
    "utensils": "dụng cụ",
    "vegetables": "rau củ",
    "vehicles": "phương tiện",
    "vertebrates": "động vật có xương sống",
    "vocabulary": "từ vựng",
    "water": "nước",
    "wave": "sóng; vẫy tay",
    "waves": "sóng",
    "ways": "cách; con đường",
    "weather": "thời tiết",
    "well-being": "sức khỏe; sự an lành",
    "wilbur": "Wilbur",
    "wild": "hoang dã",
    "will": "sẽ; ý chí",
    "wind": "gió",
    "within": "bên trong; trong vòng",
    "without": "không có",
    "words": "từ",
    "worn": "được mặc; bị mòn",
    "wright": "Wright",
    "writing": "việc viết; chữ viết",
    "years": "năm",
    "yellowstone": "Yellowstone",
}


def fetch_existing_good(cur) -> dict[str, dict[str, str]]:
    cur.execute(
        """
        select distinct on (lower(word))
          lower(word) as word_key,
          id::text as id,
          meaning,
          nullif(type, 'unknown') as type,
          nullif(pronunciation, '') as pronunciation
        from dictionary_words
        where meaning not ilike 'Needs Vietnamese review%'
          and is_active = true
        order by lower(word),
          case when nullif(type, 'unknown') is not null then 0 else 1 end,
          updated_at desc
        """
    )
    return {row["word_key"]: dict(row) for row in cur.fetchall()}


def main() -> None:
    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select id::text, lower(word) as word_key, word, type, example, pronunciation, difficulty_level
                from dictionary_words
                where meaning ilike 'Needs Vietnamese review%'
                order by lower(word), id
                """
            )
            bad_rows = [dict(row) for row in cur.fetchall()]
            by_word: dict[str, list[dict[str, str]]] = {}
            for row in bad_rows:
                by_word.setdefault(row["word_key"], []).append(row)

            good = fetch_existing_good(cur)
            missing = sorted(word for word in by_word if word not in good and word not in TRANSLATIONS)
            if missing:
                raise RuntimeError(f"Missing translations for {len(missing)} words: {', '.join(missing)}")

            repointed_bank = 0
            repointed_sessions = 0
            updated_canonical = 0
            deleted_duplicates = 0

            for word_key, rows in by_word.items():
                if word_key in good:
                    canonical_id = good[word_key]["id"]
                else:
                    canonical = rows[0]
                    canonical_id = canonical["id"]
                    cur.execute(
                        """
                        update dictionary_words
                        set meaning = %s,
                            type = case when type = 'unknown' then '' else type end,
                            updated_at = now()
                        where id = %s::uuid
                        """,
                        (TRANSLATIONS[word_key], canonical_id),
                    )
                    updated_canonical += cur.rowcount

                bad_ids = [row["id"] for row in rows if row["id"] != canonical_id]
                all_ids = [row["id"] for row in rows]

                cur.execute(
                    """
                    update quiz_bank_questions
                    set dictionary_word_id = %s::uuid
                    where dictionary_word_id = any(%s::uuid[])
                    """,
                    (canonical_id, all_ids),
                )
                repointed_bank += cur.rowcount

                cur.execute(
                    """
                    update quiz_session_questions
                    set dictionary_word_id = %s::uuid
                    where dictionary_word_id = any(%s::uuid[])
                    """,
                    (canonical_id, all_ids),
                )
                repointed_sessions += cur.rowcount

                if bad_ids:
                    cur.execute("delete from dictionary_words where id = any(%s::uuid[])", (bad_ids,))
                    deleted_duplicates += cur.rowcount

            cur.execute("select count(*) as count from dictionary_words where meaning ilike 'Needs Vietnamese review%'")
            remaining = cur.fetchone()["count"]
            if remaining:
                raise RuntimeError(f"Repair incomplete: {remaining} placeholder rows remain")

        conn.commit()

    print(f"bad_rows_seen={len(bad_rows)}")
    print(f"unique_words_seen={len(by_word)}")
    print(f"canonical_rows_translated={updated_canonical}")
    print(f"quiz_bank_questions_repointed={repointed_bank}")
    print(f"quiz_session_questions_repointed={repointed_sessions}")
    print(f"placeholder_duplicate_rows_deleted={deleted_duplicates}")
    print("remaining_placeholders=0")


if __name__ == "__main__":
    main()
