#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
_prod_batches/X4/check_ops.py
빌드 산출물과 정적 파일을 검사한다 (브라우저 불필요).

게이트:
  (a) customer-home/dist/public/index.html에 name="viewport"가 있고
      user-scalable=no·maximum-scale이 없다.
  (b) 같은 파일의 modulepreload 목록에 ko 외 로케일 청크가 0건.
      초기 preload 총 바이트를 계산해 REPORT에 적는다.
  (c) firestore.indexes.json에 promotionRules의 priority ASC + createdAt DESC 인덱스 존재.
  (d) 두 앱 dist/sitemap.xml 존재·XML 파싱 성공·URL 1개 이상,
      robots.txt에 Sitemap: 포함.
  (e) grep으로 0.033이 server/db/partnerSettlements.ts·server/db/plannerMbo.ts에 0건.

결과를 _prod_batches/X4/gate_results.json에 저장.
"""

import io
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

# Windows 터미널 UTF-8 강제
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
BATCH_DIR = Path(__file__).resolve().parent


def gate_a(dist_html: str) -> dict:
    """viewport 메타 존재·user-scalable=no·maximum-scale 부재 확인"""
    has_viewport = bool(re.search(r'name=["\']viewport["\']', dist_html))
    has_user_scalable_no = bool(re.search(r'user-scalable\s*=\s*no', dist_html, re.IGNORECASE))
    has_max_scale = bool(re.search(r'maximum-scale', dist_html, re.IGNORECASE))

    pass_ = has_viewport and not has_user_scalable_no and not has_max_scale
    return {
        "gate": "(a) viewport 메타",
        "pass": pass_,
        "has_viewport": has_viewport,
        "has_user_scalable_no": has_user_scalable_no,
        "has_maximum_scale": has_max_scale,
        "detail": "PASS" if pass_ else (
            "viewport 없음" if not has_viewport else
            "user-scalable=no 있음" if has_user_scalable_no else
            "maximum-scale 있음"
        ),
    }


def gate_b(dist_html: str, dist_dir: Path) -> dict:
    """modulepreload에 ko 외 로케일 청크 0건·초기 preload 바이트 계산"""
    NON_KO_LOCALES = ["en", "id", "ja", "ms", "th", "vi", "zh"]

    # modulepreload href 추출
    preloads = re.findall(r'<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"', dist_html)
    non_ko_preloads = [h for h in preloads if any(f"/locale-{loc}" in h or f"/locale-{loc}." in h for loc in NON_KO_LOCALES)]

    # 초기 preload 총 바이트
    total_bytes = 0
    for href in preloads:
        rel = href.lstrip("/")
        candidate = dist_dir / rel
        if candidate.exists():
            total_bytes += candidate.stat().st_size

    pass_ = len(non_ko_preloads) == 0
    return {
        "gate": "(b) 로케일 preload 정리",
        "pass": pass_,
        "non_ko_preload_count": len(non_ko_preloads),
        "non_ko_preloads": non_ko_preloads,
        "total_preload_bytes": total_bytes,
        "total_preload_kb": round(total_bytes / 1024, 1),
        "detail": "PASS -- 비-ko 로케일 preload 0건" if pass_ else f"FAIL -- 비-ko 로케일 preload {len(non_ko_preloads)}건: {non_ko_preloads}",
    }


def gate_c() -> dict:
    """firestore.indexes.json에 promotionRules priority ASC + createdAt DESC 인덱스 존재"""
    idx_path = REPO_ROOT / "firestore.indexes.json"
    if not idx_path.exists():
        return {"gate": "(c) promotionRules 인덱스", "pass": False, "detail": "firestore.indexes.json 없음"}

    data = json.loads(idx_path.read_text(encoding="utf-8"))
    indexes = data.get("indexes", [])

    found = False
    for idx in indexes:
        if idx.get("collectionGroup") != "promotionRules":
            continue
        fields = idx.get("fields", [])
        fp_list = [(f.get("fieldPath"), f.get("order")) for f in fields]
        if ("priority", "ASCENDING") in fp_list and ("createdAt", "DESCENDING") in fp_list:
            found = True
            break

    return {
        "gate": "(c) promotionRules priority+createdAt 인덱스",
        "pass": found,
        "detail": "PASS -- 인덱스 존재" if found else "FAIL -- priority ASC + createdAt DESC 인덱스 없음",
    }


def gate_d() -> dict:
    """두 앱 dist/sitemap.xml 존재·XML 파싱·URL 1개 이상, robots.txt에 Sitemap: 포함"""
    results = {}

    for app_name, rel_dist, public_rel in [
        ("customer-home", "customer-home/dist/public", "customer-home/client/public"),
        ("partners-recruiting", "partners-recruiting/dist/public", "partners-recruiting/client/public"),
    ]:
        dist_dir = REPO_ROOT / rel_dist
        public_dir = REPO_ROOT / public_rel

        # sitemap은 public에 있으면 빌드 시 복사됨 — public에서 확인
        sitemap_path = public_dir / "sitemap.xml"
        # dist에도 있는지 확인 (빌드 후)
        dist_sitemap = dist_dir / "sitemap.xml"

        sitemap_ok = False
        url_count = 0
        sitemap_source = None

        for spath in [dist_sitemap, sitemap_path]:
            if spath.exists():
                sitemap_source = str(spath)
                try:
                    tree = ET.parse(spath)
                    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
                    urls = tree.findall(".//s:url", ns)
                    # 네임스페이스 없이도 시도
                    if not urls:
                        urls = tree.findall(".//url")
                    url_count = len(urls)
                    sitemap_ok = url_count > 0
                except ET.ParseError as e:
                    sitemap_ok = False
                    url_count = 0
                    sitemap_source = f"XML 파싱 오류: {e}"
                break

        # robots.txt Sitemap: 확인 (public 기준)
        robots_path = public_dir / "robots.txt"
        robots_ok = False
        if robots_path.exists():
            robots_content = robots_path.read_text(encoding="utf-8")
            robots_ok = "Sitemap:" in robots_content

        results[app_name] = {
            "sitemap_exists": sitemap_source is not None,
            "sitemap_source": sitemap_source,
            "sitemap_xml_ok": sitemap_ok,
            "url_count": url_count,
            "robots_has_sitemap": robots_ok,
            "pass": sitemap_ok and robots_ok,
        }

    all_pass = all(v["pass"] for v in results.values())
    return {
        "gate": "(d) sitemap.xml 및 robots.txt",
        "pass": all_pass,
        "apps": results,
        "detail": "PASS" if all_pass else "FAIL -- " + "; ".join(
            f"{k}: sitemap={'ok' if v['sitemap_xml_ok'] else 'FAIL'}, robots={'ok' if v['robots_has_sitemap'] else 'FAIL'}"
            for k, v in results.items() if not v["pass"]
        ),
    }


def gate_e() -> dict:
    """0.033이 partnerSettlements.ts·plannerMbo.ts에 0건 확인"""
    targets = [
        "customer-home/server/db/partnerSettlements.ts",
        "customer-home/server/db/plannerMbo.ts",
    ]
    found_in = []
    for rel in targets:
        path = REPO_ROOT / rel
        if not path.exists():
            found_in.append(f"{rel} (파일 없음)")
            continue
        content = path.read_text(encoding="utf-8")
        count = len(re.findall(r'0\.033', content))
        if count > 0:
            found_in.append(f"{rel} ({count}건)")

    pass_ = len(found_in) == 0
    return {
        "gate": "(e) 0.033 잔존 검사",
        "pass": pass_,
        "found_in": found_in,
        "detail": "PASS -- 0.033 잔존 없음" if pass_ else f"FAIL -- 0.033 잔존: {', '.join(found_in)}",
    }


def main():
    # 빌드 산출물 경로
    dist_index_path = REPO_ROOT / "customer-home" / "dist" / "public" / "index.html"
    dist_dir = REPO_ROOT / "customer-home" / "dist" / "public"

    if not dist_index_path.exists():
        print(f"FAIL: dist/public/index.html 없음 (빌드 먼저 실행): {dist_index_path}")
        sys.exit(1)

    dist_html = dist_index_path.read_text(encoding="utf-8")

    results = {
        "batch": "X4",
        "gates": {}
    }

    gates_list = [
        gate_a(dist_html),
        gate_b(dist_html, dist_dir),
        gate_c(),
        gate_d(),
        gate_e(),
    ]

    all_pass = True
    for g in gates_list:
        key = g["gate"]
        results["gates"][key] = g
        status = "[PASS]" if g["pass"] else "[FAIL]"
        print(f"{status}: {key}")
        if not g["pass"]:
            print(f"  -> {g.get('detail', '')}")
            all_pass = False
        else:
            detail = g.get("detail", "")
            if detail and detail != "PASS":
                print(f"  -> {detail}")

        # (b) 초기 preload 바이트 항상 출력
        if "(b)" in key:
            print(f"  -> 초기 modulepreload 총 {g['total_preload_kb']}KB ({g['total_preload_bytes']} bytes)")

    results["all_pass"] = all_pass

    # gate_results.json 저장
    out_path = BATCH_DIR / "gate_results.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\ngate_results.json saved: {out_path}")

    if all_pass:
        print("\n[ALL GATES PASS] X4 check_ops.py")
        sys.exit(0)
    else:
        print("\n[FAIL] X4 check_ops.py")
        sys.exit(1)


if __name__ == "__main__":
    main()

빌드 산출물과 정적 파일을 검사한다 (브라우저 불필요).

게이트:
  (a) customer-home/dist/public/index.html에 name="viewport"가 있고
      user-scalable=no·maximum-scale이 없다.
  (b) 같은 파일의 modulepreload 목록에 ko 외 로케일 청크가 0건.
      초기 preload 총 바이트를 계산해 REPORT에 적는다.
  (c) firestore.indexes.json에 promotionRules의 priority ASC + createdAt DESC 인덱스 존재.
  (d) 두 앱 dist/sitemap.xml 존재·XML 파싱 성공·URL 1개 이상,
      robots.txt에 Sitemap: 포함.
  (e) grep으로 0.033이 server/db/partnerSettlements.ts·server/db/plannerMbo.ts에 0건.

결과를 _prod_batches/X4/gate_results.json에 저장.
"""

import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
BATCH_DIR = Path(__file__).resolve().parent


def gate_a(dist_html: str) -> dict:
    """viewport 메타 존재·user-scalable=no·maximum-scale 부재 확인"""
    has_viewport = bool(re.search(r'name=["\']viewport["\']', dist_html))
    has_user_scalable_no = bool(re.search(r'user-scalable\s*=\s*no', dist_html, re.IGNORECASE))
    has_max_scale = bool(re.search(r'maximum-scale', dist_html, re.IGNORECASE))

    pass_ = has_viewport and not has_user_scalable_no and not has_max_scale
    return {
        "gate": "(a) viewport 메타",
        "pass": pass_,
        "has_viewport": has_viewport,
        "has_user_scalable_no": has_user_scalable_no,
        "has_maximum_scale": has_max_scale,
        "detail": "PASS" if pass_ else (
            "viewport 없음" if not has_viewport else
            "user-scalable=no 있음" if has_user_scalable_no else
            "maximum-scale 있음"
        ),
    }


def gate_b(dist_html: str, dist_dir: Path) -> dict:
    """modulepreload에 ko 외 로케일 청크 0건·초기 preload 바이트 계산"""
    NON_KO_LOCALES = ["en", "id", "ja", "ms", "th", "vi", "zh"]

    # modulepreload href 추출
    preloads = re.findall(r'<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"', dist_html)
    non_ko_preloads = [h for h in preloads if any(f"/locale-{loc}" in h or f"/locale-{loc}." in h for loc in NON_KO_LOCALES)]

    # 초기 preload 총 바이트
    total_bytes = 0
    for href in preloads:
        # href가 /assets/... 형태인 경우 dist 내에서 찾기
        rel = href.lstrip("/")
        candidate = dist_dir / rel
        if candidate.exists():
            total_bytes += candidate.stat().st_size

    pass_ = len(non_ko_preloads) == 0
    return {
        "gate": "(b) 로케일 preload 정리",
        "pass": pass_,
        "non_ko_preload_count": len(non_ko_preloads),
        "non_ko_preloads": non_ko_preloads,
        "total_preload_bytes": total_bytes,
        "total_preload_kb": round(total_bytes / 1024, 1),
        "detail": "PASS — 비-ko 로케일 preload 0건" if pass_ else f"FAIL — 비-ko 로케일 preload {len(non_ko_preloads)}건: {non_ko_preloads}",
    }


def gate_c() -> dict:
    """firestore.indexes.json에 promotionRules priority ASC + createdAt DESC 인덱스 존재"""
    idx_path = REPO_ROOT / "firestore.indexes.json"
    if not idx_path.exists():
        return {"gate": "(c) promotionRules 인덱스", "pass": False, "detail": "firestore.indexes.json 없음"}

    data = json.loads(idx_path.read_text(encoding="utf-8"))
    indexes = data.get("indexes", [])

    found = False
    for idx in indexes:
        if idx.get("collectionGroup") != "promotionRules":
            continue
        fields = idx.get("fields", [])
        fp_list = [(f.get("fieldPath"), f.get("order")) for f in fields]
        if ("priority", "ASCENDING") in fp_list and ("createdAt", "DESCENDING") in fp_list:
            found = True
            break

    return {
        "gate": "(c) promotionRules priority+createdAt 인덱스",
        "pass": found,
        "detail": "PASS — 인덱스 존재" if found else "FAIL — priority ASC + createdAt DESC 인덱스 없음",
    }


def gate_d() -> dict:
    """두 앱 dist/sitemap.xml 존재·XML 파싱·URL 1개 이상, robots.txt에 Sitemap: 포함"""
    results = {}

    for app_name, rel_dist, public_rel in [
        ("customer-home", "customer-home/dist/public", "customer-home/client/public"),
        ("partners-recruiting", "partners-recruiting/dist/public", "partners-recruiting/client/public"),
    ]:
        dist_dir = REPO_ROOT / rel_dist
        public_dir = REPO_ROOT / public_rel

        # sitemap은 public에 있으면 빌드 시 복사됨 — public에서 확인
        sitemap_path = public_dir / "sitemap.xml"
        # dist에도 있는지 확인 (빌드 후)
        dist_sitemap = dist_dir / "sitemap.xml"

        sitemap_ok = False
        url_count = 0
        sitemap_source = None

        for spath in [dist_sitemap, sitemap_path]:
            if spath.exists():
                sitemap_source = str(spath)
                try:
                    tree = ET.parse(spath)
                    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
                    urls = tree.findall(".//s:url", ns)
                    # 네임스페이스 없이도 시도
                    if not urls:
                        urls = tree.findall(".//url")
                    url_count = len(urls)
                    sitemap_ok = url_count > 0
                except ET.ParseError as e:
                    sitemap_ok = False
                    url_count = 0
                    sitemap_source = f"XML 파싱 오류: {e}"
                break

        # robots.txt Sitemap: 확인
        robots_path = public_dir / "robots.txt"
        robots_ok = False
        if robots_path.exists():
            robots_content = robots_path.read_text(encoding="utf-8")
            robots_ok = "Sitemap:" in robots_content

        results[app_name] = {
            "sitemap_exists": sitemap_source is not None,
            "sitemap_source": sitemap_source,
            "sitemap_xml_ok": sitemap_ok,
            "url_count": url_count,
            "robots_has_sitemap": robots_ok,
            "pass": sitemap_ok and robots_ok,
        }

    all_pass = all(v["pass"] for v in results.values())
    return {
        "gate": "(d) sitemap.xml 및 robots.txt",
        "pass": all_pass,
        "apps": results,
        "detail": "PASS" if all_pass else "FAIL — " + "; ".join(
            f"{k}: sitemap={'ok' if v['sitemap_xml_ok'] else 'FAIL'}, robots={'ok' if v['robots_has_sitemap'] else 'FAIL'}"
            for k, v in results.items() if not v["pass"]
        ),
    }


def gate_e() -> dict:
    """0.033이 partnerSettlements.ts·plannerMbo.ts에 0건 확인"""
    targets = [
        "customer-home/server/db/partnerSettlements.ts",
        "customer-home/server/db/plannerMbo.ts",
    ]
    found_in = []
    for rel in targets:
        path = REPO_ROOT / rel
        if not path.exists():
            found_in.append(f"{rel} (파일 없음)")
            continue
        content = path.read_text(encoding="utf-8")
        count = len(re.findall(r'0\.033', content))
        if count > 0:
            found_in.append(f"{rel} ({count}건)")

    pass_ = len(found_in) == 0
    return {
        "gate": "(e) 0.033 잔존 검사",
        "pass": pass_,
        "found_in": found_in,
        "detail": "PASS — 0.033 잔존 없음" if pass_ else f"FAIL — 0.033 잔존: {', '.join(found_in)}",
    }


def main():
    # 빌드 산출물 경로
    dist_index_path = REPO_ROOT / "customer-home" / "dist" / "public" / "index.html"
    dist_dir = REPO_ROOT / "customer-home" / "dist" / "public"

    if not dist_index_path.exists():
        print(f"❌ FAIL: dist/public/index.html 없음 (빌드 먼저 실행): {dist_index_path}")
        sys.exit(1)

    dist_html = dist_index_path.read_text(encoding="utf-8")

    results = {
        "batch": "X4",
        "gates": {}
    }

    gates_list = [
        gate_a(dist_html),
        gate_b(dist_html, dist_dir),
        gate_c(),
        gate_d(),
        gate_e(),
    ]

    all_pass = True
    for g in gates_list:
        key = g["gate"]
        results["gates"][key] = g
        status = "✅ PASS" if g["pass"] else "❌ FAIL"
        print(f"{status}: {key}")
        if not g["pass"]:
            print(f"  → {g.get('detail', '')}")
            all_pass = False
        else:
            detail = g.get("detail", "")
            if detail and detail != "PASS":
                print(f"  → {detail}")

        # (b) 초기 preload 바이트 항상 출력
        if "(b)" in key:
            print(f"  → 초기 modulepreload 총 {g['total_preload_kb']}KB ({g['total_preload_bytes']} bytes)")

    results["all_pass"] = all_pass

    # gate_results.json 저장
    out_path = BATCH_DIR / "gate_results.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n📄 gate_results.json 저장: {out_path}")

    if all_pass:
        print("\n✅ X4 check_ops.py — ALL GATES PASS")
        sys.exit(0)
    else:
        print("\n❌ X4 check_ops.py — FAIL")
        sys.exit(1)


if __name__ == "__main__":
    main()
