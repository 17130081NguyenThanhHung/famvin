# QUY TẮC PHỤNG VỤ & KIẾN TRÚC LẮP GHÉP KINH CÁC GIỜ KINH PHỤNG VỤ

> Tài liệu chuẩn hóa quy tắc Phụng vụ Rôma (GNLYC / GILH), Lịch Riêng Giáo Hội Việt Nam (HĐGMVN), và Lịch Riêng Gia Đình Vinh Sơn (`CM` / `DC`), được thiết kế **tái sử dụng cho mọi năm phụng vụ** (không hardcode năm dương lịch) và làm nền tảng mở rộng các gói ngôn ngữ `fr`, `es`, `it`.

---

## 1. Thứ bậc ưu tiên, Chuyển lễ & Kinh Chiều I

Hệ thống sử dụng trọng số ưu tiên (`precedenceWeight` — số càng nhỏ, bậc càng cao) trong `src/data/roman-vietnam-sanctorale.ts` (`CANONICAL_RANKS`) và bộ giải ưu tiên `src/engine/precedence-engine.ts` (`resolveLiturgicalDay`).

### 1.1 Bảng thứ tự ưu tiên (GNLYC §59)

| Trọng số | Mã bậc (`rankCode`) | Ý nghĩa phụng vụ | Kinh Chiều I |
| :---: | :--- | :--- | :---: |
| **1** | `TRIDUUM` | **Tam Nhật Vượt Qua** (từ chiều tối Thứ Năm Tuần Thánh đến hết Kinh Chiều II Chúa Nhật Phục Sinh) | Không |
| **2** | `SOLEMNITY_LORD` | **Lễ Trọng của Chúa** (Giáng Sinh, Hiển Linh, Phục Sinh, Lên Trời, Hiện Xuống, Chúa Ba Ngôi, Mình Máu Thánh Chúa, Thánh Tâm, Chúa Ki-tô Vua…) | Có |
| **2** | `ASH_WEDNESDAY` | **Thứ Tư Lễ Tro** (Ngày đặc ưu bậc cao) | Không |
| **2** | `PRIVILEGED_WEEKDAY_HOLY_WEEK` | **Các ngày Thứ Hai – Thứ Tư Tuần Thánh** | Không |
| **2** | `EASTER_OCTAVE` | **Tuần Bát Nhật Phục Sinh** (Thứ Hai – Thứ Bảy trong Tuần Bát Nhật) | Không |
| **3** | `SUNDAY_ADVENT_LENT_EASTER` | **Chúa Nhật Mùa Vọng, Mùa Chay, Mùa Phục Sinh** | Có |
| **3** | `ALL_SOULS` | **Lễ Cầu cho Các Tín Hữu Đã Qua Đời (02/11)** | Không |
| **4** | `SOLEMNITY_GENERAL` | **Lễ Trọng Lịch Chung Rôma** (01/01, 19/03, 25/03, 24/06, 29/06, 15/08, 01/11, 08/12) & Lễ Trọng Lịch Riêng VN (24/11 tại locale `vi`) | Có |
| **5** | `SOLEMNITY_PROPER` | **Lễ Trọng Riêng Hội Dòng Vinh Sơn theo nhánh** (`branchOverrides`):<br>• Nhánh **`CM`** (Tu Hội Truyền Giáo): **chỉ nâng bậc** Thánh Vinh Sơn Phaolô (**27/09**) lên `SOLEMNITY_PROPER`.<br>• Nhánh **`DC`** (Tu Hội Nữ Tử Bác Ái): **chỉ nâng bậc** Thánh nữ Lu-i đờ Ma-ri-lắc (**09/05**) lên `SOLEMNITY_PROPER`.<br>• Khi Lễ Trọng Riêng (`weight 5`) trùng Chúa Nhật Thường Niên (`weight 7`), Lễ Trọng Riêng thắng ưu tiên chính. | Có |
| **6** | `FEAST_LORD` | **Lễ Kính của Chúa** (Thánh Gia, Dâng Chúa Trong Đền Thờ `02/02`, Chúa Chịu Phép Rửa, Chúa Hiển Dung `06/08`, Suy Tôn Thánh Giá `14/09`, Cung Hiến Đền Thờ La-tê-ra-nô `09/11`).<br>*(Tại locale `vi`, Mùng 2 & Mùng 3 Tết Nguyên Đán trong Mùa Thường Niên cũng dùng trọng số `6` để ưu tiên trên Chúa Nhật Thường Niên, nhưng nhường Thứ Tư Lễ Tro và Chúa Nhật Mùa Chay.)* | **Chỉ khi rơi vào Chúa Nhật** |
| **7** | `SUNDAY_ORDINARY` | **Chúa Nhật Mùa Thường Niên** | Có |
| **8** | `FEAST` | **Lễ Kính Đức Mẹ & Các Thánh** (ví dụ `22/02` Lập Tông Tòa Thánh Phê-rô, `28/12` Các Thánh Anh Hài, các Thánh Tông Đồ…). **Không bao giờ** vượt trên bất kỳ Chúa Nhật nào (`Math.max(8, rawWeight)`). | Không |
| **9** | `PRIVILEGED_WEEKDAY` | **Ngày Thường Đặc Ưu**:<br>• Ngày `17/12 – 24/12` (Mùa Vọng, Điệp ca *O*)<br>• Ngày thường Mùa Chay (từ Thứ Năm sau Lễ Tro đến Thứ Bảy trước Lễ Lá)<br>• Ngày thường trong Tuần Bát Nhật Giáng Sinh (`29/12 – 31/12`) | Không |
| **10** | `MEMORIAL_OBLIGATORY` | **Lễ Nhớ Bắt Buộc** (Lịch Chung & Lịch Riêng Vinh Sơn). Lễ Nhớ Riêng Vinh Sơn không phải `SOLEMNITY_PROPER` được xếp thành phương án chọn kèm trong *Phương án Phụng vụ Trong ngày* để không ghi đè Lịch Chung. | Không |
| **11** | `MEMORIAL_OPTIONAL` | **Lễ Nhớ Tự Do**. Nếu một ngày thường chỉ có Lễ Nhớ Tự Do (không có bậc cao hơn), hệ thống mặc định hiển thị **Ngày thường trong mùa** và đặt Lễ Nhớ Tự Do ngay bên cạnh để người dùng chọn bằng 1 chạm. | Không |
| **12** | `MEMORIAL_COMMEMORATION` | **Kỷ niệm tùy chọn (Commemoration)**: Mọi Lễ Nhớ Bắt Buộc / Tự Do rơi vào ngày thường Mùa Chay hoặc `17/12 – 24/12` tự động giáng xuống bậc Kỷ niệm — giữ nguyên màu Tím, Thánh vịnh, Điệp ca, Bài đọc của ngày thường trong mùa, chỉ thêm Lời nguyện thánh nhân nếu người dùng chọn. | Không |
| **13** | `WEEKDAY` | **Ngày thường Mùa Thường Niên / Mùa Vọng (trước 17/12) / Mùa Giáng Sinh (sau 01/01) / Mùa Phục Sinh (sau Bát Nhật)** | Không |

### 1.2 Luật chuyển Lễ Trọng (`resolveFixedCelebrationDateForYear` — GNLYC §5 & §60)

Mọi phép tính chuyển lễ đều tính động theo năm dương lịch `year` và ngày Phục Sinh `E = calculateEasterSundayUTC(year)`:

1. **Thánh Giu-se (`19/03`)**:
   - Nếu rơi vào **Tuần Thánh** (`E - 7 ≤ offset ≤ E`): dời về **Thứ Bảy trước Chúa Nhật Lễ Lá** (`E - 8`).
   - Nếu rơi vào **Chúa Nhật Mùa Chay**: dời sang **Thứ Hai `20/03`**.
2. **Lễ Truyền Tin (`25/03`)**:
   - Nếu rơi vào **Tuần Thánh hoặc Tuần Bát Nhật Phục Sinh** (`E - 7 ≤ offset ≤ E + 7`, ví dụ Thứ Năm Tuần Thánh hay Chúa Nhật Lễ Lá): dời sang **Thứ Hai sau Chúa Nhật II Phục Sinh** (`E + 8`).
   - Nếu rơi vào **Chúa Nhật Mùa Chay**: dời sang **Thứ Hai `26/03`**.
3. **Các Lễ Trọng khác (kể cả Lễ Trọng Lịch Chung như Đức Mẹ Vô Nhiễm `08/12` và Lễ Trọng Riêng Vinh Sơn)**:
   - Nếu rơi vào **Tuần Thánh hoặc Tuần Bát Nhật Phục Sinh** (`E - 7 ≤ offset ≤ E + 7`): dời sang `E + 8` (hoặc `E + 9` nếu Lễ Truyền Tin đã chiếm `E + 8`).
   - Nếu rơi vào **Chúa Nhật Mùa Vọng, Mùa Chay hoặc Mùa Phục Sinh** (`weight 3`): dời sang **Thứ Hai kế tiếp** (`+1 ngày`, ví dụ `08/12` trùng Chúa Nhật II Mùa Vọng → chuyển sang Thứ Hai `09/12`).
   - Ngày gốc ghi nhận `transferredOutCelebrations` và ngày cử hành ghi nhận `transferredFromISO`.

### 1.3 Luật Kinh Chiều I (`doesCelebrationHaveFirstVespers` — GNLYC §11)

- **Có Kinh Chiều I** vào chiều hôm trước:
  1. Mọi **Chúa Nhật** trong năm (`SUNDAY_ADVENT_LENT_EASTER`, `SUNDAY_ORDINARY`).
  2. Mọi **Lễ Trọng** (`SOLEMNITY_LORD`, `SOLEMNITY_GENERAL`, `SOLEMNITY_PROPER`).
  3. **Lễ Kính của Chúa** (`FEAST_LORD`) **chỉ khi rơi vào Chúa Nhật**.
- **Không bao giờ có Kinh Chiều I**: Lễ Kính Đức Mẹ/Thánh nhân (`FEAST`), Lễ Nhớ Bắt Buộc/Tự Do, Kỷ niệm, Ngày thường.
- **Kích hoạt**: Khi ngày mai có Kinh Chiều I và `tomorrowWinner.effectiveWeight <= todayWinner.effectiveWeight` (`hasFirstVespersEve = true`), hệ thống hiển thị tab `Kinh Chiều I` và tự động chuyển sang Kinh Chiều I từ **16:30 giờ địa phương** (`hourDecimal >= 16.5`).
- **Các ranh giới mùa đặc biệt**:
  - **24/12 từ 16:30**: Mùa Vọng kết thúc hoàn toàn, Mùa Giáng Sinh khai mạc với Kinh Chiều I Lễ Giáng Sinh.
  - **Thứ Năm Tuần Thánh**: Trước 16:30 vẫn là Mùa Chay (Tuần VI); từ 16:30 trở đi khai mạc **Tam Nhật Vượt Qua** (`TRIDUUM`).

---

## 2. Ánh xạ dữ liệu, Tuần Thánh Vịnh (`I–IV`) & Quy trình lắp ghép giờ kinh

### 2.1 Công thức lịch động (`src/engine/easter-calendar.ts`)

Tất cả mốc phụng vụ được tính thuần toán học cho mọi năm `year`:

- **Chúa Nhật Phục Sinh (`E`)**: Thuật toán Gregorian Butcher–Meeus (`calculateEasterSundayUTC`).
- **Chúa Nhật I Mùa Vọng**: Chúa Nhật gần ngày `30/11` nhất (từ `27/11` đến `03/12`, `calculateFirstAdventSundayUTC`).
- **Chu kỳ Năm Phụng Vụ (`A / B / C` & Năm Lẻ `ODD` / Chẵn `EVEN`)**: Chuyển năm ngay vào **Chúa Nhật I Mùa Vọng** (kể cả từ Kinh Chiều I Thứ Bảy áp Chúa Nhật I Mùa Vọng), với `liturgicalYear = date >= firstAdvent ? year + 1 : year`, `liturgicalYear % 3`: `1 → A`, `2 → B`, `0 → C`.
- **Các lễ di động theo chuẩn HĐGMVN**:
  - **Lễ Hiển Linh**: Chúa Nhật trong khoảng `02/01 – 08/01` (`calculateEpiphanyVietnamUTC`).
  - **Chúa Chịu Phép Rửa**: Chúa Nhật sau Lễ Hiển Linh; nếu Hiển Linh rơi vào `07/01` hoặc `08/01` thì cử hành vào **Thứ Hai ngay sau đó** (`calculateBaptismOfLordUTC`, GNLYC §38).
  - **Lễ Thánh Gia Thất**: Chúa Nhật trong Tuần Bát Nhật Giáng Sinh (`26/12 – 31/12`); nếu `25/12` là Chúa Nhật thì cử hành vào **Thứ Sáu `30/12`** (`calculateHolyFamilyUTC`).
  - **Thứ Tư Lễ Tro**: `E - 46`; **Lễ Lá**: `E - 7`; **Tam Nhật**: `E - 3` đến `E`; **Bát Nhật Phục Sinh**: `E` đến `E + 7`.
  - **Lễ Lên Trời**: `E + 42` (Chúa Nhật VII Phục Sinh tại VN); **Hiện Xuống**: `E + 49`; **Đức Maria Mẹ Hội Thánh**: `E + 50`; **Chúa Ba Ngôi**: `E + 56`; **Mình Máu Thánh Chúa**: `E + 63` (Chúa Nhật tại VN); **Thánh Tâm**: `E + 68`; **Trái Tim Vô Nhiễm**: `E + 69`.
  - **Chúa Nhật Ki-tô Vua**: `firstAdvent - 7`; **Chúa Nhật Kính Trọng Thể Các Thánh Tử Đạo VN**: `firstAdvent - 14`.

### 2.2 Quy tắc Tuần Thánh Vịnh (`I–IV`) tái sử dụng mọi năm

Công thức chung cho các mùa có đánh số tuần: `psalterWeek = ((seasonWeek - 1) % 4) + 1`, với các quy tắc đặc biệt chuẩn GILH & KPV:

| Mùa / Giai đoạn | Quy tắc Tuần Thánh Vịnh (`psalterWeek`) |
| :--- | :--- |
| **Mùa Vọng** (`Tuần I–IV`) | Tuần `1 → 4` tương ứng `W1 → W4`. |
| **Mùa Giáng Sinh** (`25/12` → Chúa Chịu Phép Rửa) | • **`25/12` đến Thứ Bảy sau Giáng Sinh**: **KHÔNG** reset về W1; tiếp nối **Tuần IV** từ Tuần IV Mùa Vọng.<br>• **Chúa Nhật trong Tuần Bát Nhật (Thánh Gia)** → Thứ Bảy trước Hiển Linh: bắt đầu **Tuần I** (nếu `25/12` là Chúa Nhật và không có Chúa Nhật trong `26–31/12`, Tuần I bắt đầu từ `01/01`).<br>• **Chúa Nhật Hiển Linh** → **Lễ Chúa Chịu Phép Rửa**: chuyển sang **Tuần II**. |
| **Mùa Thường Niên I** (từ ngày sau Chúa Chịu Phép Rửa) | Bắt đầu **Tuần I** (`seasonWeek = 1`, `psalterWeek = 1`), tính tiếp `((seasonWeek - 1) % 4) + 1` cho tới Thứ Ba trước Lễ Tro. |
| **Những ngày sau Thứ Tư Lễ Tro** (`E - 46` đến `E - 43`) | Dùng **Tuần IV** (`seasonWeek = 0`, `psalterWeek = 4`). |
| **Mùa Chay** (từ Chúa Nhật I Mùa Chay đến Thứ Tư Tuần Thánh) | Chúa Nhật I Mùa Chay bắt đầu **Tuần I** (`W1`), tăng tuần tự đến Tuần Thánh (`Tuần VI → W2`). |
| **Tam Nhật Vượt Qua** (`E - 3` đến `E - 1`) | Dùng **Tuần II** (`psalterWeek = 2`, nối tiếp Tuần Thánh). |
| **Mùa Phục Sinh** (`Tuần I–VII`) | Chúa Nhật Phục Sinh bắt đầu **Tuần I** (`((seasonWeek - 1) % 4) + 1`). |
| **Mùa Thường Niên II** (từ Thứ Hai sau Hiện Xuống đến Chúa Nhật XXXIV) | Tính ngược từ Chúa Nhật Ki-tô Vua (`seasonWeek = 34 - weeksBeforeChristKing`), sau đó `((seasonWeek - 1) % 4) + 1`. |

### 2.3 Thứ tự tra cứu kho dữ liệu & Lắp ghép 4 tầng

**Các gói dữ liệu tĩnh**:
- Tiếng Việt (`/public/data/kpv-book/`): `index.json`, `psalter-w1..4.json`, `compline.json`, `season-advent-christmas.json`, `season-lent.json`, `season-easter.json`, `sanctorale-01..12.json`, `commons.json`, `solemnities.json`, `oor-readings-vi.json`.
- Tiếng Anh (`/public/data/kpv-book-en/`): cấu trúc song song + `ordinary-rites.json`, `ordinary-sundays.json`, `oor-readings-en.json` (namespace cache hoàn toàn tách biệt với `vi`).

**Thứ tự ưu tiên tra cứu & lắp ghép (`Riêng → Chung → Mùa → Tuần Thánh Vịnh`, cộng lớp CMS overrides)**:
1. **CMS Overrides (`hourSlotOverrides` / `customPsalter`)**: Ghi đè theo từng slot nếu quản trị viên tùy chỉnh, với 4 tầng kế thừa: `Lễ Riêng Vinh Sơn → Lễ Chung → Phần Chung (Common Buffer) → Mùa → Tuần Thánh Vịnh`.
2. **Phần Riêng của Lễ / Bát Nhật / Mùa Đặc Biệt**:
   - Đêm/Ngày Giáng Sinh, Tuần Bát Nhật Giáng Sinh (`26–31/12` trong `advent-45` & `src/data/christmas-liturgy-proper.ts`), Thánh Gia, Đức Maria Mẹ Thiên Chúa (`01/01`), Hiển Linh, Tuần Sau Hiển Linh, Chúa Chịu Phép Rửa, Mùa Vọng `17–24/12` (`advent-liturgy-proper.ts`), Lễ Trọng (`solemnities.json`), Lễ Thánh theo tháng (`sanctorale-MM.json`).
   - Tra Kinh Sách (`oor-readings-vi.json` / `oor-readings-en.json`) theo thứ tự: (1) `byDate[YYYY-MM-DD]` → (2) `bySlug[slug]` (gồm alias mùa) → (3) `byFixedMmDd[MM-DD]` (chỉ khi không phải Chúa Nhật).
3. **Phần Chung Các Thánh (`commons.json`)**: Tự động mở rộng các mục chỉ ghi tham chiếu ngắn (stub) theo `commonRef` (Tông Đồ, Tử Đạo, Mục Tử, Tiến Sĩ, Trinh Nữ, Đức Maria…).
4. **Mùa Phụng Vụ (`season-*.json`)**: Thánh thi, Điệp ca, Bài đọc ngắn, Xướng đáp, Lời cầu, Lời nguyện của Mùa Vọng / Chay / Phục Sinh / Giáng Sinh.
5. **Tuần Thánh Vịnh (`psalter-w1..4.json`) & Kinh Tối (`compline.json`)**: Nền Ca vịnh cố định theo `(psalterWeek, dayOfWeek)` (riêng Lễ Trọng & Lễ Kính dùng Ca vịnh Chúa Nhật Tuần I cho Kinh Sáng; Kinh Trưa dùng Thánh vịnh Bậc Thang hoặc Thánh vịnh ngày hiện tại theo đúng quy định KPV).

### 2.4 Các nghi thức đặc thù bắt buộc

- **Kinh đầu tiên trong ngày (`firstHourOfDay`: `Kinh Sách` ↔ `Kinh Sáng`)** (`src/data/invitatory-psalms.ts`):
  - Giờ nào được chọn làm **Kinh đầu tiên trong ngày**: Mở đầu bằng *"Lạy Chúa Trời, xin mở miệng con, / cho con cất tiếng ngợi khen Ngài."* + Điệp ca Giáo đầu đồng bộ + Thánh vịnh Giáo đầu (`Tv 94 / 99 / 66 / 23`, có nút thu gọn và khôi phục *"Mở lại Thánh vịnh giáo đầu"*).
  - Giờ còn lại: Ẩn hoàn toàn Thánh vịnh Giáo đầu và Điệp ca Giáo đầu, mở đầu bằng *"Lạy Chúa Trời, xin tới giúp con. / Muôn lạy Chúa, xin mau phù trợ."* + Vinh Danh (+ Ha-lê-lui-a ngoài Mùa Chay/Tam Nhật).
- **Thánh ca *Te Deum* (GILH §68)** (`shouldEnableTeDeumByRubric` trong `src/services/liturgical-slot-inheritance.ts`):
  - **Đọc**: Mọi Chúa Nhật **ngoài Mùa Chay**, mọi Lễ Trọng, mọi Lễ Kính, và các ngày trong **Tuần Bát Nhật Phục Sinh & Giáng Sinh** (`26–31/12`).
  - **Không đọc**: Mọi Chúa Nhật & ngày thường Mùa Chay, Tam Nhật Vượt Qua, ngày thường Mùa Vọng, các ngày thường sau `01/01` (như `02/01` và `04–08/01`), Lễ Nhớ và ngày thường Thường Niên.
- **Thánh ca Đa-ni-en `Tc Đn 3,57-88.56`**:
  - Theo quy định phụng vụ, **KHÔNG đọc kinh Vinh Danh** sau `Tc Đn 3,57-88.56` (vì câu cuối tự thân đã là lời chúc tụng Ba Ngôi).
- **Kinh Tối (Compline — GILH §88)** (`resolveComplineDayKey` & `formatComplineSourceLabel` trong `src/lib/kpv-book-loader.ts`):
  - **Đêm vọng Chúa Nhật hoặc Lễ Trọng** (`hasFirstVespersEve = true`): dùng bộ Ca vịnh tối Thứ Bảy (`dayKey = '6'`: `Tv 4` + `Tv 133`, `Đnl 6,4-7`).
  - **Chúa Nhật, mọi Lễ Trọng rơi vào ngày thường, và các ngày trong Tuần Bát Nhật Giáng Sinh**: dùng bộ Ca vịnh tối Chúa Nhật (`dayKey = '0'`: `Tv 90`, `Kh 22,4-5`).
  - **Các ngày khác (kể cả Lễ Kính & Lễ Nhớ)**: dùng Kinh Tối đúng thứ trong tuần (`'1'..'5'`).
  - **Lời nguyện kết thúc Kinh Tối**: Chỉ hiển thị **duy nhất 1 lời nguyện** đúng bối cảnh (tối Thứ Bảy áp Chúa Nhật / tối Chúa Nhật / tối áp hoặc chính Lễ Trọng không trùng Chúa Nhật), loại bỏ hoàn toàn ghi chú chỉ dẫn thô và không rò rỉ điệp ca Tam Nhật Thánh ra ngoài `TRIDUUM`.
- **Lời nguyện Kinh Trưa (GILH §54)**: Tự động rút gọn câu kết Ba Ngôi dài sang dạng ngắn (*"Người hằng sống và hiển trị muôn đời."*) qua `shortenMiddayCollectConclusion`.

---

## 3. Edge Cases & Quy chuẩn bắt buộc khi mở rộng gói ngôn ngữ (`fr`, `es`, `it`)

Khi bổ sung gói dữ liệu bản địa mới (`/public/data/kpv-book-fr/`, `kpv-book-es/`, `kpv-book-it/`) hoặc biên tập nội dung đa ngôn ngữ, cần tuân thủ nghiêm ngặt các nguyên tắc sau:

1. **Chuỗi fallback cố định (`resolveLohBookFallbackChain` & `AVAILABLE_LOH_BOOK_LANGS`)**:
   - `vi` → `['vi']` (cô lập 100% trên `/data/kpv-book/`, **không bao giờ rò chuỗi tiếng Anh** vào giao diện `vi`).
   - `en` → `['en', 'vi']`.
   - `fr` / `es` / `it` → **`[lang, 'en', 'vi']`**: ưu tiên CMS full-localized override của `lang` → gói tĩnh bản địa `kpv-book-${lang}` (khi đăng ký vào `LOH_STATIC_BOOK_BASE_URLS` & `AVAILABLE_LOH_BOOK_LANGS`) → fallback sang `kpv-book-en` → chỉ dùng `kpv-book` (`vi`) nếu `en` cũng không có.
2. **Bảo toàn ký hiệu ngắt nhịp phụng vụ `*` và `†`**:
   - Luôn bật `preserveLiturgicalAsterisk: true` trong `liturgical-smart-formatter.ts`; **không bao giờ** để trình phân tích Markdown hiểu nhầm cặp `* ... *` thành chữ in nghiêng (`<em>`).
3. **Không tự động chèn sai nghi thức cố định**:
   - **Không thêm `"Amen."`** vào cuối *Kinh Lạy Cha* / *Our Father* / *Notre Père* / *Padre Nuestro* / *Padre Nostro* (`OUR_FATHER_CONTENT_BY_LANG` trong `src/data/morning-evening-fixed-rites.ts` — trong Phụng Vụ Giờ Kinh, Kinh Lạy Cha nối thẳng sang Lời nguyện kết thúc).
   - **Không thêm `"Chúng ta dâng lời cầu nguyện."`** vào Kinh Tối tiếng Việt (`NIGHT_PRAYER`).
   - **Không thêm kinh Vinh Danh** sau `Tc Đn 3,57-88.56` (áp dụng cho mọi ngôn ngữ).
4. **Thánh thi Giờ Trưa (`MIDDAY_TERCE` / `MIDDAY_SEXT` / `MIDDAY_NONE`) theo mùa**:
   - Tuân thủ đúng quy chuẩn từng mùa (`hour-supplements.ts`): Mùa Vọng giai đoạn `17–24/12` dùng Thánh thi Mùa Vọng cuối mùa; Mùa Vọng đầu mùa (`< 17/12`) và Mùa Giáng Sinh dùng 3 Thánh thi Giờ Trưa chuẩn theo từng giờ (`Giờ Ba` / `Giờ Sáu` / `Giờ Chín`). Khi thêm gói `fr`/`es`/`it`, phải tách rõ 3 Thánh thi theo giờ và phân mùa tương ứng, không gộp chung hay thay bằng bài ngoài chuẩn.
5. **Không hardcode `"Thứ Bảy"` / `"Saturday"` trên nhãn nguồn Kinh Tối Vọng Lễ Trọng**:
   - Khi `complineDayKey === '6'` nhưng `todayDayOfWeek !== 6` (đêm vọng Lễ Trọng rơi vào Thứ Hai–Thứ Sáu, ví dụ Thứ Năm `24/12` hoặc `31/12`), **tuyệt đối không** in tên thứ `"Thứ Bảy"` / `"Saturday"` / `"Samedi"` / `"Sábado"` / `"Sabato"`.
   - Luôn dùng `formatComplineSourceLabel`:
     - `vi`: `Kinh Tối · Vọng Lễ Trọng (<tên lễ>) — Các Giờ Kinh Phụng Vụ`
     - `en`: `Night Prayer · Vigil of Solemnity (<feast>) — Liturgy of the Hours (English)`
     - `fr`: `Complies · Vigile de Solennité (<fête>) — Liturgie des Heures`
     - `es`: `Completas · Vigilia de Solemnidad (<solemnidad>) — Liturgia de las Horas`
     - `it`: `Compieta · Vigilia di Solennità (<solennità>) — Liturgia delle Ore`
6. **Cấu trúc đa ngôn ngữ `church_saint_bios.translations` (`vi | en | fr | es | it`)**:
   - Mọi bản ghi tiểu sử Thánh Lịch Chung (`church_saint_bios`, tách biệt hoàn toàn với `saints_records` / `VincentianSaintRecord`) phải giữ đúng cấu trúc `translations: Partial<Record<'vi' | 'en' | 'fr' | 'es' | 'it', ...>>`, tra cứu theo thứ tự 3 tầng (`Tier 1 Vinh Sơn > Tier 2 church_saint_bios > Tier 3 Roman fallback`) và luôn sanitize khi hợp nhất (`{ merge: true }`).
7. **Bảo toàn dữ liệu cục bộ (`IndexedDB`) khi gặp `429` hoặc tải thiếu**:
   - Khi Firestore trả về lỗi hạn mức (`HTTP 429` / `resource-exhausted`), mất mạng, hoặc thiếu shard/document (`fetchChunkedCmsFromServer` trả `status: 'error'`), hệ thống **tuyệt đối không xóa hoặc ghi đè `IndexedDB` (`core_state`) và `localStorage`**, giữ nguyên 100% dữ liệu đang hoạt động ngoại tuyến cho người dùng.

---

## 4. Quy chuẩn bổ sung về Ca vịnh Lễ Kính, Tuần Bát Nhật Giáng Sinh, Biến thể Ấn bản & Lịch Địa phương

### 4.1 Ca vịnh Kinh Sáng của Lễ Kính (`FEAST_SAINT` & `FEAST_LORD`) trên cả 5 ngôn ngữ (`vi / en / fr / es / it`)
- Trong **Kinh Sáng (`MORNING_PRAYER`)**, mọi **Lễ Trọng (`SOLEMNITY_*`)**, **Lễ Kính của Chúa (`FEAST_LORD`)**, và **Lễ Kính Đức Mẹ & Các Thánh (`FEAST_SAINT`)** (ví dụ `24/08` Thánh Batôlômêô, `21/09` Thánh Mátthêu, `01/10` Thánh Têrêxa Hài Đồng Giêsu tại VN, `28/10` Thánh Simon & Giuđa, `30/11` Thánh Anrê…) **luôn dùng Ca vịnh Chúa Nhật Tuần I (`Tv 62 (63),2-9`, `Tc Đn 3,57-88.56`, `Tv 149`)** trên cả 5 ngôn ngữ (`vi`, `en`, `fr`, `es`, `it`).
- Bộ lắp ghép **không bao giờ** rơi về Ca vịnh ngày thường 4 tuần ở Kinh Sáng chỉ vì mục lễ trong `sanctorale-*.json` thiếu stub `"Ca vịnh tuần I"`.
- Chỉ các bậc **Lễ Nhớ Bắt Buộc (`MEMORIAL_OBLIGATORY`)**, **Lễ Nhớ Tự Do (`MEMORIAL_OPTIONAL`)**, **Kỷ niệm (`COMMEMORATION`)**, và **Ngày Thường (`FERIA`)** mới dùng Ca vịnh ngày thường theo chu kỳ 4 tuần Thánh Vịnh.

### 4.2 Lễ Kính trong Tuần Bát Nhật Giáng Sinh (`26–28/12`)
Các Lễ Kính trong Tuần Bát Nhật Giáng Sinh (`26/12` Thánh Têphanô, `27/12` Thánh Gioan Tông Đồ, `28/12` Các Thánh Anh Hài) tuân thủ cấu trúc giờ kinh kết hợp chuẩn GILH:
- **Kinh Sáng (`MORNING_PRAYER`)**: Phần riêng của Thánh (Điệp ca Giáo đầu, Thánh thi, Điệp ca Ca vịnh, Bài đọc ngắn, Xướng đáp, Điệp ca *Benedictus*, Lời cầu, Lời nguyện) + **Ca vịnh Chúa Nhật Tuần I** (`Tv 62 (63),2-9`, `Tc Đn 3,57-88.56`, `Tv 149`).
- **Giờ Trưa (`MIDDAY_TERCE` / `MIDDAY_SEXT` / `MIDDAY_NONE`)**: Phần riêng (Điệp ca, Bài đọc ngắn, Xướng đáp, Lời nguyện của ngày lễ) + **Ca vịnh ngày thường Tuần I** (đúng thứ trong tuần của Tuần Thánh Vịnh I).
- **Kinh Chiều (`EVENING_PRAYER_2`)**: **Ca vịnh, Bài đọc ngắn, Xướng đáp, Điệp ca *Magnificat* và Lời cầu của Tuần Bát Nhật Giáng Sinh** + **Lời nguyện riêng của Thánh** trong ngày.
- **Kinh Tối (`NIGHT_PRAYER`)**: Dùng **Kinh Tối Chúa Nhật** (`dayKey = '0'`: `Tv 90 (91)`, Bài đọc `Kh 22,4-5`, Lời nguyện tối Chúa Nhật).

### 4.3 Phân biệt Biến thể Hợp lệ giữa các Ấn bản với Bất biến Cấu trúc Bắt buộc
Khi đối chiếu dữ liệu giữa các ấn bản Phụng Vụ (HĐGMVN, US/ICEL, Liturgie des Heures, Liturgia de las Horas, Liturgia delle Ore), cần phân biệt rõ:
- **Biến thể hợp lệ giữa các ấn bản (không phải lỗi)**:
  1. Lựa chọn **Thánh thi** bản địa/tùy chọn theo từng Hội đồng Giám mục hoặc ấn bản.
  2. **Thánh vịnh Giáo đầu** tùy chọn giữa 4 Thánh vịnh chuẩn (`Tv 95 [94]`, `Tv 24 [23]`, `Tv 67 [66]`, `Tv 100 [99]`).
  3. **Bộ Thánh vịnh Bổ túc Giờ Trưa** (Thánh vịnh Bậc Thang `Tv 119–127` theo GILH §128) thay cho Thánh vịnh ngày hiện tại ở các giờ phụ.
  4. **Lời nguyện Thánh vịnh (`Psalm Prayer`)** tùy chọn sau mỗi Thánh vịnh (có trong một số ấn bản như EN/IT, không bắt buộc trong mọi ấn bản).
  5. **Lời nguyện Kinh Tối tùy chọn 1 / 2** theo ngày trong tuần hoặc theo ấn bản.
- **Bất biến cấu trúc bắt buộc (mọi sai lệch đều là lỗi cần sửa)**:
  1. Đúng bậc lễ, thứ tự ưu tiên GNLYC §59, luật chuyển Lễ Trọng, và kích hoạt Kinh Chiều I.
  2. Đúng mùa phụng vụ, chu kỳ năm `A / B / C` & `Lẻ / Chẵn`, và Tuần Thánh Vịnh `I–IV`.
  3. Đúng quy tắc chọn Ca vịnh theo bậc lễ (CN Tuần I cho Kinh Sáng Lễ Trọng/Lễ Kính; 4 tuần cho Lễ Nhớ/Ngày thường), không gộp dính 2 Thánh vịnh/Thánh ca vào cùng một mục, không rò rỉ ngôn ngữ chéo vào `vi`.
  4. Đúng quy tắc *Te Deum* (GILH §68), không thêm Vinh Danh sau `Tc Đn 3,57-88.56`, không thêm `"Amen."` sau Kinh Lạy Cha trong Giờ Kinh, đúng Kinh Tối theo bối cảnh (Vọng / Chúa Nhật / Ngày thường).

### 4.4 Khác biệt Lịch Địa phương (`VN` vs Lịch Chung Rôma / `US`)
- **`24/11` — Các Thánh Tử Đạo Việt Nam**:
  - Tại locale **`vi` (Lịch Riêng Việt Nam)**: bậc **Lễ Trọng (`SOLEMNITY_GENERAL`)** (có Kinh Chiều I vào chiều `23/11`).
  - Tại locale **`en / fr / es / it` (Lịch Chung Rôma)**: bậc **Lễ Nhớ Bắt Buộc (`MEMORIAL_OBLIGATORY`)** (trừ khi có override riêng theo nhánh).
- **`01/10` — Thánh Têrêxa Hài Đồng Giêsu, Trinh nữ, Tiến sĩ Hội Thánh**:
  - Tại locale **`vi` (Lịch Riêng Việt Nam — Bổn mạng các Xứ Truyền Giáo)**: bậc **Lễ Kính (`FEAST`)** (Kinh Sáng dùng Ca vịnh Chúa Nhật Tuần I).
  - Tại locale **`en` (Lịch Chung Rôma)**: bậc **Lễ Nhớ Bắt Buộc (`MEMORIAL_OBLIGATORY`)**.
- **Lễ Hiển Linh & Lễ Mình Máu Thánh Chúa**:
  - Đều được chuyển sang **Chúa Nhật** (Hiển Linh: Chúa Nhật trong khoảng `02/01–08/01`; Mình Máu Thánh Chúa: Chúa Nhật sau Lễ Chúa Ba Ngôi, `E + 63`) — áp dụng đồng nhất cho cả **Việt Nam (`VN`) và Hoa Kỳ (`US`)**.

### 4.5 Chu kỳ Phụng Vụ Chuẩn hóa (Canonical Liturgical Cycle Rules — GILH & Lectionary)

Hệ thống áp dụng nhất quán 3 tầng chu kỳ chuẩn phụng vụ trên toàn bộ 5 ngôn ngữ (`vi / en / fr / es / it`), tránh nhân bản giả tạo dữ liệu Kinh Sách sang 3 năm A/B/C:

| Thành phần Phụng vụ | Chu kỳ Chuẩn (Canonical Cycle) | Ghi chú kỹ thuật & mở rộng |
| :--- | :--- | :--- |
| **Thánh vịnh / Kinh Sáng (Lauds) / Giờ Trưa (Daytime) / Kinh Chiều (Vespers)** | **Chu kỳ Thánh vịnh 4 tuần (`W1–W4`)** + Phần Riêng Các Mùa & Các Thánh | Không đổi theo năm A/B/C; giữ nguyên nền `psalter-w1..4.json` kết hợp Propers. |
| **Kinh Sách — Bài đọc I & II (`OFFICE_OF_READINGS`)** | **Chu kỳ cố định 1 năm (Single-year fixed cycle)** làm mặc định | Khớp chuẩn `kpv.vn` & `divineoffice.org` (dùng `defaultReading` trong `seasonalCycles` và các mục riêng `byKey` / `byFixedMmDd` / `bySlug`). Giữ trường tùy chọn `yearCycle?: 'I' \| 'II'` (`'I' → ODD`, `'II' → EVEN`) để sẵn sàng mở rộng chu kỳ Kinh Thánh 2 năm (GILH §145) khi được yêu cầu rõ ràng. |
| **Điệp ca Thánh ca Tin Mừng Chúa Nhật (`Benedictus` / `Magnificat`) & Bài đọc Thánh Lễ (`Mass Readings`)** | **Chu kỳ Chúa Nhật 3 năm (`A · B · C`)**; ngày thường Thánh Lễ: **Năm I (Lẻ / `ODD`) & Năm II (Chẵn / `EVEN`)** | Điệp ca Tin Mừng Chúa Nhật dùng `LITURGICAL_YEAR_ABC_ANTIPHONS` (`src/data/liturgical-year-abc-antiphons.ts`); Bài đọc Thánh Lễ phân nhánh theo `sundayCycle` (`A / B / C`) và `weekdayCycle` (`ODD / EVEN`). |

---

## 5. Permanent Reference for Developers & Future AI Sessions

> Concise, canonical rules and anti-regression guardrails that MUST be preserved across every code, data, and sync update.

### 5.1 Liturgical Rank & Psalmody Matrix (GILH §§227–239)

| Liturgical Rank | Psalmody & Hour Assembly Rules |
| :--- | :--- |
| **Memorial (`MEMORIAL_FULL`)** | • **Lauds / Midday / Vespers:** Weekday 4-week Psalter (`W1–W4`) psalms.<br>• **Office of Readings (`OFFICE_OF_READINGS`):** Dynamic `(psalterWeek, dayOfWeek)` psalms (e.g., `en` `01-02` Sts. Basil & Gregory → `Psalm 105 (Part I–III)` on W1 Saturday).<br>• **Proper Elements:** Hymn, Short Reading, Responsory, Gospel Canticle Antiphon, Intercessions, and Collect ALWAYS prioritize **Proper → Common of Saints** — NEVER overwritten by the seasonal weekday hymn (e.g., `01-02` EN Morning Prayer = *"Jesus, Our Teacher, Loving Lord and Master"*). |
| **Privileged Commemoration (`MEMORIAL_COMMEMORATION` — Lent & Dec 17–24)** | • **100% Seasonal Weekday hour** (keeping seasonal psalms, antiphons, hymn, readings, and collect) + optional **Saint's Collect** (and OOR Reading II when selected). |
| **Feast of Saint (`FEAST_SAINT`)** | • **Morning Prayer (`MORNING_PRAYER`):** Sunday Week I (`Tv 62`, `Tc Đn 3`, `Tv 149`).<br>• **Evening Prayer & Office of Readings:** Proper / Common of Saints (never weekday psalter).<br>• **Midday:** Complementary psalms (`Tv 119–127`) or weekday psalms if the Common omits them. |
| **Solemnity & Feast of Lord (`SOLEMNITY` / `FEAST_LORD`, incl. CM `27/09` St. Vincent de Paul & DC `09/05` St. Louise de Marillac)** | • **100% Proper / Sunday Week I (Morning Prayer)** (`Tv 62`, `Tc Đn 3`, `Tv 149`).<br>• **Evening Prayer & OOR:** Proper / Common of Saints (never weekday psalter).<br>• **Midday Sext / None:** Common or Gradual-Complementary `Tv 122–127` (never weekday psalter, never abbreviated seed stub `svp-mp-1`). |

### 5.2 Canonical Cycle Rules (5 Languages `VI · EN · FR · ES · IT`)

- **Lauds / Daytime / Vespers:** 4-week Psalter (`W1–W4`) + Propers (unchanged across Years `A · B · C`).
- **Office of Readings (`Bài đọc I & II`):** Single-year fixed cycle by default (`yearCycle?: 'I' | 'II'` optional for the 2-year Biblical Lectionary).
- **Sunday Gospel Canticle Antiphons & Mass Readings:** 3-year cycle `A · B · C` (Mass weekdays: `Year I` odd / `Year II` even).

### 5.3 Authoritative Sources, Zero-Firestore Static Sync & GitHub Actions

- **`VI` Authoritative Source:** `kpv.vn` → `public/data/kpv-book/`, `public/data/mass-readings/vi.json`, `public/data/liturgy-hours/vi.json`.
- **`EN` Authoritative Source:** `divineoffice.org` + ICEL → `public/data/kpv-book-en/`, `public/data/mass-readings/en.json`, `public/data/liturgy-hours/en.json`.
- **Zero-Firestore Public Reads:** Public users read **100% static JSON** versioned via `/data/version.json` (`0` Firestore reads on public routes); Firebase Auth and Firestore are strictly scoped to `/admin`.
- **GitHub Actions (`sync-liturgy-all.yml`):**
  - Off-peak schedule: `17 19 * * 2` & `17 19 * * 5` (`02:17` AM Wed/Sat Vietnam time, UTC+7).
  - 7-day lookahead sync (`VI` & `EN`) with Safe Write protection, auto-commit/push, and automated GitHub Issue report notifying `@17130081NguyenThanhHung` (`permissions: contents: write, issues: write`, auto-closed on success).

### 5.4 Permanent Anti-Regression Guardrails (Past Bugs Never to Repeat)

1. **No `liturgies.net` hymn-title menu lists as 1-stanza hymns** (e.g., never emit `"From Heaven high I come to you"` / `"Go tell it on the mountain"` title lists).
2. **No lowercase truncated first hymn lines** (every hymn's opening stanza line must start cleanly with an uppercase letter, never mid-sentence fragments like `"born in our darkness"`).
3. **No seasonal weekday hymn overwriting a Memorial's Proper/Common hymn** (Proper → Common of Saints always wins over seasonal weekday hymns on `MEMORIAL_FULL`; Christmas After-Epiphany weekdays `d1..d6` must use Christmas/Epiphany hymns, never Ordinary Time hymns).
4. **No hardcoded fixed-year Psalter Week OOR psalms on Memorials** (always resolve dynamically from `(psalterWeek, dayOfWeek)`).
5. **No abbreviated seed overrides (`svp-mp-1`) shadowing Solemnities** (keep `INITIAL_HOURS_CONTENT` free of legacy stubs and strip legacy cached stubs during hydration/merging).
6. **Never create or edit `.github/workflows/*` inside Google AI Studio** (maintain the reference backup in `docs/workflows/` instead).
