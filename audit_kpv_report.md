# Vietnamese KPV Liturgical Audit Report (`FamVin` vs `kpv.vn`)

- **Batch / Scope:** Batch 1 — Advent & Christmas
- **Date Range:** `2026-11-29` → `2027-01-10` (**43 days**, **301 hours**)
- **Branch:** `CM` | **Generated:** `2026-12-21T11:18:40.125Z`
- **Local FamVin Structural Integrity:** **301/301** hours passed all checks (**0** structural issues)
- **Live `kpv.vn` Comparison:** **0** compared (**0** matched) · **301** `SKIPPED (kpv.vn guest accessWindow)`

## `kpv.vn` Guest `accessWindow` & Remote Fetch Notes

- **301 hours** — `SKIPPED (kpv.vn guest accessWindow (HTTP 403 Cloudflare challenge))`

> **Note:** `kpv.vn` enforces Cloudflare bot protection and a rolling guest `accessWindow` / `web-token` (`HTTP 401`/`403`) for unauthenticated requests. To run live HTML diffs against `kpv.vn`, supply an authenticated session cookie via `KPV_COOKIE="..." npm run audit:kpv -- --batch=1`. Cached responses are stored in `.tmp/kpv-cache/YYYY-MM-DD/<hour>.json`.

## Batch 1 Fixed Liturgical Root Causes (`2026-11-29` → `2027-01-10`)

1. **Root Cause 1 — Post-Epiphany Weekdays (`2027-01-04`–`2027-01-09`) & Baptism of the Lord (`2027-01-10` OOR):**
   - Added authoritative `buildAfterEpiphanyDaySections` and `buildBaptismOfLordDaySections` in `src/data/christmas-liturgy-proper.ts` and wired them into `src/lib/kpv-book-loader.ts`.
   - Post-Epiphany Midday (`MIDDAY_TERCE/SEXT/NONE`) now uses the 3 verbatim Post-Epiphany antiphons (`CHRISTMAS_AFTER_EPIPHANY` in `src/data/midday-psalmody-rules.ts`), proper Mon–Sat short readings (`Đnl 4,7`/`Is 12,5-6`/`x. Tb 14,6-7` Mon; `Is 45,13`/`Is 48,20`/`Is 65,1` Tue; `1 Tm 1,15`/`Kh 21,23-24`/`1 Ga 1,5` Wed; `Is 2,3-4`/`Is 9,1`/`Is 60,4-5` Thu; `Gr 31,7-8`/`Gr 31,11-12`/`Dcr 8,7-8` Fri; `Ed 20,41-42a`/`Ed 34,11-12`/`Mk 2,12` Sat), exact Post-Epiphany responsories, and each day’s clean Collect instead of falling back to Ordinary Time Week 2.
   - Post-Epiphany OOR (`2027-01-04`–`2027-01-09`) uses Epiphany OOR hymn (`Ba hiền sĩ thoạt nhìn Con Trẻ`), proper psalms, exact Mon/Tue/Wed–Sat responsories, and proper Collect; MP/EP2 clean up Mon `2-` prefix, Mon Vespers `Lời cầu`, Wed/Thu MP `Lời cầu` & Benedictus, Fri MP `Is 45,22-24`, and `"Kinh Lạy Cha"` collect wrappers.
   - Baptism of the Lord (`2027-01-10`) OOR uses `Ba hiền sĩ thoạt nhìn Con Trẻ` (with `Thuở Gioan thi hành sứ mệnh` as alternative), `Tv 28` / `Tv 65, I` / `Tv 65, II`, responsory `X Đây là Con Ta yêu dấu, Đ hãy vâng nghe lời Người.`, and Baptism Collect.
2. **Root Cause 2 — Feast Stub Expansion (`2026-11-30` St. Andrew & Sanctorale Stubs) & Common Midday Antiphons:**
   - Guarded direct Sanctorale return in `src/lib/kpv-book-loader.ts` and `src/engine/liturgical-hour-assembler.ts` against stub feast hours referencing `"Ca vịnh tuần I Chúa nhật"` / `"Ca vịnh lấy Phần Chung"`.
   - St. Andrew (`2026-11-30`) MP & EP2 now expand cleanly from `THANH_TONG_DO` (trimming leaked `"Phần Chung Thánh Trinh Nữ"` tail), preserving Sunday W1 / Common of Apostles psalmody with St. Andrew’s 3 numbered proper antiphons, Common Hymn, Reading, Responsory, Intercessions, proper Gospel Canticle antiphon, and proper Collect.
   - Common of Apostles Midday single antiphons (`Anh em hãy đi rao giảng Tin Mừng Nước Thiên Chúa...`, `Phần Thầy, Thầy ở với anh em...`, `Có kiên trì, anh em mới giữ được mạng sống.`) are preserved on Feasts/Solemnities instead of being overwritten by Advent weekday midday antiphons.
3. **Root Cause 3 — Before-Epiphany Midday Short Readings (`2027-01-02`):**
   - Updated `BEFORE_EPIPHANY_MIDDAY_PROPER` in `src/data/christmas-liturgy-proper.ts` with exact KPV readings (`1 Tm 1,15`, `Kh 21,23-24`, `1 Ga 1,5`) and Christmas responsories.
4. **Root Cause 4 — Trailing PDF Bleed & Rubric Cleanup:**
   - Stripped trailing `"Lời nguyện khi..."` from `THANH_TIEN_SI` OOR responsory (`2026-12-14`, `2027-01-02`), stripped trailing `"Giờ Ba"`/`"Giờ Sáu"`/`"Giờ Chín"` from Baptism of the Lord (`2027-01-10`) Midday psalmody/responsories, and removed stray `"Lời nguyện thay đổi mỗi ngày."` rubrics and `"T[2-7]Kinh Sách"` headers in `polishKpvPdfSections`.

## Detailed Findings & Mismatch Table

_No mismatches or structural issues detected across all audited hours._
