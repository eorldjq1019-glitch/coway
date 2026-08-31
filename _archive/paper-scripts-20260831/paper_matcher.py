# -*- coding: utf-8 -*-
"""
Crossref & arXiv API로부터 키워드로 100% 실존하는 논문 ID와 제목을 검색하여 매핑하는 스크립트
"""
import os
import sys
import re
import json
import time
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET

UA = "coway-paper-matcher/1.0 (mailto:cs376@cobil.kr)"

def search_crossref(query):
    url = f"https://api.crossref.org/works?query={urllib.parse.quote(query)}&rows=3&sort=relevance"
    time.sleep(1.1)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            items = data.get('message', {}).get('items', [])
            for it in items:
                title = (it.get('title') or [''])[0].strip()
                doi = it.get('DOI', '').strip()
                year = it.get('issued', {}).get('date-parts', [[None]])[0][0]
                venue = (it.get('container-title') or [''])[0]
                authors = [f"{a.get('given','')} {a.get('family','')}".strip() for a in it.get('author', [])[:4]]
                if title and doi:
                    return {"doi": doi, "title": title, "year": str(year) if year else "", "venue": venue, "authors": ", ".join(authors)}
    except Exception as e:
        print(f"Crossref error: {query} -> {e}")
    return None

def search_arxiv(query):
    url = f"https://export.arxiv.org/api/query?search_query=all:{urllib.parse.quote(query)}&start=0&max_results=3&sortBy=relevance&sortOrder=descending"
    time.sleep(1.5)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            root = ET.fromstring(resp.read().decode('utf-8'))
            ns = {'atom': 'http://www.w3.org/2005/Atom'}
            for entry in root.findall('atom:entry', ns):
                raw_title = entry.find('atom:title', ns).text or ""
                title = re.sub(r'\s+', ' ', raw_title).strip()
                raw_id = entry.find('atom:id', ns).text.split('/')[-1]
                clean_id = re.sub(r'v\d+$', '', raw_id)
                pub = (entry.find('atom:published', ns).text or "")[:10]
                year = pub[:4]
                authors = [a.find('atom:name', ns).text for a in entry.findall('atom:author', ns)[:4] if a.find('atom:name', ns) is not None]
                if title and clean_id:
                    return {"arxiv": clean_id, "title": title, "year": year, "venue": f"arXiv:{clean_id}", "authors": ", ".join(authors)}
    except Exception as e:
        print(f"arXiv error: {query} -> {e}")
    return None

print("Matcher ready.")
