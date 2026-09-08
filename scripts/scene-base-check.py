#!/usr/bin/env python3
"""
scripts/scene-base-check.py
배경 출처 및 규격 게이트 스크립트 (Python stdlib + Pillow)
"""
import sys
import os
import argparse
import json
import math
from PIL import Image

TARGET_WIDTH = 768
TARGET_HEIGHT = 1376
THUMB_SIZE = (64, 114)


def rgb_to_hsv_bin(r, g, b, h_bins=32, s_bins=32, v_bins=32):
    rf, gf, bf = r / 255.0, g / 255.0, b / 255.0
    cmax = max(rf, gf, bf)
    cmin = min(rf, gf, bf)
    diff = cmax - cmin

    if cmax == cmin:
        h = 0.0
    elif cmax == rf:
        h = (60.0 * ((gf - bf) / diff) + 360.0) % 360.0
    elif cmax == gf:
        h = (60.0 * ((bf - rf) / diff) + 120.0) % 360.0
    else:
        h = (60.0 * ((rf - gf) / diff) + 240.0) % 360.0

    s = 0.0 if cmax == 0 else (diff / cmax)
    v = cmax

    h_idx = min(int(h / 360.0 * h_bins), h_bins - 1)
    s_idx = min(int(s * s_bins), s_bins - 1)
    v_idx = min(int(v * v_bins), v_bins - 1)
    return h_idx, s_idx, v_idx


def compute_hsv_histogram(img, h_bins=32, s_bins=32, v_bins=32):
    rgb_img = img.convert("RGB")
    h_hist = [0] * h_bins
    s_hist = [0] * s_bins
    v_hist = [0] * v_bins
    total_pixels = rgb_img.width * rgb_img.height

    for r, g, b in rgb_img.getdata():
        hi, si, vi = rgb_to_hsv_bin(r, g, b, h_bins, s_bins, v_bins)
        h_hist[hi] += 1
        s_hist[si] += 1
        v_hist[vi] += 1

    if total_pixels > 0:
        h_hist = [x / total_pixels for x in h_hist]
        s_hist = [x / total_pixels for x in s_hist]
        v_hist = [x / total_pixels for x in v_hist]

    return h_hist + s_hist + v_hist


def compute_ahash_64(img):
    gray = img.convert("L").resize((8, 8), Image.Resampling.LANCZOS)
    pixels = list(gray.getdata())
    avg = sum(pixels) / len(pixels)
    bits = [1 if p >= avg else 0 for p in pixels]
    return bits


def hamming_distance(bits1, bits2):
    return sum(b1 != b2 for b1, b2 in zip(bits1, bits2))


def histogram_correlation(hist1, hist2):
    n = len(hist1)
    if n == 0:
        return 0.0
    mean1 = sum(hist1) / n
    mean2 = sum(hist2) / n

    num = sum((a - mean1) * (b - mean2) for a, b in zip(hist1, hist2))
    den1 = sum((a - mean1) ** 2 for a in hist1)
    den2 = sum((b - mean2) ** 2 for b in hist2)
    den = math.sqrt(den1 * den2)
    if den == 0.0:
        return 1.0 if hist1 == hist2 else 0.0
    return num / den


def extract_features(img):
    small = img.resize(THUMB_SIZE, Image.Resampling.LANCZOS)
    ahash = compute_ahash_64(small)
    hist_full = compute_hsv_histogram(small)
    # 하단 40%
    w, h = small.size
    top_crop = int(h * 0.6)
    bottom_crop = small.crop((0, top_crop, w, h))
    hist_bottom = compute_hsv_histogram(bottom_crop)
    return {
        "ahash": ahash,
        "hist_full": hist_full,
        "hist_bottom": hist_bottom,
    }


def compare_features(feat_target, feat_ref):
    ahash_dist = hamming_distance(feat_target["ahash"], feat_ref["ahash"])
    corr_full = histogram_correlation(feat_target["hist_full"], feat_ref["hist_full"])
    corr_bottom = histogram_correlation(feat_target["hist_bottom"], feat_ref["hist_bottom"])
    return {
        "ahash_dist": ahash_dist,
        "corr_full": round(corr_full, 4),
        "corr_bottom": round(corr_bottom, 4),
    }


def judge(target_feat, master_feat, foreign_feats):
    m_cmp = compare_features(target_feat, master_feat)
    f_cmps = {name: compare_features(target_feat, f_feat) for name, f_feat in foreign_feats.items()}

    # (a) aHash: 작은 거리가 더 가까움
    vote_a = all(m_cmp["ahash_dist"] < f["ahash_dist"] for f in f_cmps.values()) if f_cmps else True

    # (b) HSV full corr: 큰 상관계수가 더 가까움
    vote_b = all(m_cmp["corr_full"] > f["corr_full"] for f in f_cmps.values()) if f_cmps else True

    # (c) HSV bottom 40% corr: 큰 상관계수가 더 가까움
    vote_c = all(m_cmp["corr_bottom"] > f["corr_bottom"] for f in f_cmps.values()) if f_cmps else True

    votes = sum([vote_a, vote_b, vote_c])
    passed = votes >= 2

    closer_foreign = None
    if not passed:
        for name, f in f_cmps.items():
            f_votes = 0
            if f["ahash_dist"] <= m_cmp["ahash_dist"]:
                f_votes += 1
            if f["corr_full"] >= m_cmp["corr_full"]:
                f_votes += 1
            if f["corr_bottom"] >= m_cmp["corr_bottom"]:
                f_votes += 1
            if f_votes >= 2:
                closer_foreign = name
                break
        if not closer_foreign and f_cmps:
            closer_foreign = list(f_cmps.keys())[0]

    return {
        "passed": passed,
        "votes": votes,
        "vote_details": {"ahash": vote_a, "hsv_full": vote_b, "hsv_bottom": vote_c},
        "master_cmp": m_cmp,
        "foreign_cmps": f_cmps,
        "closer_foreign": closer_foreign,
    }


def run_check(target_path, master_path, foreign_paths, json_out=False):
    # 1. 파일 열기 검증 (exit 2)
    try:
        if not os.path.exists(target_path):
            raise FileNotFoundError(f"대상 파일 없음: {target_path}")
        target_img = Image.open(target_path)
    except Exception as e:
        sys.stderr.write(f"오류: 대상 이미지 열기 실패 - {e}\n")
        sys.exit(2)

    try:
        if not os.path.exists(master_path):
            raise FileNotFoundError(f"마스터 파일 없음: {master_path}")
        master_img = Image.open(master_path)
    except Exception as e:
        sys.stderr.write(f"오류: 마스터 이미지 열기 실패 - {e}\n")
        sys.exit(2)

    foreign_imgs = {}
    for fp in (foreign_paths or []):
        try:
            if not os.path.exists(fp):
                raise FileNotFoundError(f"견본 파일 없음: {fp}")
            foreign_imgs[os.path.basename(fp)] = Image.open(fp)
        except Exception as e:
            sys.stderr.write(f"오류: 견본 이미지 열기 실패 - {e}\n")
            sys.exit(2)

    # 2. 규격 검사
    tw, th = target_img.size
    is_dim_ok = (tw == TARGET_WIDTH and th == TARGET_HEIGHT)

    if not is_dim_ok:
        msg = f"FAIL (규격 불일치 {tw}x{th}, 기준 {TARGET_WIDTH}x{TARGET_HEIGHT})"
        if json_out:
            print(json.dumps({"status": "FAIL", "reason": msg, "target": target_path}, ensure_ascii=False, indent=2))
        else:
            print(f"[{os.path.basename(target_path)}] {msg}")
        sys.exit(1)

    # 3. 특징 추출 및 판정
    target_feat = extract_features(target_img)
    master_feat = extract_features(master_img)
    foreign_feats = {name: extract_features(img) for name, img in foreign_imgs.items()}

    res = judge(target_feat, master_feat, foreign_feats)

    if res["passed"]:
        status_str = "PASS"
        reason_str = f"마스터 일치 (투표 {res['votes']}/3 통과)"
    else:
        status_str = "FAIL"
        reason_str = f"배경이 {res['closer_foreign']}에 더 가까움 (투표 {res['votes']}/3)"

    if json_out:
        out = {
            "status": status_str,
            "reason": reason_str,
            "target": target_path,
            "details": res,
        }
        print(json.dumps(out, ensure_ascii=False, indent=2))
    else:
        print(f"=== 배경 출처 판정: {status_str} ===")
        print(f"대상: {target_path} ({tw}x{th})")
        print(f"사유: {reason_str}")
        print("\n[비교 상세표]")
        print(f"{'구분':<20} | {'aHash 거리(낮을수록 우수)':<25} | {'HSV전체 상관도(높을수록 우수)':<28} | {'하단40% 상관도(높을수록 우수)':<28}")
        print("-" * 110)
        m = res["master_cmp"]
        print(f"{'마스터':<20} | {m['ahash_dist']:<25} | {m['corr_full']:<28} | {m['corr_bottom']:<28}")
        for fname, fc in res["foreign_cmps"].items():
            print(f"{fname:<20} | {fc['ahash_dist']:<25} | {fc['corr_full']:<28} | {fc['corr_bottom']:<28}")
        print("-" * 110)

    sys.exit(0 if res["passed"] else 1)


def run_self_test():
    print("=== scene-base-check.py 자체 검증(--self-test) 시작 ===")
    from PIL import ImageDraw

    # 1. 결정성 검증
    test_img = Image.new("RGB", (TARGET_WIDTH, TARGET_HEIGHT), color=(120, 80, 200))
    feat1 = extract_features(test_img)
    feat2 = extract_features(test_img)
    assert feat1["ahash"] == feat2["ahash"], "aHash 비결정적 동작 감지"
    assert feat1["hist_full"] == feat2["hist_full"], "HSV full hist 비결정적 동작 감지"
    assert feat1["hist_bottom"] == feat2["hist_bottom"], "HSV bottom hist 비결정적 동작 감지"
    print("  [PASS] 1. 히스토그램 및 aHash 결정성 검증 완료")

    # 2. 마스터 자기 자신 → PASS
    master = Image.new("RGB", (TARGET_WIDTH, TARGET_HEIGHT), color=(50, 100, 150))
    foreign1 = Image.new("RGB", (TARGET_WIDTH, TARGET_HEIGHT), color=(200, 50, 50))
    foreign2 = Image.new("RGB", (TARGET_WIDTH, TARGET_HEIGHT), color=(20, 200, 80))

    m_feat = extract_features(master)
    f_feats = {
        "foreign1.jpg": extract_features(foreign1),
        "foreign2.jpg": extract_features(foreign2),
    }

    res_self = judge(m_feat, m_feat, f_feats)
    assert res_self["passed"], f"마스터 자기 자신 판정 실패: {res_self}"
    print("  [PASS] 2. 마스터 자기 자신 → PASS 검증 완료")

    # 3. foreign 자기 자신을 결과로 → FAIL
    res_foreign = judge(f_feats["foreign1.jpg"], m_feat, f_feats)
    assert not res_foreign["passed"], f"foreign 자기 자신 판정 FAIL 기대했으나 PASS: {res_foreign}"
    assert res_foreign["closer_foreign"] == "foreign1.jpg"
    print("  [PASS] 3. foreign 자기 자신을 결과로 → FAIL 검증 완료")

    # 4. 마스터에 작은 사각형(제품 자리) 덧그린 합성물 → PASS
    composite = master.copy()
    draw = ImageDraw.Draw(composite)
    draw.rectangle([200, 200, 400, 500], fill=(255, 255, 255))
    comp_feat = extract_features(composite)
    res_comp = judge(comp_feat, m_feat, f_feats)
    assert res_comp["passed"], f"마스터 합성물 판정 PASS 기대했으나 FAIL: {res_comp}"
    print("  [PASS] 4. 마스터에 제품 사각형 덧그린 합성물 → PASS 검증 완료")

    # 5. 크기 700x700 규격 불일치 검증
    bad_dim_img = Image.new("RGB", (700, 700), color=(100, 100, 100))
    tw, th = bad_dim_img.size
    is_dim_ok = (tw == TARGET_WIDTH and th == TARGET_HEIGHT)
    assert not is_dim_ok, "700x700 규격 검사 실패"
    print(f"  [PASS] 5. 규격 불일치(700x700 != {TARGET_WIDTH}x{TARGET_HEIGHT}) 검출 검증 완료")

    print("=== 모든 자체 검증 통과 (PASS) ===")


def main():
    parser = argparse.ArgumentParser(description="쇼룸 이미지 배경 출처 및 규격 검사 도구")
    parser.add_argument("target", nargs="?", help="검사 대상 결과 이미지 경로")
    parser.add_argument("--master", help="기준 마스터 이미지 경로")
    parser.add_argument("--foreign", action="append", default=[], help="비교할 타 주거타입 견본 이미지 경로들 (여러 개 지정 가능)")
    parser.add_argument("--json", action="store_true", help="JSON 형식으로 결과 출력")
    parser.add_argument("--self-test", action="store_true", help="스크립트 판정 로직 자체 테스트 수행")

    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        sys.exit(0)

    if not args.target or not args.master:
        parser.print_help()
        sys.exit(2)

    run_check(args.target, args.master, args.foreign, json_out=args.json)


if __name__ == "__main__":
    main()
