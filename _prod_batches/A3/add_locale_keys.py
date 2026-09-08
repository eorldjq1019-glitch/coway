"""클로드 전용: 사이드바 검색 안내 문구 3키를 8개 로케일에 실번역으로 추가한다."""
import json
import io
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent / "customer-home" / "client" / "src" / "locales"

KEYS = {
    "ko": {
        "admin.nav.search.autofillNotice": "자동 입력된 이메일은 검색에 쓰지 않습니다. 검색어를 지우면 전체 메뉴가 보입니다.",
        "admin.nav.search.emptyNotice": "검색 결과가 없습니다. 검색어를 지우면 전체 메뉴가 보입니다.",
        "admin.nav.search.clear": "검색 지우기",
    },
    "en": {
        "admin.nav.search.autofillNotice": "The auto-filled email is not used for search. Clear the box to see the full menu.",
        "admin.nav.search.emptyNotice": "No results. Clear the search box to see the full menu.",
        "admin.nav.search.clear": "Clear search",
    },
    "ja": {
        "admin.nav.search.autofillNotice": "自動入力されたメールアドレスは検索に使いません。入力を消すと全メニューが表示されます。",
        "admin.nav.search.emptyNotice": "検索結果がありません。入力を消すと全メニューが表示されます。",
        "admin.nav.search.clear": "検索をクリア",
    },
    "zh": {
        "admin.nav.search.autofillNotice": "自动填充的邮箱不会用于搜索。清空输入框即可显示全部菜单。",
        "admin.nav.search.emptyNotice": "没有搜索结果。清空输入框即可显示全部菜单。",
        "admin.nav.search.clear": "清除搜索",
    },
    "vi": {
        "admin.nav.search.autofillNotice": "Email tự động điền không dùng để tìm kiếm. Xóa ô tìm kiếm để xem toàn bộ menu.",
        "admin.nav.search.emptyNotice": "Không có kết quả. Xóa ô tìm kiếm để xem toàn bộ menu.",
        "admin.nav.search.clear": "Xóa tìm kiếm",
    },
    "th": {
        "admin.nav.search.autofillNotice": "อีเมลที่กรอกอัตโนมัติจะไม่ถูกใช้ค้นหา ล้างช่องค้นหาเพื่อดูเมนูทั้งหมด",
        "admin.nav.search.emptyNotice": "ไม่พบผลลัพธ์ ล้างช่องค้นหาเพื่อดูเมนูทั้งหมด",
        "admin.nav.search.clear": "ล้างการค้นหา",
    },
    "id": {
        "admin.nav.search.autofillNotice": "Email isian otomatis tidak dipakai untuk pencarian. Kosongkan kolom untuk melihat seluruh menu.",
        "admin.nav.search.emptyNotice": "Tidak ada hasil. Kosongkan kolom pencarian untuk melihat seluruh menu.",
        "admin.nav.search.clear": "Hapus pencarian",
    },
    "ms": {
        "admin.nav.search.autofillNotice": "E-mel isian automatik tidak digunakan untuk carian. Kosongkan ruang carian untuk melihat semua menu.",
        "admin.nav.search.emptyNotice": "Tiada hasil. Kosongkan ruang carian untuk melihat semua menu.",
        "admin.nav.search.clear": "Kosongkan carian",
    },
}

for lang, entries in KEYS.items():
    path = ROOT / f"{lang}.json"
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    data.update(entries)
    io.open(path, "w", encoding="utf-8").write(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(lang, len(data))
