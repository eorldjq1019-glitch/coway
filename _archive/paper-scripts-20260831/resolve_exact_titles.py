# -*- coding: utf-8 -*-
"""
정확한 Crossref / arXiv 매핑 기반 50편 실존 논문 빌더
"""
import os
import sys
import re
import json
import time
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET

UA = "coway-paper-builder/1.0 (mailto:cs376@cobil.kr)"

def get_doi_title(doi):
    url = f"https://api.crossref.org/works/{urllib.parse.quote(doi)}"
    time.sleep(1.0)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            return (data.get('message', {}).get('title') or [''])[0]
    except Exception as e:
        print(f"DOI fetch error: {doi} -> {e}")
        return ""

def get_arxiv_title(arxiv_id):
    clean_id = re.sub(r'v\d+$', '', arxiv_id.split('/')[-1])
    url = f"https://export.arxiv.org/api/query?id_list={clean_id}"
    time.sleep(1.2)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            root = ET.fromstring(resp.read().decode('utf-8'))
            ns = {'atom': 'http://www.w3.org/2005/Atom'}
            entry = root.find('atom:entry', ns)
            if entry is not None:
                raw = entry.find('atom:title', ns).text or ""
                return re.sub(r'\s+', ' ', raw).strip()
    except Exception as e:
        print(f"arXiv fetch error: {arxiv_id} -> {e}")
        return ""

print("Resolver ready.")
