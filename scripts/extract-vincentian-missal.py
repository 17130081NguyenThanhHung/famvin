#!/usr/bin/env python3
"""
Extracts 100% verbatim Vietnamese liturgical content and saint biographies from
public/assets/aistudio/Sa_ch_le___Gia__i_nh_Vinh_So_n_501a2159.pdf (via Ghostscript txtwrite)
into /public/data/vincentian-missal/missal.json.

Zero fabrication: every paragraph, prayer, reading, psalm stanza, preface, and biography
comes verbatim from the attached PDF.
"""

import json
import os
import re
import sys
from typing import Any, Dict, List, Optional, Tuple

INPUT_TXT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/vincentian_missal.txt"
OUTPUT_JSON = "public/data/vincentian-missal/missal.json"
SOURCE_PDF_PATH = "/assets/aistudio/Sa_ch_le___Gia__i_nh_Vinh_So_n_501a2159.pdf"

SECTION_PATTERNS: List[Tuple[str, re.Pattern]] = [
    ("ENTRANCE_ANTIPHON", re.compile(r"^Ca nhập(?:\s+lễ)?(?:\b|$)", re.IGNORECASE)),
    ("GLORIA_RUBRIC", re.compile(r"^(?:Đọc\s+)?Kinh\s+Vinh\s+[Dd]anh\b", re.IGNORECASE)),
    ("COLLECT", re.compile(r"^Lời nguyện nhập lễ\b", re.IGNORECASE)),
    ("SECOND_READING", re.compile(r"^Bài đọc\s*(?:2|II)\b", re.IGNORECASE)),
    ("FIRST_READING_ALT", re.compile(r"^Hoặc chọn bài đọc sau\b", re.IGNORECASE)),
    ("FIRST_READING", re.compile(r"^Bài đọc(?:\s*(?:1|I|có thể chọn.*|\(chọn.*))?\b", re.IGNORECASE)),
    ("RESPONSORIAL_PSALM", re.compile(r"^Đáp ca\b", re.IGNORECASE)),
    ("GOSPEL_ACCLAMATION", re.compile(r"^Tung hô Tin [Mm]ừng\b", re.IGNORECASE)),
    ("GOSPEL", re.compile(r"^Tin [Mm]ừng(?:\s{2,}.*|\s*)$")),
    ("CREDO_RUBRIC", re.compile(r"^(?:Đọc\s+)?Kinh\s+Tin\s+[Kk]ính\b", re.IGNORECASE)),
    ("PRAYER_OVER_OFFERINGS", re.compile(r"^Lời nguyện tiến [Ll]ễ\b", re.IGNORECASE)),
    ("PREFACE", re.compile(r"^TIỀN TỤNG(?:\s*(?:1|2|I|II))?\b")),
    ("COMMUNION_ANTIPHON", re.compile(r"^Ca hiệp(?:\s+lễ)?(?:\b|$)", re.IGNORECASE)),
    ("PRAYER_AFTER_COMMUNION", re.compile(r"^Lời nguyện hiệp lễ\b", re.IGNORECASE)),
    ("SOLEMN_BLESSING", re.compile(r"^Phép lành\s+(?:trọng thể|đơn giản)\b", re.IGNORECASE)),
]

BIO_HEADING_RE = re.compile(r"^(Tiểu [Ss]ử|Dẫn nhập|Đôi dòng lịch sử)\b")
DATE_LINE_RE = re.compile(r"^Ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})$")


def normalize_chars(text: str) -> str:
    text = text.replace("\u00d0", "Đ").replace("\u00f0", "đ")
    text = text.replace("\u00a0", " ").replace("\u00ad", "")
    # Restore Maltese cross symbol rendered as standalone 'X' in Gospel / Consecration / Blessing
    text = re.sub(r"(^|\s)X(\s+Tin Mừng\b)", r"\1✠\2", text)
    text = re.sub(r"(^|\s)X(\s+Phúc Âm\b)", r"\1✠\2", text)
    text = re.sub(r"\bMình và X Máu\b", "Mình và ✠ Máu", text)
    text = re.sub(r"\bCha và Con X và Thánh Thần\b", "Cha và Con ✠ và Thánh Thần", text)
    text = re.sub(r"\bchúc lành X cho\b", "chúc lành ✠ cho", text)
    text = re.sub(r"\bthánh hóa X những\b", "thánh hóa ✠ những", text)
    text = re.sub(r"\bX\s+và ban phúc\b", "✠ và ban phúc", text)
    return text


def collapse_spaces(s: str) -> str:
    return re.sub(r"[ \t]{2,}", " ", s).strip()


def split_pages(raw_lines: List[str]) -> Dict[int, List[str]]:
    pages: Dict[int, List[str]] = {}
    cur: List[str] = []
    expected = 3
    for line in raw_lines:
        s = line.strip()
        if re.match(r"^\d{1,3}$", s) and int(s) == expected:
            pages[expected] = cur
            cur = []
            expected += 1
        else:
            cur.append(line)
    return pages


def strip_running_header(pnum: int, plines: List[str]) -> List[str]:
    i = 0
    while i < len(plines) and not plines[i].strip():
        i += 1
    if i >= len(plines):
        return []
    if 7 <= pnum <= 17 or 178 <= pnum <= 187:
        return plines[i + 1 :]
    if 18 <= pnum <= 177:
        first = plines[i].strip()
        if DATE_LINE_RE.match(first):
            j = i + 1
            while j < len(plines):
                t = plines[j].strip()
                if not t:
                    break
                if DATE_LINE_RE.match(t):
                    break
                if t in (
                    "THÁNH LỄ",
                    "TIỀN TỤNG",
                    "TIỀN TỤNG I",
                    "TIỀN TỤNG II",
                    "TIỀN TỤNG 1",
                    "TIỀN TỤNG 2",
                    "PHÉP LÀNH TRỌNG THỂ",
                    "PHÉP LÀNH ĐƠN GIẢN",
                ):
                    break
                if t == t.upper() and any(c.isalpha() for c in t) and not t.startswith("("):
                    j += 1
                else:
                    break
            return plines[j:]
    return plines[i:]


def detect_margin(lines: List[str]) -> int:
    indents = []
    for l in lines:
        if l.strip():
            indents.append(len(l) - len(l.lstrip(" ")))
    if not indents:
        return 0
    indents.sort()
    # 15th percentile captures normal left body margin robustly
    return indents[max(0, int(len(indents) * 0.15))]


def join_prose_lines(lines: List[str], base_margin: Optional[int] = None) -> List[str]:
    """
    Reconstruct clean paragraphs from fixed-width txtwrite lines.
    Starts a new paragraph on blank lines OR when a line is noticeably indented
    beyond the page/section left margin (paragraph first-line indent in Word/PDF).
    """
    if not lines:
        return []
    margin = detect_margin(lines) if base_margin is None else base_margin
    paragraphs: List[str] = []
    cur: List[str] = []

    def flush():
        if not cur:
            return
        joined = ""
        for part in cur:
            if not joined:
                joined = part
            elif joined.endswith("-") and not joined.endswith(" -"):
                joined = joined + part
            else:
                joined = joined + " " + part
        joined = collapse_spaces(joined)
        if joined:
            paragraphs.append(joined)
        cur.clear()

    for raw in lines:
        s = raw.strip()
        if not s:
            flush()
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        # Noticeable first-line indent (>= 3 spaces past base margin) starts a new paragraph
        # unless it's a centered liturgical closing or starts with lowercase continuation
        is_indented = indent >= margin + 3
        is_special_start = bool(
            re.match(
                r"^(Đó là [Ll]ời Chúa|Chúng con cầu xin|Lm:|Cđ:|Chủ tế|Giáo dân|-\s+|Hoặc\b|Đ\.\s|X\.\s|✠)",
                s,
            )
        )
        if cur and (is_special_start or (is_indented and not s[0].islower())):
            flush()
        cur.append(collapse_spaces(s))
    flush()
    return paragraphs


def extract_heading_and_citation(line: str) -> Tuple[str, str]:
    """
    Splits right-aligned Bible citation from a section heading line, e.g.:
    'Ca nhập lễ                                                Gr 17, 7 - 8'
    -> ('Ca nhập lễ', 'Gr 17, 7 - 8')
    """
    s = line.strip()
    m = re.match(r"^(.*?)\s{3,}(\S.*)$", s)
    if m:
        return collapse_spaces(m.group(1)), collapse_spaces(m.group(2))
    return collapse_spaces(s), ""


def parse_ordinary_rites(pages: Dict[int, List[str]]) -> List[Dict[str, Any]]:
    rite_specs = [
        ("nghi-thuc-dau-le", "Nghi Thức Đầu Lễ", [7]),
        ("kinh-ta-on-2", "Kinh Tạ Ơn II", [8, 9, 10]),
        ("kinh-ta-on-3", "Kinh Tạ Ơn III", [11, 12]),
        ("nghi-thuc-hiep-le", "Nghi Thức Hiệp Lễ", [13, 14, 15]),
        ("nghi-thuc-ket-le", "Nghi Thức Kết Lễ", [16]),
        ("phep-lanh-duc-me", "Công Thức Ban Phép Lành Cuối Lễ Đức Mẹ Maria", [17]),
    ]
    rites = []
    for rid, title, pnums in rite_specs:
        raw_lines: List[str] = []
        for p in pnums:
            cleaned = [normalize_chars(l) for l in strip_running_header(p, pages[p])]
            # Skip duplicate title line at very top of first page of the rite
            if p == pnums[0]:
                idx = 0
                while idx < len(cleaned) and not cleaned[idx].strip():
                    idx += 1
                if idx < len(cleaned):
                    top = collapse_spaces(cleaned[idx]).lower()
                    if top in (title.lower(), "nghi thức đầu lễ", "nghi thức kết lễ", "kinh tạ ơn ii", "kinh tạ ơn iii", "nghi thức hiệp lễ", "công thức ban phép lành cuối lễ đức mẹ maria"):
                        cleaned = cleaned[idx + 1 :]
            raw_lines.extend(cleaned)

        paragraphs = join_prose_lines(raw_lines)
        rites.append(
            {
                "id": rid,
                "title": title,
                "pages": f"{pnums[0]}-{pnums[-1]}" if len(pnums) > 1 else str(pnums[0]),
                "paragraphs": paragraphs,
            }
        )
    return rites


def parse_appendix(pages: Dict[int, List[str]]) -> Dict[str, Any]:
    raw_lines: List[str] = []
    for p in range(178, 188):
        cleaned = [normalize_chars(l) for l in strip_running_header(p, pages[p])]
        if p == 178:
            # Skip centered 'PHỤ LỤC'
            idx = 0
            while idx < len(cleaned) and not cleaned[idx].strip():
                idx += 1
            if idx < len(cleaned) and cleaned[idx].strip().upper() == "PHỤ LỤC":
                cleaned = cleaned[idx + 1 :]
        raw_lines.extend(cleaned)

    intro_lines: List[str] = []
    groups: List[Dict[str, Any]] = []
    current_group: Optional[Dict[str, Any]] = None
    current_item: List[str] = []

    def flush_item():
        if not current_item or current_group is None:
            return
        text = ""
        for part in current_item:
            if not text:
                text = part
            elif text.endswith("-") and not text.endswith(" -"):
                text += part
            else:
                text += " " + part
        text = collapse_spaces(text)
        if text:
            current_group["entries"].append(text)
        current_item.clear()

    idx = 0
    while idx < len(raw_lines):
        s = collapse_spaces(raw_lines[idx])
        if not s:
            idx += 1
            continue
        if re.match(r"^(I|II)\.\s+CÁC VỊ ĐƯỢC PHONG CHÂN PHƯỚC", s):
            flush_item()
            heading = s
            # Check if heading wraps onto next line (e.g. '2013' or '2017')
            if idx + 1 < len(raw_lines):
                nxt = collapse_spaces(raw_lines[idx + 1])
                if nxt and re.match(r"^(20\d{2}|NĂM 20\d{2}|THÁNG .*)$", nxt):
                    heading = f"{heading} {nxt}"
                    idx += 1
            current_group = {"heading": heading, "entries": []}
            groups.append(current_group)
            idx += 1
            continue
        if current_group is None:
            intro_lines.append(s)
            idx += 1
            continue
        if re.match(r"^[-–•]\s+", s):
            flush_item()
            current_item.append(re.sub(r"^[-–•]\s+", "", s))
        else:
            if current_item:
                current_item.append(s)
            else:
                current_item.append(s)
        idx += 1

    flush_item()

    return {
        "title": "Phụ Lục — Danh Sách Các Vị Tử Đạo Gia Đình Vinh Sơn Tại Tây Ban Nha",
        "intro": collapse_spaces(" ".join(intro_lines)),
        "groups": groups,
    }


def match_section_heading(line: str) -> Optional[Tuple[str, str, str]]:
    s = line.strip()
    if not s:
        return None
    # Guard against prose sentences that happen to start with a word like 'Tin Mừng Nước Trời...'
    if s.startswith("Tin Mừng ") and not re.search(r"\s{3,}", s):
        # Only match bare 'Tin Mừng' or 'Tin Mừng   <citation>'
        return None
    for part_type, pat in SECTION_PATTERNS:
        if pat.match(s):
            label, citation = extract_heading_and_citation(line)
            # Extra guards against false matches inside prose
            if part_type == "FIRST_READING" and len(label) > 65:
                continue
            if part_type == "PREFACE" and not label.upper().startswith("TIỀN TỤNG"):
                continue
            return part_type, label, citation
    return None


def parse_psalm_body(lines: List[str]) -> Tuple[str, List[List[str]]]:
    response_parts: List[str] = []
    stanzas: List[List[str]] = []
    cur_stanza: List[str] = []
    in_response = False

    for raw in lines:
        s = collapse_spaces(raw)
        if not s:
            if in_response:
                in_response = False
            if cur_stanza:
                stanzas.append(cur_stanza)
                cur_stanza = []
            continue

        if re.match(r"^Đ\.\s*", s) and not response_parts:
            in_response = True
            response_parts.append(re.sub(r"^Đ\.\s*", "", s))
            continue

        if in_response:
            # Check if continuation of Đ. (before first blank line)
            response_parts.append(s)
            continue

        # Clean trailing standalone 'Đ.' refrain cue at end of stanza line while preserving stanza end
        ends_refrain = bool(re.search(r"\s+Đ\.?$", s))
        clean_line = re.sub(r"\s+Đ\.?$", "", s).strip()
        if clean_line:
            cur_stanza.append(clean_line)
        if ends_refrain and cur_stanza:
            stanzas.append(cur_stanza)
            cur_stanza = []

    if cur_stanza:
        stanzas.append(cur_stanza)

    response = collapse_spaces(" ".join(response_parts))
    return response, stanzas


def parse_preface_lines(lines: List[str]) -> List[str]:
    out: List[str] = []
    for raw in lines:
        s = collapse_spaces(raw)
        if s:
            out.append(s)
    return out


def parse_mass_section(
    part_type: str,
    label: str,
    citation: str,
    body_lines: List[str],
    base_margin: int,
) -> Dict[str, Any]:
    item: Dict[str, Any] = {
        "partType": part_type,
        "label": label,
    }
    if citation:
        item["citation"] = citation

    if part_type in ("GLORIA_RUBRIC", "CREDO_RUBRIC"):
        extra = join_prose_lines(body_lines, base_margin)
        if extra:
            item["paragraphs"] = extra
        return item

    if part_type == "RESPONSORIAL_PSALM":
        response, stanzas = parse_psalm_body(body_lines)
        item["psalmResponse"] = response
        item["stanzas"] = stanzas
        return item

    if part_type == "PREFACE":
        # Check if first non-empty line is a subtitle like '(Tiền tụng các Thánh...)' or rubric
        trimmed = list(body_lines)
        subtitle = ""
        i = 0
        while i < len(trimmed) and not trimmed[i].strip():
            i += 1
        if i < len(trimmed):
            first = collapse_spaces(trimmed[i])
            if first.startswith("(") or re.match(r"^(Về|Các|Thánh|Đức Mẹ|Tiền tụng)", first, re.IGNORECASE):
                if not first.startswith("Lạy Cha"):
                    subtitle = first
                    trimmed = trimmed[i + 1 :]
        if subtitle:
            item["subtitle"] = subtitle
        item["lines"] = parse_preface_lines(trimmed)
        return item

    if part_type in ("FIRST_READING", "FIRST_READING_ALT", "SECOND_READING", "GOSPEL"):
        # Check if first non-empty line is the liturgical intro ('Bài trích...', '✠ Tin Mừng...')
        # Also handle multi-line intro or right-aligned citation on a second line
        trimmed = list(body_lines)
        intro_parts: List[str] = []
        i = 0
        while i < len(trimmed) and not trimmed[i].strip():
            i += 1
        while i < len(trimmed):
            s = collapse_spaces(trimmed[i])
            if not s:
                i += 1
                break
            if re.match(
                r"^(Bài trích|✠\s*Tin Mừng|✠\s*Phúc Âm|Tin Mừng Đức Giêsu|Tin Mừng Chúa Giêsu|Trích thư|Trích sách|Bài đọc\s*\d|Hoặc\b)",
                s,
                re.IGNORECASE,
            ):
                # Sometimes citation is right-aligned on this line if missing from heading
                lbl_part, cit_part = extract_heading_and_citation(trimmed[i])
                if cit_part and not item.get("citation"):
                    item["citation"] = cit_part
                    intro_parts.append(lbl_part)
                else:
                    intro_parts.append(s)
                i += 1
                # If the intro line wrapped cleanly (short second line like 'Tông Đồ' or 'theo thánh Gioan')
                if i < len(trimmed):
                    nxt = collapse_spaces(trimmed[i])
                    if nxt and len(nxt) < 42 and not re.match(r"^(Khi ấy|Anh chị em|Anh em|Bấy giờ|Ngày ấy|Hỡi|Phàm|Có|Lạy|Đức)", nxt):
                        if not nxt.endswith(".") or "Tông Đồ" in nxt or "thánh" in nxt.lower():
                            intro_parts.append(nxt)
                            i += 1
                break
            else:
                break
        if intro_parts:
            item["intro"] = collapse_spaces(" ".join(intro_parts))
        item["paragraphs"] = join_prose_lines(trimmed[i:], base_margin)
        return item

    # Default: antiphons, prayers, acclamation, blessings
    item["paragraphs"] = join_prose_lines(body_lines, base_margin)
    return item


def parse_feast_block(
    day: int,
    month: int,
    start_page: int,
    end_page: int,
    lines: List[str],
) -> Dict[str, Any]:
    mmdd = f"{month:02d}-{day:02d}"
    base_margin = detect_margin(lines)

    # 1. Extract header metadata lines (between line 0 'Ngày X tháng Y' and bio heading or 'THÁNH LỄ' or 'Ca nhập lễ')
    header_lines: List[str] = []
    idx = 1
    while idx < len(lines):
        s = collapse_spaces(lines[idx])
        if not s:
            idx += 1
            continue
        if BIO_HEADING_RE.match(s) or s == "THÁNH LỄ" or match_section_heading(lines[idx]):
            break
        # Stop if a narrative prose line starts directly without a 'Tiểu sử' heading
        if len(s) > 85 and not s.isupper() and not s.startswith("("):
            break
        header_lines.append(s)
        idx += 1

    vi_title_parts: List[str] = []
    intl_title_parts: List[str] = []
    role_parts: List[str] = []
    rank_label = "Lễ nhớ"

    in_paren = False
    for hl in header_lines:
        if hl.lower() in ("đại lễ", "lễ trọng", "lễ kính", "lễ nhớ", "lễ nhớ bắt buộc", "lễ nhớ tự do"):
            rank_label = hl
            continue
        if hl.startswith("(") or in_paren:
            intl_title_parts.append(hl)
            if hl.endswith(")"):
                in_paren = False
            else:
                in_paren = True
            continue
        if hl == hl.upper() and any(c.isalpha() for c in hl):
            vi_title_parts.append(hl)
        else:
            role_parts.append(hl)

    vietnamese_title = collapse_spaces(" ".join(vi_title_parts))
    international_title = collapse_spaces(" ".join(intl_title_parts)).strip("()").strip()
    role_subtitle = collapse_spaces(" · ".join(role_parts))

    # 2. Extract biography section (until 'THÁNH LỄ' or first Mass section heading)
    bio_heading = "Tiểu sử"
    bio_raw_lines: List[str] = []
    if idx < len(lines):
        first_s = collapse_spaces(lines[idx])
        m_bio = BIO_HEADING_RE.match(first_s)
        if m_bio:
            bio_heading = m_bio.group(1)
            # Strip trailing '+++' or similar draft marker from heading line
            rest_after = re.sub(r"^[\s:+]+", "", first_s[m_bio.end() :]).strip()
            if rest_after:
                bio_raw_lines.append(rest_after)
            idx += 1

    while idx < len(lines):
        s = collapse_spaces(lines[idx])
        if s == "THÁNH LỄ":
            idx += 1
            break
        if match_section_heading(lines[idx]):
            break
        bio_raw_lines.append(lines[idx])
        idx += 1

    bio_paragraphs = join_prose_lines(bio_raw_lines, base_margin)

    # 3. Parse all Mass sections until end of feast
    mass_parts: List[Dict[str, Any]] = []
    cur_part: Optional[Tuple[str, str, str]] = None
    cur_lines: List[str] = []

    def flush_part():
        nonlocal cur_part
        if cur_part is None:
            return
        pt, lbl, cit = cur_part
        if pt == "ENTRANCE_ANTIPHON" and lbl.lower() == "ca nhập":
            lbl = "Ca nhập lễ"
        if pt == "COMMUNION_ANTIPHON" and lbl.lower() == "ca hiệp":
            lbl = "Ca hiệp lễ"
        if pt == "FIRST_READING" and any(p["partType"] == "RESPONSORIAL_PSALM" for p in mass_parts):
            pt = "SECOND_READING"
            if lbl.lower() == "bài đọc":
                lbl = "Bài đọc 2"

        # Split Roman-numeral sub-options (e.g., 09-11 First Reading I / II, or 11-29 Preface I / II)
        if pt in ("FIRST_READING", "PREFACE"):
            roman_indices = [
                k for k, ln in enumerate(cur_lines) if re.match(r"^\s*(I|II)\s*$", ln)
            ]
            if len(roman_indices) >= 2:
                for idx_r, start_r in enumerate(roman_indices):
                    end_r = roman_indices[idx_r + 1] if idx_r + 1 < len(roman_indices) else len(cur_lines)
                    roman_tag = cur_lines[start_r].strip()
                    sub_lines = cur_lines[start_r + 1 : end_r]
                    sub_cit = ""
                    # If first non-empty line in sub_lines is a standalone citation (e.g. 'Hc 51,1-8' or 'Rm 8, 31-38')
                    si = 0
                    while si < len(sub_lines) and not sub_lines[si].strip():
                        si += 1
                    if pt == "FIRST_READING" and si < len(sub_lines):
                        cand = collapse_spaces(sub_lines[si])
                        if len(cand) < 28 and re.search(r"\d", cand) and not cand.startswith("Bài"):
                            sub_cit = cand
                            sub_lines = sub_lines[si + 1 :]
                    sub_label = f"Bài đọc (Chọn {roman_tag})" if pt == "FIRST_READING" else f"Tiền tụng {roman_tag}"
                    mass_parts.append(parse_mass_section(pt, sub_label, sub_cit, sub_lines, base_margin))
                cur_part = None
                cur_lines.clear()
                return

        parsed = parse_mass_section(pt, lbl, cit, cur_lines, base_margin)
        # Drop empty wrapper headings (e.g., 'Bài đọc (chọn một trong hai bài sau)' or 'Hoặc chọn bài đọc sau')
        has_body = bool(
            parsed.get("paragraphs")
            or parsed.get("stanzas")
            or parsed.get("lines")
            or pt in ("GLORIA_RUBRIC", "CREDO_RUBRIC")
        )
        if has_body:
            mass_parts.append(parsed)
        cur_part = None
        cur_lines.clear()

    while idx < len(lines):
        raw = lines[idx]
        s = collapse_spaces(raw)
        if s == "THÁNH LỄ":
            idx += 1
            continue
        matched = match_section_heading(raw)
        if matched:
            flush_part()
            cur_part = matched
            idx += 1
            continue
        if cur_part is not None:
            cur_lines.append(raw)
        idx += 1

    flush_part()

    # Label paired optional FIRST_READING entries cleanly (e.g. 04-28)
    r1_items = [p for p in mass_parts if p["partType"] == "FIRST_READING"]
    if len(r1_items) == 2 and r1_items[0]["label"] == "Bài đọc" and r1_items[1]["label"] == "Bài đọc":
        r1_items[0]["label"] = "Bài đọc (Chọn I)"
        r1_items[1]["label"] = "Bài đọc (Chọn II)"

    return {
        "id": f"vm-{mmdd}",
        "mmdd": mmdd,
        "day": day,
        "month": month,
        "startPage": start_page,
        "endPage": end_page,
        "vietnameseTitle": vietnamese_title,
        "internationalTitle": international_title,
        "roleSubtitle": role_subtitle,
        "rankLabel": rank_label,
        "biographyHeading": bio_heading,
        "biographyParagraphs": bio_paragraphs,
        "massParts": mass_parts,
    }


def main():
    with open(INPUT_TXT, "r", encoding="utf-8") as f:
        raw_lines = f.read().splitlines()

    pages = split_pages(raw_lines)
    assert len(pages) == 185, f"Expected 185 numbered pages (3..187), got {len(pages)}"

    ordinary_rites = parse_ordinary_rites(pages)
    appendix = parse_appendix(pages)

    # Combine stripped body of pages 18..177 with page tracking
    body_stream: List[Tuple[int, str]] = []
    for p in range(18, 178):
        for l in strip_running_header(p, pages[p]):
            body_stream.append((p, normalize_chars(l)))

    # Locate all 32 feast start indices
    starts: List[Tuple[int, int, int, int]] = []  # (stream_idx, page, day, month)
    for i, (p, l) in enumerate(body_stream):
        m = DATE_LINE_RE.match(l.strip())
        if m:
            starts.append((i, p, int(m.group(1)), int(m.group(2))))

    assert len(starts) == 32, f"Expected 32 feasts, found {len(starts)}"

    feasts: List[Dict[str, Any]] = []
    for idx, (s_idx, start_p, day, month) in enumerate(starts):
        e_idx = starts[idx + 1][0] if idx + 1 < len(starts) else len(body_stream)
        chunk = body_stream[s_idx:e_idx]
        end_p = chunk[-1][0]
        feast_lines = [l for _, l in chunk]
        feast = parse_feast_block(day, month, start_p, end_p, feast_lines)
        if feast["mmdd"] == "11-06":
            feast["appendix"] = appendix
        feasts.append(feast)

    payload = {
        "title": "Phụng Vụ Thánh Lễ Các Thánh và Các Chân Phước Trong Gia Đình Vinh Sơn",
        "subtitle": "Tài liệu lưu hành nội bộ — Nguyên văn từ Sách Lễ Gia Đình Vinh Sơn (187 trang)",
        "sourcePdf": SOURCE_PDF_PATH,
        "totalPages": 187,
        "ordinaryRites": ordinary_rites,
        "feasts": feasts,
    }

    os.makedirs(os.path.dirname(OUTPUT_JSON), exist_ok=True)
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    size_kb = os.path.getsize(OUTPUT_JSON) / 1024.0
    print(f"Wrote {OUTPUT_JSON} ({size_kb:.1f} KB)")
    print(f"Ordinary rites: {len(ordinary_rites)}")
    for r in ordinary_rites:
        print(f"  - {r['id']}: {r['title']} ({len(r['paragraphs'])} paras, p.{r['pages']})")

    print(f"\nFeasts: {len(feasts)}")
    for fe in feasts:
        part_types = [p["partType"] for p in fe["massParts"]]
        has_r1 = "FIRST_READING" in part_types
        has_ps = "RESPONSORIAL_PSALM" in part_types
        has_go = "GOSPEL" in part_types
        has_pr = "PREFACE" in part_types
        flags = f"bio={len(fe['biographyParagraphs'])} parts={len(part_types)} R1={has_r1} PS={has_ps} GO={has_go} PR={has_pr}"
        warn = "" if (has_r1 and has_ps and has_go and len(fe["biographyParagraphs"]) > 0) else "  <-- CHECK!"
        print(f"  {fe['mmdd']} (p.{fe['startPage']:3d}-{fe['endPage']:3d}) [{fe['rankLabel']:7s}] {fe['vietnameseTitle'][:42]:42s} | {flags}{warn}")


if __name__ == "__main__":
    main()
