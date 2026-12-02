#!/usr/bin/env python3
"""
Deterministic verbatim extractor for the official Vietnamese
'Các Giờ Kinh Phụng Vụ' PDF (9,359 pages).

Produces compact, modular static JSON files under public/data/kpv-book/
for on-demand loading and offline IndexedDB caching — 100% verbatim from the PDF,
zero fabricated text, zero 'Bè I' / 'Bè II' voice labels.
"""

import json
import os
import re
from typing import Any, Dict, List, Optional, Tuple

INPUT_TXT = "/tmp/kpv_full.txt"
OUT_DIR = "public/data/kpv-book"

NAV_BAR_PATTERNS = [
    re.compile(r"^MỤC\s+LỤC$", re.I),
    re.compile(r"^TH\s*ÁNH$", re.I),
    re.compile(r"^(?:KC\s*I|KC1|CN\d*KC|T[2-7]\s*K\s*Sách|K\s*Sách\s+K\s*Sáng|KSách\s+KSáng|ĐMARIA\s+I|CHTĐKC1|T\dCNKC\d)", re.I),
    re.compile(r"^Giáo\s+đầu\s+T\s+Bảy\s+C\s+Nhật", re.I),
    re.compile(r"^T\s+Ba\s+T\s+Tư\s+T\s+Năm\s+T\s+Sáu$", re.I),
    re.compile(r"^(?:\d+\s+){4,}\d+$"),
    re.compile(r"^Lễ\s+Theo\s+Ngày\s+Trong\s+Tháng\s+\d+$", re.I),
]

VOICE_LABEL_STRIP = [
    re.compile(r"[\[\(]\s*(?:bè|choir)\s*(?:I{1,2}|1|2)(?:\s*[·•:\-–—]\s*\d+)?\s*[\]\)]", re.I),
    re.compile(r"^\s*(?:bè|choir)\s*(?:I{1,2}|1|2)(?:\s*[·•\-–—]\s*\d+)?\s*[:.\-–—·•|]?\s*", re.I),
]

CITATION_RE = re.compile(
    r"\b((?:1\s*|2\s*)?(?:Tv|Ps|Lc|Mt|Ga|Mc|Cv|Is|Gr|Ed|Đn|Dn|Rm|Cr|Gl|Ep|Pl|Cl|Tx|Tm|Dt|Gc|Pr|Gđt|Kh|St|Xh|Đnl|Hc|Kn|Cn|Br|Kb|Ml|Hs|Ge|Am|Mk|Xp|Kg|Dcr|Tl|Sm|V|Sb|Nkm|Et|G|Ch|Gv|Dc|Ac|Ca|Dtr)\s*\d+(?:\s*\(\d+\))?(?:[,.:]\s*[\d\-a-z.]+)?)",
    re.I,
)

SECTION_HEADING_RE = re.compile(
    r"^\*?\s*(?:"
    r"Giáo\s+đầu|"
    r"Thánh\s+[Tt]hi(?:\s*[·•:\-–—(].*)?|"
    r"Ca\s+[Vv][iị]nh(?:\s*[·•:\-–—/]?\s*.*)?|"
    r"Thánh\s+[Vv]ịnh(?:\s+.*)?|"
    r"T[Vv]\s+\d+(?:\s*[A-Za-z])?(?:\s*\(\d+\))?(?:[,.\s\-–—].*)?|"
    r"Thánh\s+ca\s+.*|"
    r"Tc\s+(?:Tin\s+Mừng.*|[A-ZĐÀ-Ỹ][a-zà-ỹđ]*\s*\d+.*)|"
    r"Lời\s+Chúa(?:\s+và\s+Xướng\s+đáp|\s*[·•(\-].*)?|"
    r"Bài\s+đọc(?:\s+.*)?|"
    r"Xướng\s+đáp|"
    r"Đáp\s+ca|"
    r"Lời\s+cầu|"
    r"Kinh\s+[Ll]ạy\s+Cha|"
    r"Lời\s+nguyện(?:\s*[·•(\-].*)?|"
    r"Kết\s+thúc(?:\s*[:(\-].*)?|"
    r"Kinh\s+[Kk]ính\s+Đức\s+Mẹ|"
    r"Phúc\s+[Ââ]m"
    r")$",
    re.I,
)

ANTIPHON_START_RE = re.compile(
    r"^(?:([IVX]+\.|[1-9]\.)\s*)?(ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?)\s*[:.]?\s*(.*)$",
    re.I,
)

RESPONSE_START_RE = re.compile(r"^(?:Cs|Chủ\s+sự|XĐ|X|V)\s*[:.]\s*", re.I)

RUBRIC_LINE_RE = re.compile(
    r"^(?:Mùa\s+(?:Phục\s+Sinh|Chay|Vọng|Giáng\s+Sinh|Thường\s+Niên)|"
    r"Ngoài\s+Mùa\s+Phục\s+Sinh|"
    r"Ca\s+vịnh\s+(?:tuần|theo|và)\b.*|"
    r"Thánh\s+thi\s+(?:như|theo)\b.*|"
    r"Chọn\s+1\s+trong\s+2.*)$",
    re.I,
)


def normalize_unicode(text: str) -> str:
    return text.replace("\u00d0", "Đ").replace("\u00f0", "đ").replace("\u00a0", " ")


def is_nav_garbage(line: str) -> bool:
    s = line.strip()
    if not s:
        return False
    for pat in NAV_BAR_PATTERNS:
        if pat.match(s):
            return True
    # Short multi-link menu bar with 3+ hour abbreviations
    if len(re.findall(r"\b(?:KC\s*I+|KSách|KSáng|KTrưa|KChiều|K\s*Sách|K\s*Sáng|K\s*Trưa|K\s*Chiều)\b", s)) >= 3:
        return True
    return False


def clean_voice_labels(s: str) -> str:
    out = s
    for pat in VOICE_LABEL_STRIP:
        out = pat.sub("", out)
    return re.sub(r"\s+", " ", out).strip()


def merge_wrapped_prose(lines: List[str]) -> List[str]:
    """
    Cleans voice labels while preserving poetic line breaks (hymns, psalms, canticles, antiphons).
    """
    merged: List[str] = []
    for raw in lines:
        s = clean_voice_labels(raw)
        if not s:
            continue
        merged.append(s)
    return merged


def format_antiphon_label(raw_label: str) -> str:
    cleaned = re.sub(r"[.:]+$", "", raw_label.strip())
    if not cleaned:
        return "ĐC:"
    cleaned = re.sub(r"^đc", "ĐC", cleaned, flags=re.I)
    return f"{cleaned}:"


def preprocess_raw_lines(raw_lines: List[str]) -> List[str]:
    """
    Splits glued heading artifacts from the PDF (such as 'Ca vịnhTv 23' or
    'Thánh thi theo Mùa.Ca vịnhTv 104') into clean individual lines without
    fabricating or paraphrasing any liturgical text.
    """
    out: List[str] = []
    for raw in raw_lines:
        if is_nav_garbage(raw):
            continue
        s = raw.strip()
        if not s:
            out.append("")
            continue

        # Fix PDF font kerning gap inside "(Ch ọn 1 trong 2)"
        s = re.sub(r"\(Ch\s+ọn\s+", "(Chọn ", s)

        # Split text glued right before "Ca vịnhTv..." (e.g. "Thánh thi theo Mùa.Ca vịnhTv 104 ...")
        glued_mid = re.search(r"([.!?])\s*(Ca\s+[Vv][iị]nh\s*T[Vv]\s*\d+.*)$", s)
        if glued_mid:
            prefix_part = s[: glued_mid.start(2)].strip()
            tail_part = glued_mid.group(2).strip()
            if prefix_part:
                out.append(prefix_part)
            out.append("")
            s = tail_part

        # Normalize "Ca vịnhTv 23" -> "Ca vịnh · Tv 23" and standalone "Ca vinh" -> "Ca vịnh"
        if re.match(r"^Ca\s+vinh$", s, re.I):
            s = "Ca vịnh"
        else:
            s = re.sub(r"^(Ca\s+[Vv][iị]nh)\s*(T[Vv]\s*\d+)", r"Ca vịnh · \2", s)

        # Handle "Giờ Sáu Thánh thi" / "Giờ Chín Thánh thi" -> "Thánh Thi · Giờ Sáu"
        m_sub_hymn = re.match(r"^(Giờ\s+(?:Ba|Sáu|Chín))\s+Thánh\s+[Tt]hi$", s, re.I)
        if m_sub_hymn:
            out.append("")
            out.append(f"Thánh Thi · {m_sub_hymn.group(1)}")
            out.append("")
            continue

        # Handle "Thánh thi: chọn thánh thi sau..." -> heading + rubric line
        m_hymn_note = re.match(r"^\*?\s*Thánh\s+[Tt]hi\s*:\s*(.+)$", s, re.I)
        if m_hymn_note:
            out.append("Thánh thi")
            out.append("")
            out.append(f"({m_hymn_note.group(1).strip()})")
            out.append("")
            continue

        # Handle "*Kết thúc: (Chủ sự ...)" -> heading + rest
        m_closing = re.match(r"^\*?\s*Kết\s+thúc\s*:\s*(.+)$", s, re.I)
        if m_closing:
            out.append("Kết thúc")
            out.append("")
            out.append(m_closing.group(1).strip())
            continue

        # Split inline "I.ĐC:" / "1.ĐC:" if preceded by a heading on same line
        m_inline_dc = re.match(r"^(Ca\s+vịnh(?:\s*·\s*T[Vv]\s*\d+[^Đ]*)?)\s+((?:[IVX]+\.\s*|[1-9]\.\s*)?ĐC\s*[:.].+)$", s)
        if m_inline_dc:
            out.append(m_inline_dc.group(1).strip())
            out.append("")
            out.append(m_inline_dc.group(2).strip())
            continue

        out.append(s)
    return out


def split_paragraph_segments(lines: List[str]) -> List[List[str]]:
    """
    Splits a single PDF paragraph into logical liturgical sub-segments when
    antiphons ('ĐC:'), rubrics, or responses appear back-to-back without a blank line
    (for example, Giáo đầu where 'Cđ:' is immediately followed by 'ĐC:').
    """
    if len(lines) <= 1:
        return [lines] if lines else []

    segments: List[List[str]] = []
    cur: List[str] = []
    cur_kind = "other"

    for ln in lines:
        is_ant = bool(ANTIPHON_START_RE.match(ln) and ANTIPHON_START_RE.match(ln).group(3).strip())
        is_resp_start = bool(RESPONSE_START_RE.match(ln))
        is_dox = bool(re.match(r"^(?:Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh\.\.\.)", ln, re.I))
        is_rub = bool(RUBRIC_LINE_RE.match(ln) or (ln.startswith("(") and ln.endswith(")") and len(ln) < 240))

        if is_ant:
            if cur:
                segments.append(cur)
            cur = [ln]
            cur_kind = "antiphon"
            continue

        if is_rub:
            if cur:
                segments.append(cur)
            segments.append([ln])
            cur = []
            cur_kind = "other"
            continue

        if is_dox and cur_kind != "response":
            if cur:
                segments.append(cur)
            cur = [ln]
            cur_kind = "doxology"
            continue

        if is_resp_start and cur_kind != "response":
            if cur:
                segments.append(cur)
            cur = [ln]
            cur_kind = "response"
            continue

        cur.append(ln)
        if cur_kind == "other" and is_resp_start:
            cur_kind = "response"

    if cur:
        segments.append(cur)
    return segments


def parse_hour_lines_to_sections(
    raw_lines: List[str],
    prefix_id: str,
) -> List[Dict[str, Any]]:
    """
    Converts verbatim PDF lines for one Liturgical Hour into structured
    HourSectionItem-compatible sections (`id`, `title`, `citation?`, `blocks`).
    """
    cleaned_lines = preprocess_raw_lines(raw_lines)

    sections: List[Dict[str, Any]] = []
    cur_title = "Giờ Kinh"
    cur_citation: Optional[str] = None
    cur_paras: List[List[str]] = []
    cur_para: List[str] = []

    def flush_para():
        nonlocal cur_para
        if cur_para:
            cur_paras.append(cur_para)
            cur_para = []

    def is_stanzaic_title(t: str) -> bool:
        tl = t.lower()
        return any(
            k in tl
            for k in [
                "thánh thi",
                "ca vịnh",
                "ca vinh",
                "thánh vịnh",
                "tv ",
                "thánh ca",
                "tc ",
                "magnificat",
                "benedictus",
                "nunc dimittis",
            ]
        )

    def flush_section():
        nonlocal cur_paras
        flush_para()
        if not cur_paras:
            return

        blocks: List[Dict[str, Any]] = []
        stanzaic = is_stanzaic_title(cur_title)
        choir_toggle = 1
        stanza_num = 1

        for raw_para in cur_paras:
            cleaned_para = merge_wrapped_prose(raw_para)
            if not cleaned_para:
                continue

            for lines in split_paragraph_segments(cleaned_para):
                if not lines:
                    continue
                joined = " ".join(lines)

                # 1. Parenthetical liturgical rubric or standalone rubric line
                if (joined.startswith("(") and joined.endswith(")") and len(joined) < 280) or (
                    len(lines) == 1 and RUBRIC_LINE_RE.match(joined)
                ):
                    text_val = joined[1:-1].strip() if (joined.startswith("(") and joined.endswith(")")) else joined
                    blocks.append({"type": "rubric", "text": text_val})
                    continue

                # 2. Antiphon (ĐC:, ĐC 1:, I. ĐC:, 1. ĐC:)
                ant_m = ANTIPHON_START_RE.match(joined)
                if ant_m and ant_m.group(3).strip():
                    prefix_num = f"{ant_m.group(1)} " if ant_m.group(1) else ""
                    lbl = format_antiphon_label(f"{prefix_num}{ant_m.group(2)}")
                    blocks.append({
                        "type": "antiphon",
                        "label": lbl,
                        "text": ant_m.group(3).strip(),
                    })
                    continue

                # 3. Versicle / Response (Cs:/Cđ:, Chủ sự:/Cộng đoàn:, X./Đ., XĐ:)
                if re.match(r"^(?:Cs|Chủ\s+sự|XĐ|X|V)\s*[:.]\s+", lines[0], re.I):
                    leader_parts: List[str] = []
                    people_parts: List[str] = []
                    mode = "leader"
                    for ln in lines:
                        m_lead = re.match(r"^(?:Cs|Chủ\s+sự|XĐ|X|V)\s*[:.]\s*(.*)$", ln, re.I)
                        m_peop = re.match(r"^(?:Cđ|Cộng\s+đoàn|Đ|R)\s*[:.]\s*(.*)$", ln, re.I)
                        m_star = re.match(r"^\*\s*(.*)$", ln)
                        if m_peop:
                            mode = "people"
                            if m_peop.group(1).strip():
                                people_parts.append(m_peop.group(1).strip())
                        elif m_star and mode == "leader":
                            mode = "people"
                            if m_star.group(1).strip():
                                people_parts.append(m_star.group(1).strip())
                        elif m_lead:
                            if mode == "people" and (leader_parts or people_parts):
                                blocks.append({
                                    "type": "response",
                                    "role": "PRESIDER",
                                    **({"leader": " ".join(leader_parts)} if leader_parts else {}),
                                    **({"people": " ".join(people_parts)} if people_parts else {}),
                                })
                                leader_parts = []
                                people_parts = []
                            mode = "leader"
                            if m_lead.group(1).strip():
                                leader_parts.append(m_lead.group(1).strip())
                        else:
                            if mode == "leader":
                                leader_parts.append(ln)
                            else:
                                people_parts.append(ln)
                    if leader_parts or people_parts:
                        blocks.append({
                            "type": "response",
                            "role": "PRESIDER",
                            **({"leader": " ".join(leader_parts)} if leader_parts else {}),
                            **({"people": " ".join(people_parts)} if people_parts else {}),
                        })
                    continue

                # 4. Doxology
                if re.match(r"^(?:Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh\.\.\.)", joined, re.I):
                    blocks.append({"type": "doxology", "role": "ALL", "text": joined})
                    continue

                # 5. Stanzaic verse (Hymns, Psalms, Canticles — preserve every PDF line break!
                # Also detect poetic 3-6 line hymn/psalm stanzas even when PDF omitted the heading)
                looks_like_hymn_stanza = (
                    cur_title == "Giờ Kinh"
                    and 3 <= len(lines) <= 6
                    and all(len(l) <= 65 for l in lines)
                    and (
                        sum(1 for l in lines if l and (l[0].isupper() or l[0].isdigit())) >= len(lines) - 1
                        or any(" *" in l or l.endswith("*") for l in lines)
                    )
                )
                if (stanzaic and len(lines) >= 2) or looks_like_hymn_stanza:
                    role = "CHOIR_1" if choir_toggle == 1 else "CHOIR_2"
                    blocks.append({
                        "type": "verse",
                        "role": role,
                        "stanza": stanza_num,
                        "lines": lines,
                    })
                    choir_toggle = 2 if choir_toggle == 1 else 1
                    stanza_num += 1
                    continue

                # 6. Standard prose paragraph (Word of God, Intercessions, Concluding Prayer, Readings)
                blocks.append({"type": "paragraph", "text": joined})

        if blocks:
            sec_obj: Dict[str, Any] = {
                "id": f"{prefix_id}-s{len(sections) + 1}",
                "title": cur_title,
                "blocks": blocks,
            }
            if cur_citation:
                sec_obj["citation"] = cur_citation
            sections.append(sec_obj)
        cur_paras = []

    for line in cleaned_lines:
        if not line:
            flush_para()
            continue

        # Check if this line starts a new liturgical subsection (excluding rubric sentences)
        if (
            len(line) <= 95
            and SECTION_HEADING_RE.match(line)
            and not RUBRIC_LINE_RE.match(line)
        ):
            clean_h = re.sub(r"^\*\s*", "", line).strip()
            clean_h = re.sub(r"\s+", " ", clean_h)

            # Standalone "Ca vịnh" immediately followed by "Tv ..." merges into "Ca vịnh · Tv ..."
            if re.match(r"^Ca\s+[Vv]ịnh$", clean_h, re.I) and not cur_para:
                flush_section()
                cur_title = "Ca vịnh"
                cur_citation = None
                continue

            if cur_title == "Ca vịnh" and not cur_paras and not cur_para and re.match(r"^(?:Tv|Thánh\s+vịnh|Thánh\s+ca|Tc)\b", clean_h, re.I):
                m_cit = CITATION_RE.search(clean_h)
                cur_title = f"Ca vịnh · {clean_h}"
                cur_citation = m_cit.group(1).strip() if m_cit else None
                continue

            flush_section()
            m_cit = CITATION_RE.search(clean_h)
            cur_title = clean_h
            cur_citation = m_cit.group(1).strip() if m_cit else None
            continue

        cur_para.append(line)

    flush_section()
    return sections


def split_midday_hours(midday_lines: List[str], prefix: str) -> Dict[str, List[Dict[str, Any]]]:
    """
    Splits a combined 'Kinh Trưa' block into MIDDAY_TERCE (Giờ Ba),
    MIDDAY_SEXT (Giờ Sáu), and MIDDAY_NONE (Giờ Chín) — sharing the verbatim
    midday psalmody while giving each hour its own proper Hymn, Scripture reading,
    and Concluding Prayer from the PDF.
    """
    hymns = {"BA": [], "SAU": [], "CHIN": []}
    readings = {"BA": [], "SAU": [], "CHIN": []}
    prayers = {"BA": [], "SAU": [], "CHIN": []}
    psalms: List[str] = []
    closing: List[str] = []

    phase = "INTRO"
    sub_hour: Optional[str] = None

    for raw in midday_lines:
        if is_nav_garbage(raw):
            continue
        s = raw.strip()
        if re.match(r"^\*?\s*Thánh\s+[Tt]hi(?:\s*:.*|\s*$)", s, re.I):
            phase = "HYMN"
            sub_hour = None
            continue
        if re.match(r"^\*?\s*Ca\s+[Vv][iị]nh", s, re.I):
            phase = "PSALM"
            psalms.append("")
            psalms.append(s)
            continue
        if re.match(r"^\*?\s*Lời\s+Chúa\s+và\s+Xướng\s+đáp", s, re.I):
            phase = "READING"
            sub_hour = None
            continue
        if re.match(r"^\*?\s*Lời\s+nguyện", s, re.I):
            phase = "PRAYER"
            sub_hour = None
            continue
        if re.match(r"^\*?\s*Kết\s+thúc", s, re.I):
            phase = "CLOSING"
            closing.append("")
            closing.append(s)
            continue

        if phase in ("INTRO", "HYMN", "READING", "PRAYER"):
            m_ba = re.match(r"^Giờ\s+Ba\b(.*)$", s, re.I)
            m_sau = re.match(r"^Giờ\s+Sáu\b(.*)$", s, re.I)
            m_chin = re.match(r"^Giờ\s+Chín\b(.*)$", s, re.I)
            if m_ba:
                if phase == "INTRO":
                    phase = "HYMN"
                sub_hour = "BA"
                rest = m_ba.group(1).strip()
                if phase == "READING" and rest:
                    readings["BA"].append(f"Lời Chúa {rest}")
                continue
            if m_sau:
                if phase == "INTRO":
                    phase = "HYMN"
                sub_hour = "SAU"
                rest = m_sau.group(1).strip()
                if phase == "READING" and rest:
                    readings["SAU"].append(f"Lời Chúa {rest}")
                continue
            if m_chin:
                if phase == "INTRO":
                    phase = "HYMN"
                sub_hour = "CHIN"
                rest = m_chin.group(1).strip()
                if phase == "READING" and rest:
                    readings["CHIN"].append(f"Lời Chúa {rest}")
                continue

        if phase == "HYMN" and sub_hour:
            hymns[sub_hour].append(raw)
        elif phase == "PSALM":
            psalms.append(raw)
        elif phase == "READING" and sub_hour:
            readings[sub_hour].append(raw)
        elif phase == "PRAYER" and sub_hour:
            prayers[sub_hour].append(raw)
        elif phase == "CLOSING":
            closing.append(raw)

    # If the block did not split cleanly by Giờ Ba/Sáu/Chín (e.g. solemnity with single midday),
    # fall back to sharing the full midday text across all 3 midday hours.
    if not psalms and not any(hymns.values()):
        full = parse_hour_lines_to_sections(midday_lines, f"{prefix}-midday")
        return {
            "MIDDAY_TERCE": full,
            "MIDDAY_SEXT": full,
            "MIDDAY_NONE": full,
        }

    result: Dict[str, List[Dict[str, Any]]] = {}
    hour_map = [
        ("BA", "MIDDAY_TERCE", "Giờ Ba"),
        ("SAU", "MIDDAY_SEXT", "Giờ Sáu"),
        ("CHIN", "MIDDAY_NONE", "Giờ Chín"),
    ]
    for code, hour_key, label in hour_map:
        combined: List[str] = []
        if hymns[code]:
            combined.append(f"Thánh Thi · {label}")
            combined.append("")
            combined.extend(hymns[code])
            combined.append("")
        if psalms:
            combined.extend(psalms)
            combined.append("")
        if readings[code]:
            if not any(r.strip().startswith("Lời Chúa") for r in readings[code][:2]):
                combined.append(f"Lời Chúa · {label}")
                combined.append("")
            combined.extend(readings[code])
            combined.append("")
        if prayers[code]:
            combined.append(f"Lời nguyện · {label}")
            combined.append("")
            combined.extend(prayers[code])
            combined.append("")
        if closing:
            combined.extend(closing)
        result[hour_key] = parse_hour_lines_to_sections(combined, f"{prefix}-{hour_key.lower()}")
    return result


HOUR_SPLIT_RE = re.compile(
    r"^(?:(?:Chúa\s+Nhật|Thứ\s+[A-Za-zÀ-ỹ]+|Tuần\s+[IVX]+|CN\d)\s+)?"
    r"(KINH\s+CHIỀU\s*(?:I{1,2}|1|2)?|Kinh\s+Chiều\s*(?:I{1,2}|1|2)?|Kinh\s+Sách|Kinh\s+Sáng|Kinh\s+Trưa)$",
    re.I,
)


def split_day_into_hours(day_lines: List[str], prefix: str) -> Dict[str, List[Dict[str, Any]]]:
    """Splits a day's verbatim lines into standard LiturgicalHourType keys."""
    buckets: List[Tuple[str, List[str]]] = []
    cur_key: Optional[str] = None
    cur_buf: List[str] = []

    def map_hour_label(s: str) -> Optional[str]:
        sl = re.sub(r"\s+", " ", s.strip()).lower()
        if "kinh chiều 1" in sl or re.search(r"kinh chiều i$", sl):
            return "EVENING_PRAYER_1"
        if "kinh chiều 2" in sl or "kinh chiều ii" in sl or sl.endswith("kinh chiều"):
            return "EVENING_PRAYER_2"
        if sl.endswith("kinh sách"):
            return "OFFICE_OF_READINGS"
        if sl.endswith("kinh sáng"):
            return "MORNING_PRAYER"
        if sl.endswith("kinh trưa"):
            return "MIDDAY_COMBINED"
        return None

    for raw in day_lines:
        if is_nav_garbage(raw):
            continue
        s = raw.strip()
        # Avoid false-positive "Kinh Trưa" repeat header right before "Lời nguyện (đứng)" inside Midday
        if s == "Kinh Trưa" and cur_key == "MIDDAY_COMBINED":
            continue
        if len(s) <= 45 and (HOUR_SPLIT_RE.match(s) or re.match(r"^KINH\s+CHIỀU\s+1\s+CN\d$", s, re.I)):
            hkey = map_hour_label(s)
            if hkey:
                if cur_key and cur_buf:
                    buckets.append((cur_key, cur_buf))
                cur_key = hkey
                cur_buf = []
                continue
        if cur_key:
            cur_buf.append(raw)

    if cur_key and cur_buf:
        buckets.append((cur_key, cur_buf))

    hours: Dict[str, List[Dict[str, Any]]] = {}
    for hkey, buf in buckets:
        if hkey == "MIDDAY_COMBINED":
            mid = split_midday_hours(buf, prefix)
            hours.update(mid)
        else:
            parsed = parse_hour_lines_to_sections(buf, f"{prefix}-{hkey.lower()}")
            if parsed:
                if hkey in hours:
                    hours[hkey].extend(parsed)
                else:
                    hours[hkey] = parsed
    return hours


def extract_psalter_weeks(lines: List[str]) -> Dict[int, Dict[str, Any]]:
    """Extracts complete 4-Week Psalter (lines 61649..87312)."""
    week_ranges = [
        (1, 61648, 68038),
        (2, 68038, 74532),
        (3, 74532, 80811),
        (4, 80811, 87312),
    ]
    day_order = [
        ("0", "Chúa Nhật"),
        ("1", "Thứ Hai"),
        ("2", "Thứ Ba"),
        ("3", "Thứ Tư"),
        ("4", "Thứ Năm"),
        ("5", "Thứ Sáu"),
        ("6", "Thứ Bảy"),
    ]

    psalter: Dict[int, Dict[str, Any]] = {}
    for wk, start_idx, end_idx in week_ranges:
        chunk = lines[start_idx:end_idx]
        # Locate day boundaries inside this week
        day_starts: List[Tuple[str, str, int]] = []
        # Sunday always begins at start of week chunk (with KINH CHIỀU 1 CN1 or Chúa Nhật Kinh Chiều I)
        day_starts.append(("0", "Chúa Nhật", 0))

        for rel_i, raw in enumerate(chunk):
            s = raw.strip()
            for d_code, d_name in day_order[1:]:
                if s == f"{d_name} Kinh Sách":
                    day_starts.append((d_code, d_name, rel_i))
                    break

        days_data: Dict[str, Any] = {}
        for idx, (d_code, d_name, pos) in enumerate(day_starts):
            next_pos = day_starts[idx + 1][2] if idx + 1 < len(day_starts) else len(chunk)
            day_slice = chunk[pos:next_pos]
            hours = split_day_into_hours(day_slice, f"psalter-w{wk}-d{d_code}")
            days_data[d_code] = {
                "dayOfWeek": int(d_code),
                "dayName": d_name,
                "psalterWeek": wk,
                "hours": hours,
            }

        psalter[wk] = {
            "psalterWeek": wk,
            "title": f"Thánh Vịnh Tuần {['I', 'II', 'III', 'IV'][wk - 1]}",
            "days": days_data,
        }
    return psalter


def extract_compline(lines: List[str]) -> Dict[str, Any]:
    """Extracts complete 7-day Kinh Tối (lines 87313..89538)."""
    chunk = lines[87312:89538]
    day_headers = [
        ("6", "Thứ Bảy"),
        ("0", "Chúa Nhật"),
        ("1", "Thứ Hai"),
        ("2", "Thứ Ba"),
        ("3", "Thứ Tư"),
        ("4", "Thứ Năm"),
        ("5", "Thứ Sáu"),
    ]
    starts: List[Tuple[str, str, int]] = []
    for rel_i, raw in enumerate(chunk):
        s = raw.strip()
        for d_code, d_name in day_headers:
            if s == d_name:
                starts.append((d_code, d_name, rel_i))
                break

    days: Dict[str, Any] = {}
    for idx, (d_code, d_name, pos) in enumerate(starts):
        next_pos = starts[idx + 1][2] if idx + 1 < len(starts) else len(chunk)
        day_slice = chunk[pos + 1 : next_pos]
        sections = parse_hour_lines_to_sections(day_slice, f"compline-d{d_code}")
        days[d_code] = {
            "dayOfWeek": int(d_code),
            "dayName": f"Kinh Tối · {d_name}",
            "sections": sections,
        }
    return {"title": "Kinh Tối (7 Ngày Trong Tuần)", "days": days}


def extract_sanctorale_months(lines: List[str]) -> Dict[int, Dict[str, Any]]:
    """Extracts all 12 months of Lễ Theo Ngày Trong Tháng (lines 15..35632)."""
    month_bounds: List[Tuple[int, int]] = []
    for i in range(0, 35633):
        m = re.match(r"^Lễ\s+Theo\s+Ngày\s+Trong\s+Tháng\s+(\d+)$", lines[i].strip())
        if m:
            mon = int(m.group(1))
            if not month_bounds or month_bounds[-1][0] != mon:
                month_bounds.append((mon, i))

    months_out: Dict[int, Dict[str, Any]] = {}
    date_re = re.compile(r"^Ngày\s+(\d{1,2})\s+[Tt]háng\s+(\d{1,2})\b(.*)$")

    for idx, (mon, start_i) in enumerate(month_bounds):
        end_i = month_bounds[idx + 1][1] if idx + 1 < len(month_bounds) else 35632
        chunk = lines[start_i:end_i]

        feast_starts: List[Tuple[int, int, str, int]] = []
        for rel_i, raw in enumerate(chunk):
            s = raw.strip()
            m = date_re.match(s)
            if m:
                day_num = int(m.group(1))
                mon_num = int(m.group(2))
                if mon_num == mon and 1 <= day_num <= 31:
                    # Skip duplicate consecutive identical date line
                    if feast_starts and feast_starts[-1][3] == rel_i - 1 and feast_starts[-1][0] == day_num:
                        continue
                    feast_starts.append((day_num, mon_num, m.group(3).strip(), rel_i))

        entries_by_mmdd: Dict[str, List[Dict[str, Any]]] = {}
        for f_idx, (day_num, mon_num, inline_title, pos) in enumerate(feast_starts):
            next_pos = feast_starts[f_idx + 1][3] if f_idx + 1 < len(feast_starts) else len(chunk)
            feast_slice = chunk[pos + 1 : next_pos]

            # Extract title and rank/common notes from opening lines
            non_empty = [l.strip() for l in feast_slice[:10] if l.strip() and not is_nav_garbage(l)]
            title = inline_title if inline_title else (non_empty[0] if non_empty else f"Ngày {day_num} tháng {mon_num}")
            rank_note = ""
            common_ref = ""
            for nl in non_empty[:4]:
                if re.search(r"Lễ\s+(?:trọng|kính|nhớ)", nl, re.I):
                    rank_note = nl
                if "Phần Chung" in nl:
                    common_ref = nl

            mmdd = f"{mon_num:02d}-{day_num:02d}"
            slug_prefix = f"sanc-{mmdd}-{f_idx + 1}"

            # Check if feast has full dedicated hours (Kinh Chiều I, Kinh Sách, Kinh Sáng, Kinh Trưa, Kinh Chiều)
            hours = split_day_into_hours(feast_slice, slug_prefix)

            # Also extract proper prayers/antiphons if memorial only has Lời nguyện + Tc Tin Mừng ĐC
            proper_sections: List[Dict[str, Any]] = []
            if not hours:
                # Filter out title/rank header lines before parsing
                body_start = 0
                for bi, bl in enumerate(feast_slice):
                    bs = bl.strip()
                    if re.match(r"^(?:Lời\s+nguyện|Tc\s+Tin\s+Mừng|Thánh\s+[Tt]hi|Ca\s+[Vv]ịnh|Kinh\s+Sáng|Kinh\s+Chiều)", bs, re.I):
                        body_start = bi
                        break
                proper_sections = parse_hour_lines_to_sections(feast_slice[body_start:], f"{slug_prefix}-proper")
            else:
                # Some memorials have Lời nguyện before Kinh Sáng / Kinh Chiều short antiphons — capture leading Lời nguyện too
                first_hour_idx = len(feast_slice)
                prayer_start_idx = None
                for bi, bl in enumerate(feast_slice):
                    bs = bl.strip()
                    if prayer_start_idx is None and re.match(r"^(?:Lời\s+nguyện|Tc\s+Tin\s+Mừng)", bs, re.I):
                        prayer_start_idx = bi
                    if re.match(r"^(?:Kinh\s+Chiều|Kinh\s+Sách|Kinh\s+Sáng|Kinh\s+Trưa)\b", bs, re.I):
                        first_hour_idx = bi
                        break
                if prayer_start_idx is not None and prayer_start_idx < first_hour_idx:
                    lead_slice = feast_slice[prayer_start_idx:first_hour_idx]
                    proper_sections = parse_hour_lines_to_sections(lead_slice, f"{slug_prefix}-lead")

            entry_obj: Dict[str, Any] = {
                "id": slug_prefix,
                "mmdd": mmdd,
                "day": day_num,
                "month": mon_num,
                "title": re.sub(r"\s+", " ", title).strip(),
                "rankNote": rank_note,
                "commonRef": common_ref,
                "hours": hours,
                "properSections": proper_sections,
            }
            entries_by_mmdd.setdefault(mmdd, []).append(entry_obj)

        months_out[mon] = {
            "month": mon,
            "title": f"Lễ Theo Ngày Trong Tháng {mon}",
            "entriesByDate": entries_by_mmdd,
        }
    return months_out


def extract_solemnities(lines: List[str]) -> Dict[str, Any]:
    """Extracts Solemnities of the Lord/Mary & Office for the Dead."""
    # Find exact starts of Trái Tim Mẹ Maria & Kitô Vua between 38231 and 42266
    trai_tim_start = None
    kito_vua_start = None
    for i in range(38500, 42266):
        s = lines[i].strip()
        if trai_tim_start is None and re.match(r"^Lễ\s+Trái\s+Tim\s+Mẹ\s+Maria$|^Trái\s+Tim\s+Vô\s+Nhiễm", s, re.I):
            trai_tim_start = i
        if kito_vua_start is None and re.match(r"^Đức\s+Giêsu\s+Kitô\s+Vua\s+Vũ\s+Trụ$|^Kitô\s+Vua\s+Vũ\s+Trụ$", s, re.I):
            kito_vua_start = i

    defs = [
        ("CHUA_BA_NGOI", "Lễ Chúa Ba Ngôi", 35632, 36910),
        ("MINH_MAU_THANH", "Lễ Mình Và Máu Thánh Chúa Kitô", 36910, 38230),
        ("THANH_TAM", "Lễ Thánh Tâm Chúa Giêsu", 38230, trai_tim_start or 39600),
    ]
    if trai_tim_start:
        defs.append(("TRAI_TIM_ME", "Lễ Trái Tim Mẹ Maria", trai_tim_start, kito_vua_start or 40900))
    if kito_vua_start:
        defs.append(("KITO_VUA", "Lễ Đức Giêsu Kitô Vua Vũ Trụ", kito_vua_start, 42266))
    defs.append(("CAU_CHO_TIN_HUU", "Cầu Cho Tín Hữu Đã Qua Đời", 89538, 90772))

    items: Dict[str, Any] = {}
    for slug, title, s_idx, e_idx in defs:
        hours = split_day_into_hours(lines[s_idx:e_idx], f"sol-{slug.lower()}")
        items[slug] = {
            "slug": slug,
            "title": title,
            "hours": hours,
        }
    return {"title": "Các Lễ Trọng Của Chúa & Đức Mẹ", "items": items}


def extract_commons(lines: List[str]) -> Dict[str, Any]:
    """Extracts Phần Chung (Commons of Saints & Mary, lines 42267..55790)."""
    defs = [
        ("DUC_MARIA", "Phần Chung Đức Maria", 42266, 43747),
        ("CUNG_HIEN", "Phần Chung Cung Hiến Thánh Đường", 43747, 44938),
        ("THANH_MUC_TU", "Phần Chung Các Thánh Mục Tử", 44938, 46329),
        ("THANH_NAM", "Phần Chung Thánh Nam (Tu Sĩ, Bác Ái, Giáo Dục)", 46329, 47777),
        ("THANH_NU", "Phần Chung Thánh Nữ", 47777, 49248),
        ("THANH_TIEN_SI", "Phần Chung Thánh Tiến Sĩ Hội Thánh", 49248, 50353),
        ("THANH_TONG_DO", "Phần Chung Thánh Tông Đồ", 50353, 51616),
        ("THANH_TRINH_NU", "Phần Chung Thánh Trinh Nữ", 51616, 52898),
        ("THANH_TU_DAO", "Phần Chung Thánh Tử Đạo", 52898, 55790),
    ]
    items: Dict[str, Any] = {}
    for slug, title, s_idx, e_idx in defs:
        hours = split_day_into_hours(lines[s_idx:e_idx], f"common-{slug.lower()}")
        items[slug] = {
            "slug": slug,
            "title": title,
            "hours": hours,
        }
    return {"title": "Phần Chung Các Thánh & Đức Maria", "items": items}


def extract_season_entries(lines: List[str], start_idx: int, end_idx: int, season_key: str, season_title: str) -> Dict[str, Any]:
    """
    Extracts Proper of Seasons (Mùa Vọng / Giáng Sinh / Mùa Chay / Mùa Phục Sinh)
    by splitting on day headings and parsing every hour cleanly.
    """
    chunk = lines[start_idx:end_idx]
    day_heading_re = re.compile(
        r"^(?:Tuần\s+[IVX1-7]+\s+(?:Chúa\s+Nhật|Thứ\s+[A-Za-zÀ-ỹ]+)|"
        r"(?:Chúa\s+Nhật|Thứ\s+[A-Za-zÀ-ỹ]+)(?:\s+sau\s+lễ\s+Tro)?\s+(?:Kinh\s+Sách|Kinh\s+Chiều\s+I|Tuần\s+[IVX1-7]+|Lễ\s+Tro|Tuần\s+Thánh|Bát\s+Nhật|Mùa\s+(?:Vọng|Chay|Phục\s+Sinh))|"
        r"Ngày\s+\d{1,2}\s+[Tt]háng\s+12|"
        r"Lễ\s+(?:Giáng\s+Sinh|Thánh\s+Gia|Hiển\s+Linh|Chúa\s+Chịu\s+Phép\s+Rửa|Lá|Phục\s+Sinh|Chúa\s+Lên\s+Trời|Chúa\s+Thánh\s+Thần\s+Hiện\s+Xuống)|"
        r"Thứ\s+(?:Tư\s+Lễ\s+Tro|Năm\s+Tuần\s+Thánh|Sáu\s+Tuần\s+Thánh|Bảy\s+Tuần\s+Thánh))",
        re.I,
    )

    starts: List[Tuple[str, int]] = []
    for rel_i, raw in enumerate(chunk):
        s = raw.strip()
        if len(s) <= 75 and day_heading_re.match(s) and not is_nav_garbage(s):
            # Avoid matching sub-hour header directly after the same day heading
            if starts and rel_i - starts[-1][1] < 25:
                continue
            starts.append((re.sub(r"\s+", " ", s), rel_i))

    entries: List[Dict[str, Any]] = []
    for idx, (title, pos) in enumerate(starts):
        next_pos = starts[idx + 1][1] if idx + 1 < len(starts) else len(chunk)
        day_slice = chunk[pos:next_pos]
        hours = split_day_into_hours(day_slice, f"{season_key}-{idx + 1}")
        if hours:
            entries.append({
                "id": f"{season_key}-{idx + 1}",
                "title": title,
                "hours": hours,
            })

    return {
        "season": season_key,
        "title": season_title,
        "entries": entries,
    }


def write_json(filename: str, payload: Any) -> int:
    path = os.path.join(OUT_DIR, filename)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    return os.path.getsize(path)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(INPUT_TXT, "r", encoding="utf-8") as f:
        lines = [normalize_unicode(l.rstrip()) for l in f]

    manifest: Dict[str, Any] = {
        "sourcePdf": "/assets/aistudio/catholicinart.com_Ca_c_Gio___Kinh_Phu_ng_Vu__9ef88538.pdf",
        "sourceTitle": "Các Giờ Kinh Phụng Vụ (Nhóm Phiên Dịch Các Giờ Kinh Phụng Vụ)",
        "totalPages": 9359,
        "psalterWeeks": {},
        "complineFile": "compline.json",
        "sanctoraleMonths": {},
        "solemnities": [],
        "commons": [],
        "seasons": {},
    }

    total_bytes = 0

    # 1. 4-Week Psalter
    psalter = extract_psalter_weeks(lines)
    for wk, data in psalter.items():
        fname = f"psalter-w{wk}.json"
        sz = write_json(fname, data)
        total_bytes += sz
        manifest["psalterWeeks"][str(wk)] = {
            "file": fname,
            "title": data["title"],
            "days": {k: {"dayName": v["dayName"], "hours": list(v["hours"].keys())} for k, v in data["days"].items()},
        }

    # 2. 7-Day Compline
    compline = extract_compline(lines)
    sz = write_json("compline.json", compline)
    total_bytes += sz

    # 3. 12-Month Sanctorale
    months = extract_sanctorale_months(lines)
    for mon, data in months.items():
        fname = f"sanctorale-{mon:02d}.json"
        sz = write_json(fname, data)
        total_bytes += sz
        manifest["sanctoraleMonths"][f"{mon:02d}"] = {
            "file": fname,
            "title": data["title"],
            "dates": {
                mmdd: [{"id": e["id"], "title": e["title"], "rankNote": e["rankNote"], "commonRef": e["commonRef"]} for e in arr]
                for mmdd, arr in data["entriesByDate"].items()
            },
        }

    # 4. Solemnities
    solemnities = extract_solemnities(lines)
    total_bytes += write_json("solemnities.json", solemnities)
    manifest["solemnities"] = [
        {"slug": k, "title": v["title"], "hours": list(v["hours"].keys())}
        for k, v in solemnities["items"].items()
    ]

    # 5. Commons (Phần Chung)
    commons = extract_commons(lines)
    total_bytes += write_json("commons.json", commons)
    manifest["commons"] = [
        {"slug": k, "title": v["title"], "hours": list(v["hours"].keys())}
        for k, v in commons["items"].items()
    ]

    # 6. Proper of Seasons
    seasons_defs = [
        ("ADVENT", "Mùa Vọng & Giáng Sinh", 90772, 146858, "season-advent-christmas.json"),
        ("LENT", "Mùa Chay & Tuần Thánh", 146858, 187298, "season-lent.json"),
        ("EASTER", "Mùa Phục Sinh", 187298, 235837, "season-easter.json"),
    ]
    for s_key, s_title, s_start, s_end, fname in seasons_defs:
        s_data = extract_season_entries(lines, s_start, s_end, s_key.lower(), s_title)
        total_bytes += write_json(fname, s_data)
        manifest["seasons"][s_key] = {
            "file": fname,
            "title": s_title,
            "entryCount": len(s_data["entries"]),
            "entries": [{"id": e["id"], "title": e["title"], "hours": list(e["hours"].keys())} for e in s_data["entries"]],
        }

    total_bytes += write_json("index.json", manifest)

    # Summary stats
    total_feasts = sum(
        sum(len(arr) for arr in m["entriesByDate"].values())
        for m in months.values()
    )
    print(f"Extracted KPV PDF library into {OUT_DIR}:")
    print(f"  Total JSON bytes: {total_bytes / (1024*1024):.2f} MB")
    print(f"  Psalter weeks: {len(psalter)} (28 days)")
    print(f"  Compline days: {len(compline['days'])}")
    print(f"  Sanctorale months: {len(months)} ({total_feasts} feast/memorial entries)")
    print(f"  Solemnities: {len(solemnities['items'])}, Commons: {len(commons['items'])}")
    for k, v in manifest["seasons"].items():
        print(f"  Season {k}: {v['entryCount']} day entries")


if __name__ == "__main__":
    main()
