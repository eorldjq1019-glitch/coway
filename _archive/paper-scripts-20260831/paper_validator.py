import os
import sys
import re
import json
import time
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET

UA = "coway-paper-pipeline/1.0 (mailto:cs376@cobil.kr)"

def fetch_url(url, timeout=20):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.read().decode('utf-8', errors='ignore')
    except Exception as e:
        print(f"Fetch failed: {url} -> {e}", file=sys.stderr)
        return None

def verify_doi(doi):
    url = f"https://api.crossref.org/works/{urllib.parse.quote(doi)}"
    time.sleep(1.0)
    resp = fetch_url(url)
    if resp and '"status":"ok"' in resp:
        try:
            data = json.loads(resp).get('message', {})
            title = (data.get('title') or [''])[0]
            year = data.get('issued', {}).get('date-parts', [[None]])[0][0]
            authors = [f"{a.get('given','')} {a.get('family','')}".strip() for a in data.get('author', [])[:4]]
            venue = (data.get('container-title') or [''])[0]
            return {"valid": True, "title": title, "year": year, "authors": authors, "venue": venue}
        except:
            pass
    return {"valid": False}

def verify_arxiv(arxiv_id):
    clean_id = re.sub(r'v\d+$', '', arxiv_id.split('/')[-1])
    url = f"https://export.arxiv.org/api/query?id_list={clean_id}"
    time.sleep(1.5)
    resp = fetch_url(url)
    if resp and '<entry>' in resp:
        try:
            root = ET.fromstring(resp)
            ns = {'atom': 'http://www.w3.org/2005/Atom'}
            entry = root.find('atom:entry', ns)
            if entry is not None:
                title = re.sub(r'\s+', ' ', entry.find('atom:title', ns).text or "").strip()
                pub_date = (entry.find('atom:published', ns).text or "")[:10]
                year = pub_date[:4]
                authors = [a.find('atom:name', ns).text for a in entry.findall('atom:author', ns)[:4] if a.find('atom:name', ns) is not None]
                summary = re.sub(r'\s+', ' ', entry.find('atom:summary', ns).text or "").strip()
                return {"valid": True, "title": title, "year": year, "authors": authors, "summary": summary, "id": clean_id}
        except:
            pass
    return {"valid": False}

print("Validator ready.")
