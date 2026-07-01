from __future__ import annotations

import hashlib
import json
import re
from typing import Any

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings
from backend.database.vocabulary_examples import build_vocabulary_example, infer_vocabulary_part_of_speech


TARGET_PER_TOPIC_LEVEL = 20
LEVELS = ("A1", "A2", "B1", "B2")
DIFFICULTY_BY_LEVEL = {"A1": "a1", "A2": "a2", "B1": "b1", "B2": "b2"}
DIFFICULTY_SCORE = {"A1": 1, "A2": 2, "B1": 3, "B2": 4}
WORD_RE = re.compile(r"[^a-z0-9-]+")


TOPIC_NAMES = {
    "school": "school",
    "food-and-drinks": "food and drinks",
    "animals": "animals",
    "daily-routines": "daily routines",
    "clothes": "clothes",
    "weather": "weather",
    "transportation": "transportation",
    "house-and-furniture": "house and furniture",
    "hobbies": "hobbies",
    "travel": "travel",
    "health": "health",
    "technology": "technology",
    "environment": "environment",
    "education": "education",
    "jobs-and-careers": "jobs and careers",
    "culture": "culture",
    "science": "science",
}


SEEDS: dict[str, dict[str, list[tuple[str, str, str]]]] = {
    "school": {
        "A1": [("pencil", "noun", "bút chì"), ("pen", "noun", "bút mực"), ("desk", "noun", "bàn học"), ("board", "noun", "bảng"), ("bag", "noun", "cặp sách"), ("notebook", "noun", "vở ghi"), ("ruler", "noun", "thước kẻ"), ("eraser", "noun", "cục tẩy"), ("page", "noun", "trang sách"), ("word", "noun", "từ"), ("sentence", "noun", "câu"), ("school", "noun", "trường học"), ("classroom", "noun", "phòng học"), ("friend", "noun", "bạn bè"), ("break", "noun", "giờ nghỉ")],
        "A2": [("quiz", "noun", "bài kiểm tra ngắn"), ("project", "noun", "dự án học tập"), ("uniform", "noun", "đồng phục"), ("principal", "noun", "hiệu trưởng"), ("corridor", "noun", "hành lang"), ("cafeteria", "noun", "nhà ăn trường học"), ("science lab", "noun", "phòng thí nghiệm khoa học"), ("history", "noun", "lịch sử"), ("geography", "noun", "địa lý"), ("maths", "noun", "môn toán"), ("art class", "noun", "lớp mỹ thuật"), ("physical education", "noun", "môn thể dục"), ("mark", "noun", "điểm số"), ("term", "noun", "học kỳ"), ("study group", "noun", "nhóm học tập")],
        "B1": [("seminar", "noun", "buổi hội thảo học tập"), ("presentation", "noun", "bài thuyết trình"), ("deadline", "noun", "hạn nộp bài"), ("essay", "noun", "bài luận"), ("revision", "noun", "việc ôn tập"), ("scholarship", "noun", "học bổng"), ("tutor", "noun", "gia sư"), ("plagiarism", "noun", "đạo văn"), ("participation", "noun", "sự tham gia"), ("peer", "noun", "bạn đồng trang lứa"), ("workshop", "noun", "buổi thực hành"), ("disciplinary", "adjective", "thuộc kỷ luật"), ("submit", "verb", "nộp bài"), ("graduate", "verb", "tốt nghiệp"), ("concentrate", "verb", "tập trung")],
        "B2": [("standardized test", "noun", "bài thi chuẩn hóa"), ("educational policy", "noun", "chính sách giáo dục"), ("extracurricular", "adjective", "ngoại khóa"), ("pedagogical", "adjective", "thuộc sư phạm"), ("undergraduate", "noun", "sinh viên đại học"), ("postgraduate", "noun", "học viên sau đại học"), ("qualification", "noun", "bằng cấp"), ("accreditation", "noun", "sự kiểm định chất lượng"), ("syllabus", "noun", "đề cương môn học"), ("tuition fee", "noun", "học phí"), ("academic performance", "noun", "kết quả học tập"), ("learning outcome", "noun", "kết quả đầu ra"), ("school board", "noun", "hội đồng trường"), ("inclusive education", "noun", "giáo dục hòa nhập"), ("dropout rate", "noun", "tỷ lệ bỏ học")],
    },
    "food-and-drinks": {
        "A1": [("milk", "noun", "sữa"), ("tea", "noun", "trà"), ("coffee", "noun", "cà phê"), ("egg", "noun", "trứng"), ("meat", "noun", "thịt"), ("chicken", "noun", "thịt gà"), ("soup", "noun", "súp"), ("salad", "noun", "xa lát"), ("apple", "noun", "quả táo"), ("banana", "noun", "quả chuối"), ("orange", "noun", "quả cam"), ("cake", "noun", "bánh ngọt"), ("sugar", "noun", "đường"), ("salt", "noun", "muối"), ("juice", "noun", "nước ép")],
        "A2": [("snack", "noun", "đồ ăn nhẹ"), ("dessert", "noun", "món tráng miệng"), ("starter", "noun", "món khai vị"), ("main course", "noun", "món chính"), ("waiter", "noun", "bồi bàn nam"), ("bill", "noun", "hóa đơn"), ("order", "verb", "gọi món"), ("boil", "verb", "luộc; đun sôi"), ("fry", "verb", "chiên"), ("fresh", "adjective", "tươi"), ("spicy", "adjective", "cay"), ("sweet", "adjective", "ngọt"), ("sour", "adjective", "chua"), ("full", "adjective", "no"), ("thirsty", "adjective", "khát")],
        "B1": [("protein", "noun", "chất đạm"), ("carbohydrate", "noun", "tinh bột"), ("calorie", "noun", "calo"), ("organic", "adjective", "hữu cơ"), ("raw", "adjective", "sống; chưa nấu"), ("ripe", "adjective", "chín"), ("leftover", "noun", "đồ ăn thừa"), ("takeaway", "noun", "đồ ăn mang đi"), ("reservation", "noun", "việc đặt chỗ"), ("allergy", "noun", "dị ứng"), ("vegetarian", "noun", "người ăn chay"), ("dairy", "noun", "sản phẩm từ sữa"), ("bake", "verb", "nướng bánh"), ("steam", "verb", "hấp"), ("season", "verb", "nêm gia vị")],
        "B2": [("fermentation", "noun", "sự lên men"), ("culinary", "adjective", "thuộc nấu ăn"), ("gastronomy", "noun", "nghệ thuật ẩm thực"), ("food security", "noun", "an ninh lương thực"), ("malnutrition", "noun", "suy dinh dưỡng"), ("processed food", "noun", "thực phẩm chế biến sẵn"), ("additive", "noun", "phụ gia"), ("shelf life", "noun", "hạn sử dụng"), ("locally sourced", "adjective", "có nguồn gốc địa phương"), ("balanced diet", "noun", "chế độ ăn cân bằng"), ("fine dining", "noun", "ẩm thực cao cấp"), ("portion control", "noun", "kiểm soát khẩu phần"), ("food waste", "noun", "lãng phí thực phẩm"), ("plant-based", "adjective", "có nguồn gốc thực vật"), ("artisanal", "adjective", "làm thủ công")],
    },
    "animals": {
        "A1": [("cow", "noun", "con bò"), ("pig", "noun", "con lợn"), ("duck", "noun", "con vịt"), ("sheep", "noun", "con cừu"), ("rabbit", "noun", "con thỏ"), ("mouse", "noun", "con chuột"), ("lion", "noun", "sư tử"), ("tiger", "noun", "hổ"), ("monkey", "noun", "khỉ"), ("bear", "noun", "gấu"), ("snake", "noun", "rắn"), ("frog", "noun", "ếch"), ("animal", "noun", "động vật"), ("zoo", "noun", "sở thú"), ("farm", "noun", "trang trại")],
        "A2": [("wing", "noun", "cánh"), ("claw", "noun", "móng vuốt"), ("fur", "noun", "lông thú"), ("feather", "noun", "lông chim"), ("beak", "noun", "mỏ chim"), ("cage", "noun", "chuồng; lồng"), ("keeper", "noun", "người chăm sóc thú"), ("hunt", "verb", "săn bắt"), ("bite", "verb", "cắn"), ("bark", "verb", "sủa"), ("roar", "verb", "gầm"), ("dangerous", "adjective", "nguy hiểm"), ("gentle", "adjective", "hiền lành"), ("tiny", "adjective", "rất nhỏ"), ("aquatic", "adjective", "sống dưới nước")],
        "B1": [("mammal", "noun", "động vật có vú"), ("reptile", "noun", "bò sát"), ("amphibian", "noun", "lưỡng cư"), ("herbivore", "noun", "động vật ăn cỏ"), ("carnivore", "noun", "động vật ăn thịt"), ("omnivore", "noun", "động vật ăn tạp"), ("instinct", "noun", "bản năng"), ("territory", "noun", "lãnh thổ"), ("breed", "verb", "sinh sản"), ("adapt", "verb", "thích nghi"), ("survive", "verb", "sống sót"), ("domestic", "adjective", "được thuần hóa"), ("marine", "adjective", "thuộc biển"), ("venomous", "adjective", "có nọc độc"), ("shelter", "noun", "nơi trú ẩn")],
        "B2": [("extinction", "noun", "sự tuyệt chủng"), ("poaching", "noun", "săn trộm"), ("wildlife corridor", "noun", "hành lang động vật hoang dã"), ("captive breeding", "noun", "nhân giống trong nuôi nhốt"), ("invasive species", "noun", "loài xâm lấn"), ("population decline", "noun", "sự suy giảm quần thể"), ("animal welfare", "noun", "phúc lợi động vật"), ("camouflage", "noun", "sự ngụy trang"), ("hibernation", "noun", "sự ngủ đông"), ("symbiosis", "noun", "sự cộng sinh"), ("migration pattern", "noun", "kiểu di cư"), ("apex predator", "noun", "động vật săn mồi đầu bảng"), ("conserve", "verb", "bảo tồn"), ("threatened", "adjective", "bị đe dọa"), ("zoological", "adjective", "thuộc động vật học")],
    },
}


GENERIC_EXTRAS: dict[str, dict[str, list[tuple[str, str, str]]]] = {
    "daily-routines": {
        "A1": [("morning", "noun", "buổi sáng"), ("evening", "noun", "buổi tối"), ("night", "noun", "ban đêm"), ("day", "noun", "ngày"), ("breakfast time", "noun", "giờ ăn sáng"), ("dinner", "noun", "bữa tối"), ("wash", "verb", "rửa"), ("dress", "verb", "mặc đồ"), ("go out", "verb", "đi ra ngoài"), ("come back", "verb", "trở về"), ("sit", "verb", "ngồi"), ("stand", "verb", "đứng"), ("start", "verb", "bắt đầu"), ("finish", "verb", "kết thúc"), ("today", "noun", "hôm nay")],
        "A2": [("daily", "adjective", "hằng ngày"), ("alarm", "noun", "chuông báo thức"), ("toothbrush", "noun", "bàn chải đánh răng"), ("toothpaste", "noun", "kem đánh răng"), ("get dressed", "verb", "mặc quần áo"), ("make the bed", "verb", "dọn giường"), ("do chores", "verb", "làm việc nhà"), ("have a rest", "verb", "nghỉ ngơi"), ("take a nap", "verb", "ngủ trưa"), ("on time", "adverb", "đúng giờ"), ("late", "adjective", "muộn"), ("early", "adjective", "sớm"), ("busy", "adjective", "bận rộn"), ("relax", "verb", "thư giãn"), ("plan", "verb", "lên kế hoạch")],
        "B1": [("time management", "noun", "quản lý thời gian"), ("priority", "noun", "sự ưu tiên"), ("household task", "noun", "việc nhà"), ("appointment", "noun", "cuộc hẹn"), ("delay", "noun", "sự chậm trễ"), ("postpone", "verb", "trì hoãn"), ("organize", "verb", "sắp xếp"), ("maintain", "verb", "duy trì"), ("regularly", "adverb", "đều đặn"), ("efficient", "adjective", "hiệu quả"), ("flexible", "adjective", "linh hoạt"), ("stressful", "adjective", "căng thẳng"), ("work-life balance", "noun", "cân bằng công việc và cuộc sống"), ("reminder", "noun", "lời nhắc"), ("checklist", "noun", "danh sách việc cần làm")],
        "B2": [("procrastination", "noun", "sự trì hoãn"), ("mindfulness", "noun", "chánh niệm"), ("burnout", "noun", "kiệt sức"), ("sustainable routine", "noun", "thói quen bền vững"), ("habit formation", "noun", "sự hình thành thói quen"), ("personal workflow", "noun", "quy trình cá nhân"), ("optimize", "verb", "tối ưu hóa"), ("streamline", "verb", "hợp lý hóa"), ("multitasking", "noun", "làm nhiều việc cùng lúc"), ("accountability", "noun", "trách nhiệm giải trình"), ("resilience", "noun", "khả năng phục hồi"), ("intentional", "adjective", "có chủ đích"), ("overwhelming", "adjective", "quá tải"), ("ritual", "noun", "nghi thức thường lệ"), ("downtime", "noun", "thời gian nghỉ")],
    },
}


COMPACT_TERMS = """
clothes|A1|socks=tất;skirt=chân váy;trousers=quần dài;jeans=quần bò;shorts=quần short;sweater=áo len;jacket=áo khoác nhẹ;uniform=đồng phục;belt=thắt lưng;glove=găng tay;scarf=khăn quàng;cap=mũ lưỡi trai;boot=ủng;wear=mặc;color=màu sắc
clothes|A2|sleeve=tay áo;collar=cổ áo;button=cúc áo;zipper=khóa kéo;cotton=vải cotton;wool=len;leather=da;loose=rộng;striped=có sọc;spotted=có chấm;change clothes=thay quần áo;hang up=treo lên;laundry=đồ giặt;wardrobe=tủ quần áo;fashion=thời trang
clothes|B1|outfit=bộ trang phục;accessory=phụ kiện;designer=nhà thiết kế;brand=thương hiệu;occasion=dịp;practical=thiết thực;waterproof=chống nước;wrinkle=nếp nhăn;alteration=sự sửa đồ;seam=đường may;stitch=mũi khâu;dress code=quy định trang phục;second-hand=đồ cũ;match=phối hợp;layer=mặc nhiều lớp
clothes|B2|textile=dệt may;sustainable fashion=thời trang bền vững;fast fashion=thời trang nhanh;craftsmanship=tay nghề thủ công;silhouette=dáng trang phục;bespoke=đặt may riêng;synthetic=tổng hợp;biodegradable=có thể phân hủy sinh học;mass-produced=sản xuất hàng loạt;upcycling=tái chế sáng tạo;apparel=trang phục;consumption=tiêu thụ;runway=sàn diễn;embroidery=thêu;tailoring=nghề may đo
weather|A1|snow=tuyết;cloud=mây;sky=bầu trời;warm=ấm áp;cool=mát mẻ;wet=ướt;dry=khô;umbrella=ô;coat=áo khoác;weather report=bản tin thời tiết;outside=bên ngoài;inside=bên trong;summer=mùa hè;winter=mùa đông;spring=mùa xuân
weather|A2|fog=sương mù;foggy=có sương mù;rainy=có mưa;snowy=có tuyết;windy=có gió;icy=đóng băng;degree=độ;sunshine=ánh nắng;raincoat=áo mưa;thunder=sấm;lightning=sét;weather app=ứng dụng thời tiết;changeable=hay thay đổi;clear sky=trời quang;heavy rain=mưa lớn
weather|B1|breeze=gió nhẹ;gale=gió mạnh;hail=mưa đá;frost=sương giá;visibility=tầm nhìn;atmosphere=khí quyển;pressure=áp suất;rainfall=lượng mưa;sunrise=bình minh;sunset=hoàng hôn;chilly=lạnh se;humid=ẩm;severe weather=thời tiết khắc nghiệt;warning=cảnh báo;seasonal=theo mùa
weather|B2|meteorology=khí tượng học;precipitation=lượng giáng thủy;atmospheric pressure=áp suất khí quyển;climate pattern=kiểu khí hậu;extreme weather=thời tiết cực đoan;monsoon=gió mùa;air mass=khối khí;front=mặt phân cách khí;barometer=khí áp kế;microclimate=vi khí hậu;greenhouse effect=hiệu ứng nhà kính;weather anomaly=bất thường thời tiết;turbulence=nhiễu động;arid=khô cằn;tropical=thuộc nhiệt đới
transportation|A1|taxi=taxi;plane=máy bay;ship=tàu thủy;road=đường;street=phố;driver=tài xế;stop=điểm dừng;seat=ghế ngồi;walk=đi bộ;ride=đi xe;left=bên trái;right=bên phải;fast=nhanh;slow=chậm;park=đỗ xe
transportation|A2|platform=sân ga;gate=cổng lên máy bay;fare=giá vé;return ticket=vé khứ hồi;single ticket=vé một chiều;delay=sự chậm trễ;transfer=chuyển tuyến;traffic light=đèn giao thông;crosswalk=vạch qua đường;motorbike=xe máy;subway=tàu điện ngầm;tram=xe điện;ferry=phà;rent a car=thuê xe;board=lên xe
transportation|B1|commute=việc đi làm hằng ngày;lane=làn đường;highway=đường cao tốc;fuel=nhiên liệu;parking lot=bãi đỗ xe;rush hour=giờ cao điểm;seat belt=dây an toàn;speed limit=giới hạn tốc độ;vehicle registration=đăng ký xe;traffic sign=biển báo giao thông;cycle lane=làn xe đạp;pedestrian=người đi bộ;breakdown=sự hỏng xe;detour=đường vòng;carpool=đi chung xe
transportation|B2|mass transit=vận tải công cộng quy mô lớn;urban mobility=di chuyển đô thị;logistics=hậu cần;freight=hàng hóa vận chuyển;aviation=hàng không;rail network=mạng lưới đường sắt;fuel efficiency=hiệu quả nhiên liệu;electric vehicle=xe điện;autonomous vehicle=xe tự lái;transport hub=đầu mối giao thông;road safety=an toàn đường bộ;carbon emission=phát thải carbon;traffic regulation=quy định giao thông;intercity=liên thành phố;accessibility=khả năng tiếp cận
house-and-furniture|A1|window=cửa sổ;wall=tường;floor=sàn nhà;roof=mái nhà;garden=khu vườn;bedroom=phòng ngủ;living room=phòng khách;cupboard=tủ chén;mirror=gương;clock=đồng hồ;blanket=chăn;pillow=gối;key=chìa khóa;stairs=cầu thang;garage=nhà để xe
house-and-furniture|A2|balcony=ban công;curtain=rèm cửa;carpet=thảm;drawer=ngăn kéo;shelf=kệ;fridge=tủ lạnh;oven=lò nướng;sink=bồn rửa;shower=phòng tắm vòi sen;toilet=nhà vệ sinh;heating=hệ thống sưởi;air conditioner=máy điều hòa;move in=chuyển vào;move out=chuyển ra;address=địa chỉ
house-and-furniture|B1|tenant=người thuê nhà;landlord=chủ nhà;mortgage=khoản vay mua nhà;utility bill=hóa đơn tiện ích;maintenance=bảo trì;repair=sửa chữa;storage=kho chứa;entrance=lối vào;basement=tầng hầm;attic=gác mái;suburb=ngoại ô;residential=thuộc khu dân cư;furnished=có nội thất;cozy=ấm cúng;privacy=sự riêng tư
house-and-furniture|B2|real estate=bất động sản;housing market=thị trường nhà ở;lease=hợp đồng thuê;eviction=sự trục xuất khỏi nhà thuê;renovation=sự cải tạo;extension=phần mở rộng nhà;floor plan=bản vẽ mặt bằng;energy-efficient=tiết kiệm năng lượng;homeownership=quyền sở hữu nhà;affordability=khả năng chi trả;structural=thuộc kết cấu;ventilation=thông gió;interior design=thiết kế nội thất;soundproof=cách âm;communal area=khu vực chung
hobbies|A1|read books=đọc sách;watch TV=xem TV;sing=hát;swim=bơi;run=chạy;cook=nấu ăn;play football=chơi bóng đá;play chess=chơi cờ;take photos=chụp ảnh;listen to music=nghe nhạc;go fishing=đi câu cá;go shopping=đi mua sắm;walk the dog=dắt chó đi dạo;make cakes=làm bánh;do yoga=tập yoga
hobbies|A2|board game=trò chơi bàn cờ;comic=truyện tranh;novel=tiểu thuyết;camera=máy ảnh;club=câu lạc bộ;member=thành viên;join=tham gia;prefer=thích hơn;talent=tài năng;instrument=nhạc cụ;knitting=đan len;gardening=làm vườn;cycling=đạp xe;skating=trượt patin;camping=cắm trại
hobbies|B1|leisure=thời gian nhàn rỗi;pastime=thú tiêu khiển;enthusiast=người đam mê;skillful=khéo léo;challenge=thử thách;achievement=thành tựu;exhibition=triển lãm;audience=khán giả;rehearsal=buổi tập dượt;volunteer=tình nguyện;membership=tư cách thành viên;equipment=thiết bị;coach=huấn luyện viên;improvisation=sự ứng biến;collaboration=sự hợp tác
hobbies|B2|therapeutic=có tính trị liệu;self-expression=sự tự thể hiện;mastery=sự thành thạo;craftsperson=người làm thủ công;competitive=giàu tính cạnh tranh;portfolio=hồ sơ tác phẩm;curate=tuyển chọn;refine=tinh chỉnh;specialized equipment=thiết bị chuyên dụng;artistic discipline=bộ môn nghệ thuật;recreational facility=cơ sở giải trí;personal fulfillment=sự thỏa mãn cá nhân;lifelong passion=đam mê suốt đời;creative outlet=lối thoát sáng tạo;community engagement=sự tham gia cộng đồng
travel|A1|airport=sân bay;station=nhà ga;bus stop=trạm xe buýt;taxi stand=điểm đón taxi;room=phòng;key card=thẻ phòng;street=đường phố;park=công viên;museum=bảo tàng;restaurant=nhà hàng;photo=ảnh;bag=túi;trip=chuyến đi;way=đường đi;view=khung cảnh
travel|A2|flight=chuyến bay;boarding pass=thẻ lên máy bay;check-in=thủ tục nhận phòng/lên máy bay;booking=đặt chỗ;hostel=nhà trọ du lịch;guesthouse=nhà khách;currency=tiền tệ;exchange rate=tỷ giá;local=người địa phương;direction=hướng đi;sightseeing=tham quan;delay=sự chậm trễ;cancel=hủy;pack=đóng gói;travel insurance=bảo hiểm du lịch
travel|B1|visa=thị thực;border=biên giới;customs=hải quan;backpack=ba lô;guided tour=tour có hướng dẫn;scenery=phong cảnh;attraction=điểm thu hút;budget=ngân sách;peak season=mùa cao điểm;off-season=mùa thấp điểm;travel agency=đại lý du lịch;excursion=chuyến tham quan ngắn;get lost=bị lạc;adapt=thích nghi;memorable=đáng nhớ
travel|B2|itinerant=hay di chuyển;eco-tourism=du lịch sinh thái;hospitality industry=ngành khách sạn;travel restriction=hạn chế đi lại;cultural sensitivity=sự nhạy cảm văn hóa;visa waiver=miễn thị thực;long-haul flight=chuyến bay đường dài;jet lag=sự mệt mỏi lệch múi giờ;overbooked=đặt quá chỗ;travel advisory=khuyến cáo du lịch;heritage site=di sản;nomadic=du mục;authenticity=tính chân thực;cross-cultural=liên văn hóa;expatriate=người sống ở nước ngoài
health|A1|arm=cánh tay;leg=chân;hand=bàn tay;foot=bàn chân;eye=mắt;ear=tai;mouth=miệng;stomach=dạ dày;hospital=bệnh viện;nurse=y tá;cold=bệnh cảm;rest=nghỉ ngơi;sleep=giấc ngủ;water=nước;help=giúp đỡ
health|A2|cough=ho;headache=đau đầu;stomachache=đau bụng;toothache=đau răng;injury=chấn thương;bandage=băng gạc;pharmacy=hiệu thuốc;prescription=đơn thuốc;clinic=phòng khám;temperature=nhiệt độ cơ thể;vitamin=vitamin;diet=chế độ ăn;fitness=thể lực;hurt=đau;feel better=cảm thấy khá hơn
health|B1|infection=sự nhiễm trùng;immune system=hệ miễn dịch;blood pressure=huyết áp;heart rate=nhịp tim;therapy=liệu pháp;patient=bệnh nhân;specialist=chuyên gia y tế;emergency=cấp cứu;first aid=sơ cứu;vaccination=tiêm chủng;side effect=tác dụng phụ;dose=liều thuốc;relieve=làm giảm;prevent=ngăn ngừa;anxiety=sự lo âu
health|B2|public health=y tế công cộng;healthcare system=hệ thống chăm sóc sức khỏe;medical screening=sàng lọc y tế;early detection=phát hiện sớm;clinical trial=thử nghiệm lâm sàng;immunization=tiêm chủng tạo miễn dịch;cardiovascular=thuộc tim mạch;respiratory=thuộc hô hấp;sedentary=ít vận động;holistic=toàn diện;resilience=khả năng phục hồi;palliative care=chăm sóc giảm nhẹ;outbreak=đợt bùng phát;epidemic=dịch bệnh;health equity=công bằng y tế
technology|A1|keyboard=bàn phím;mouse=chuột máy tính;charger=bộ sạc;camera=máy ảnh;printer=máy in;tablet=máy tính bảng;app=ứng dụng;file=tệp;folder=thư mục;video=video;photo=ảnh;online=trực tuyến;offline=ngoại tuyến;save=lưu;open=mở
technology|A2|browser=trình duyệt;search engine=công cụ tìm kiếm;link=liên kết;username=tên người dùng;login=đăng nhập;logout=đăng xuất;upload=tải lên;install=cài đặt;delete=xóa;restart=khởi động lại;wireless=không dây;signal=tín hiệu;memory=bộ nhớ;storage=dung lượng lưu trữ;digital=kỹ thuật số
technology|B1|network=mạng lưới;database=cơ sở dữ liệu;backup=bản sao lưu;bug=lỗi phần mềm;feature=tính năng;platform=nền tảng;subscription=gói đăng ký;notification=thông báo;authentication=xác thực;encryption=mã hóa;compatible=tương thích;portable=dễ mang theo;troubleshoot=khắc phục sự cố;configure=cấu hình;sync=đồng bộ
technology|B2|machine learning=học máy;artificial intelligence=trí tuệ nhân tạo;cloud computing=điện toán đám mây;scalability=khả năng mở rộng;latency=độ trễ;bandwidth=băng thông;vulnerability=lỗ hổng bảo mật;data privacy=quyền riêng tư dữ liệu;open source=mã nguồn mở;deployment=triển khai;integration=tích hợp;virtual reality=thực tế ảo;blockchain=chuỗi khối;user experience=trải nghiệm người dùng;predictive=dự đoán
environment|A1|sea=biển;mountain=núi;lake=hồ;air=không khí;grass=cỏ;beach=bãi biển;animal=động vật;bird=chim;fish=cá;sun=mặt trời;moon=mặt trăng;world=thế giới;green=xanh;dirty=bẩn;park=công viên
environment|A2|litter=rác xả bừa bãi;bin=thùng rác;reuse=tái sử dụng;reduce=giảm;save water=tiết kiệm nước;noise pollution=ô nhiễm tiếng ồn;air pollution=ô nhiễm không khí;sea level=mực nước biển;climate change=biến đổi khí hậu;global warming=sự nóng lên toàn cầu;environmental=môi trường;natural resource=tài nguyên thiên nhiên;plant trees=trồng cây;clean up=dọn sạch;protect nature=bảo vệ thiên nhiên
environment|B1|emission=khí thải;fossil fuel=nhiên liệu hóa thạch;solar power=năng lượng mặt trời;wind power=năng lượng gió;conservation=sự bảo tồn;endangered species=loài nguy cấp;habitat loss=mất môi trường sống;contaminate=làm ô nhiễm;landfill=bãi chôn lấp rác;compost=phân hữu cơ;awareness=nhận thức;sustainable living=lối sống bền vững;environmentalist=nhà hoạt động môi trường;ecosystem=hệ sinh thái;carbon dioxide=khí carbon dioxide
environment|B2|environmental degradation=suy thoái môi trường;renewable energy=năng lượng tái tạo;carbon neutrality=trung hòa carbon;ecological footprint=dấu chân sinh thái;resource depletion=cạn kiệt tài nguyên;habitat restoration=phục hồi môi trường sống;circular economy=kinh tế tuần hoàn;environmental regulation=quy định môi trường;climate resilience=khả năng chống chịu khí hậu;greenwashing=tẩy xanh;biodegradable=có thể phân hủy sinh học;conservation strategy=chiến lược bảo tồn;industrial pollution=ô nhiễm công nghiệp;water scarcity=khan hiếm nước;environmental impact=tác động môi trường
education|A1|alphabet=bảng chữ cái;number=số;letter=chữ cái;story=câu chuyện;test=bài kiểm tra;score=điểm số;schoolbag=cặp sách;learn English=học tiếng Anh;listen=nghe;speak=nói;repeat=lặp lại;copy=chép lại;easy=dễ;hard=khó;study=học tập
education|A2|dictionary=từ điển;grammar=ngữ pháp;vocabulary=từ vựng;pronunciation=phát âm;paragraph=đoạn văn;exercise=bài tập;instruction=hướng dẫn;correct=sửa đúng;improve=cải thiện;pass an exam=đỗ kỳ thi;fail an exam=trượt kỳ thi;online course=khóa học trực tuyến;certificate=chứng chỉ;goal=mục tiêu;level=trình độ
education|B1|learner=người học;method=phương pháp;strategy=chiến lược;resource=tài nguyên học tập;discussion=thảo luận;debate=tranh luận;research skill=kỹ năng nghiên cứu;note-taking=ghi chú;self-study=tự học;achievement=thành tích;confidence=sự tự tin;fluency=sự lưu loát;accuracy=độ chính xác;mentor=người hướng dẫn;reflect=suy ngẫm
education|B2|educational reform=cải cách giáo dục;assessment criteria=tiêu chí đánh giá;learning autonomy=tự chủ học tập;academic integrity=liêm chính học thuật;competency=năng lực;standardization=chuẩn hóa;inquiry-based learning=học tập dựa trên tìm tòi;collaborative learning=học cộng tác;educational access=tiếp cận giáo dục;digital literacy=năng lực số;formative assessment=đánh giá quá trình;summative assessment=đánh giá tổng kết;knowledge retention=ghi nhớ kiến thức;instructional design=thiết kế giảng dạy;metacognition=siêu nhận thức
jobs-and-careers|A1|workplace=nơi làm việc;company=công ty;shop=cửa hàng;manager=quản lý;team=nhóm;email=thư điện tử;phone call=cuộc gọi điện thoại;task=nhiệm vụ;break=giờ nghỉ;hour=giờ;day off=ngày nghỉ;part-time=bán thời gian;full-time=toàn thời gian;busy=bận rộn;help customer=giúp khách hàng
jobs-and-careers|A2|application=đơn ứng tuyển;CV=sơ yếu lý lịch;experience=kinh nghiệm;training course=khóa đào tạo;contract=hợp đồng;employee=nhân viên;employer=nhà tuyển dụng;department=phòng ban;shift=ca làm;uniform=đồng phục;receptionist=nhân viên lễ tân;engineer=kỹ sư;accountant=kế toán;polite=lịch sự;punctual=đúng giờ
jobs-and-careers|B1|recruitment=tuyển dụng;candidate=ứng viên;qualification=bằng cấp;reference=người giới thiệu;resign=từ chức;retire=nghỉ hưu;workload=khối lượng công việc;overtime=làm thêm giờ;benefit=phúc lợi;teamwork=làm việc nhóm;lead=chỉ đạo;manage=quản lý;negotiate salary=đàm phán lương;job satisfaction=sự hài lòng công việc;career path=lộ trình nghề nghiệp
jobs-and-careers|B2|job market=thị trường lao động;human resources=nhân sự;performance review=đánh giá hiệu suất;organizational culture=văn hóa tổ chức;remote work=làm việc từ xa;hybrid work=làm việc kết hợp;career advancement=thăng tiến nghề nghiệp;professional network=mạng lưới nghề nghiệp;transferable skill=kỹ năng chuyển đổi;job security=sự ổn định việc làm;redundancy=sự cắt giảm nhân sự;workplace diversity=đa dạng nơi làm việc;strategic planning=lập kế hoạch chiến lược;stakeholder=bên liên quan;corporate=thuộc doanh nghiệp
culture|A1|dance=điệu nhảy;movie=phim;book=sách;story=câu chuyện;family meal=bữa ăn gia đình;party=bữa tiệc;dress=trang phục;flag=lá cờ;color=màu sắc;country=đất nước;people=con người;city=thành phố;market=chợ;temple=đền;gift=món quà
culture|A2|local culture=văn hóa địa phương;folk music=nhạc dân gian;traditional food=món ăn truyền thống;costume=trang phục truyền thống;ceremony=nghi lễ;wedding=đám cưới;greeting=lời chào;rule=quy tắc;polite=lịch sự;rude=thô lỗ;community=cộng đồng;theatre=nhà hát;gallery=phòng trưng bày;craft=đồ thủ công;recipe=công thức nấu ăn
culture|B1|diversity=sự đa dạng;minority=thiểu số;majority=đa số;ritual=nghi thức;value=giá trị;norm=chuẩn mực;ancestor=tổ tiên;myth=thần thoại;legend=truyền thuyết;folklore=văn hóa dân gian;artwork=tác phẩm nghệ thuật;cultural identity=bản sắc văn hóa;adaptation=sự thích nghi;influence=ảnh hưởng;belonging=cảm giác thuộc về
culture|B2|cultural heritage=di sản văn hóa;intangible heritage=di sản phi vật thể;globalization=toàn cầu hóa;cultural preservation=bảo tồn văn hóa;intercultural communication=giao tiếp liên văn hóa;cultural appropriation=chiếm dụng văn hóa;social convention=quy ước xã hội;collective memory=ký ức tập thể;cultural diversity=đa dạng văn hóa;representation=sự đại diện;dominant culture=văn hóa chủ đạo;subculture=tiểu văn hóa;cultural narrative=tự sự văn hóa;heritage conservation=bảo tồn di sản;cross-cultural awareness=nhận thức liên văn hóa
science|A1|star=ngôi sao;moon=mặt trăng;sun=mặt trời;air=không khí;fire=lửa;sound=âm thanh;animal=động vật;body=cơ thể;test=bài thử nghiệm;idea=ý tưởng;fact=sự thật;answer=câu trả lời;hot=nóng;cold=lạnh;big=lớn
science|A2|scientist=nhà khoa học;laboratory=phòng thí nghiệm;planet=hành tinh;machine=máy móc;tool=công cụ;liquid=chất lỏng;solid=chất rắn;gas=chất khí;mix=trộn;compare=so sánh;record=ghi lại;temperature=nhiệt độ;weight=trọng lượng;speed=tốc độ;simple machine=máy đơn giản
science|B1|biology=sinh học;chemistry=hóa học;physics=vật lý;astronomy=thiên văn học;data=dữ liệu;analysis=sự phân tích;variable=biến số;sample=mẫu;accurate=chính xác;discover=khám phá;investigate=điều tra;calculate=tính toán;laboratory safety=an toàn phòng thí nghiệm;scientific method=phương pháp khoa học;cause and effect=nguyên nhân và kết quả
science|B2|empirical=thực nghiệm;peer review=bình duyệt khoa học;replicate=tái lập thí nghiệm;correlation=mối tương quan;causation=quan hệ nhân quả;statistical=thuộc thống kê;molecular=thuộc phân tử;atomic=thuộc nguyên tử;neuroscience=khoa học thần kinh;biotechnology=công nghệ sinh học;nanotechnology=công nghệ nano;theoretical=thuộc lý thuyết;experimental design=thiết kế thí nghiệm;scientific consensus=đồng thuận khoa học;research ethics=đạo đức nghiên cứu
"""


def normalize_vocab_word(word: str) -> str:
    normalized = WORD_RE.sub("", (word or "").strip().lower())
    if len(normalized) > 4 and normalized.endswith("ies"):
        return f"{normalized[:-3]}y"
    if len(normalized) > 4 and normalized.endswith(("ses", "xes", "zes", "ches", "shes")):
        return normalized[:-2]
    if len(normalized) > 3 and normalized.endswith("s") and not normalized.endswith("ss"):
        return normalized[:-1]
    return normalized


def content_hash(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()


def all_seed_rows() -> dict[str, dict[str, list[tuple[str, str, str]]]]:
    rows: dict[str, dict[str, list[tuple[str, str, str]]]] = {}
    for source in (SEEDS, GENERIC_EXTRAS):
        for topic, levels in source.items():
            rows.setdefault(topic, {})
            for level, entries in levels.items():
                rows[topic].setdefault(level, []).extend(entries)
    for raw_line in COMPACT_TERMS.strip().splitlines():
        topic, level, raw_entries = raw_line.split("|", 2)
        rows.setdefault(topic, {}).setdefault(level, [])
        for raw_entry in raw_entries.split(";"):
            word, meaning = raw_entry.split("=", 1)
            clean_word = word.strip()
            rows[topic][level].append(
                (
                    clean_word,
                    infer_vocabulary_part_of_speech(clean_word, topic_slug=topic, part_of_speech="noun"),
                    meaning.strip(),
                )
            )
    return rows


def insert_word(cur, topic: dict[str, Any], topic_slug: str, level: str, word: str, part_of_speech: str, meaning: str) -> bool:
    lemma = normalize_vocab_word(word)
    part_of_speech = infer_vocabulary_part_of_speech(word, topic_slug=topic_slug, part_of_speech=part_of_speech)
    example = build_vocabulary_example(
        word,
        topic_slug=topic_slug,
        topic_name=TOPIC_NAMES.get(topic_slug, topic_slug),
        part_of_speech=part_of_speech,
    )
    definition = f"A vocabulary item for talking about {TOPIC_NAMES.get(topic_slug, topic_slug)}."

    cur.execute(
        """
        select id::text
        from dictionary_words
        where (normalized_word = %s and lower(coalesce(meaning_vi, meaning)) = lower(%s))
           or (lower(word) = lower(%s) and lower(meaning) = lower(%s))
        limit 1
        """,
        (lemma, meaning, word, meaning),
    )
    existing = cur.fetchone()
    if existing:
        dictionary_word_id = existing["id"]
        cur.execute(
            """
            update dictionary_words
            set type = %s,
                meaning = %s,
                example = %s,
                difficulty_level = %s,
                is_active = true,
                normalized_word = %s,
                cefr_level = %s,
                definition_en = %s,
                meaning_vi = %s,
                status = 'published',
                tags = %s::jsonb,
                updated_at = now()
            where id = %s::uuid
            """,
            (
                part_of_speech,
                meaning,
                example,
                DIFFICULTY_BY_LEVEL[level],
                lemma,
                level,
                definition,
                meaning,
                json.dumps([topic_slug, level, "curated"], ensure_ascii=False),
                dictionary_word_id,
            ),
        )
    else:
        cur.execute(
            """
            insert into dictionary_words (
              word, type, meaning, example, pronunciation, difficulty_level, is_active,
              normalized_word, cefr_level, definition_en, meaning_vi, status, tags,
              created_at, updated_at
            )
            values (%s, %s, %s, %s, '', %s, true, %s, %s, %s, %s, 'published', %s::jsonb, now(), now())
            returning id::text
            """,
            (
                word,
                part_of_speech,
                meaning,
                example,
                DIFFICULTY_BY_LEVEL[level],
                lemma,
                level,
                definition,
                meaning,
                json.dumps([topic_slug, level, "curated"], ensure_ascii=False),
            ),
        )
        dictionary_word_id = cur.fetchone()["id"]

    cur.execute(
        """
        select 1
        from quiz_bank_questions
        where dictionary_word_id = %s::uuid
          and topic_id = %s::uuid
          and cefr_level = %s
          and skill = 'vocabulary'
        limit 1
        """,
        (dictionary_word_id, topic["id"], level),
    )
    if cur.fetchone():
        return False

    cur.execute(
        """
        insert into dictionary_word_topics (dictionary_word_id, topic_id, is_primary, created_at)
        values (%s::uuid, %s::uuid, true, now())
        on conflict do nothing
        """,
        (dictionary_word_id, topic["id"]),
    )
    external_id = f"curated-vocab:{topic_slug}:{level}:{lemma}"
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
            word,
            example,
            DIFFICULTY_SCORE[level],
            json.dumps({"frontText": word, "topic": topic_slug, "partOfSpeech": part_of_speech, "example": example}, ensure_ascii=False),
            json.dumps({"answer": meaning, "normalizedWord": lemma}, ensure_ascii=False),
            external_id,
            content_hash(external_id, word, meaning, level),
        ),
    )
    return True


def main() -> None:
    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    seed_rows = all_seed_rows()
    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            cur.execute("select id::text, slug, name from quiz_topics where is_active = true")
            topics = {row["slug"]: dict(row) for row in cur.fetchall()}
            inserted = 0
            skipped = 0
            for topic_slug, levels in seed_rows.items():
                topic = topics.get(topic_slug)
                if not topic:
                    raise RuntimeError(f"Missing topic: {topic_slug}")
                for level, entries in levels.items():
                    for word, part_of_speech, meaning in entries:
                        if insert_word(cur, topic, topic_slug, level, word, part_of_speech, meaning):
                            inserted += 1
                        else:
                            skipped += 1
        conn.commit()
    print(f"inserted={inserted}")
    print(f"skipped_existing_lemmas={skipped}")


if __name__ == "__main__":
    main()
