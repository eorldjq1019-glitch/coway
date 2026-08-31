# -*- coding: utf-8 -*-
"""
캐시 지원 50편 실존 논문 빌더
"""
import os
import sys
import re
import json
import time
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET

UA = "coway-paper-pipeline/1.0 (mailto:eorldjq2000@gmail.com)"

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OUTPUT_MD = os.path.join(PROJECT_ROOT, "docs", "04_코웨이_5대분야_고전및최신_핵심논문_리서치및엔지니어링_인사이트.md")
OBSIDIAN_DIR = r"C:\Users\cs376\second-brain\Works\COWAY"
OBSIDIAN_MD = os.path.join(OBSIDIAN_DIR, "04_코웨이_5대분야_고전및최신_핵심논문_리서치및엔지니어링_인사이트.md")
CACHE_FILE = os.path.join(SCRIPT_DIR, "resolved_papers_cache.json")

os.makedirs(os.path.dirname(OUTPUT_MD), exist_ok=True)
os.makedirs(OBSIDIAN_DIR, exist_ok=True)

from build_auto_verified_papers import TOPICS, search_arxiv_single, search_crossref_single, build_markdown

def resolve_all():
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if len(data) == len(TOPICS):
                    print(f"Loaded {len(data)} resolved sets from cache: {CACHE_FILE}")
                    return data
        except Exception as e:
            print(f"Cache load error: {e}")

    resolved_sets = []
    print(f"Resolving {len(TOPICS)} sets from live APIs...")
    for idx, q in enumerate(TOPICS, 1):
        print(f"[{idx}/{len(TOPICS)}] Resolving {q['d_id']} Set {q['set_num']}: {q['topic']}...")
        
        # 1. 고전
        c_meta = search_crossref_single(q['c_q']) if q['c_kind'] == 'doi' else search_arxiv_single(q['c_q'])
        if not c_meta:
            c_meta = search_arxiv_single(q['c_q']) or search_crossref_single(q['c_q'])
            
        # 2. 최신
        m_meta = search_crossref_single(q['m_q']) if q['m_kind'] == 'doi' else search_arxiv_single(q['m_q'])
        if not m_meta:
            m_meta = search_arxiv_single(q['m_q']) or search_crossref_single(q['m_q'])
            
        resolved_sets.append({
            "info": q,
            "classic": c_meta,
            "modern": m_meta
        })

    with open(CACHE_FILE, "w", encoding="utf-8") as f:
        json.dump(resolved_sets, f, ensure_ascii=False, indent=2)
    print(f"Saved cache to {CACHE_FILE}")
    return resolved_sets

if __name__ == "__main__":
    resolved = resolve_all()
    build_markdown(resolved)
