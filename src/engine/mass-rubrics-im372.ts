import type { ResolvedLiturgicalDay } from '../types/liturgy';

export type RubricPermission = 'ALLOWED' | 'RESTRICTED' | 'FORBIDDEN';

export type MassRubricCode = 'V1' | 'V2' | 'V3' | 'D1' | 'D2' | 'D3';

export interface MassRubricItem {
  code: MassRubricCode;
  group: 'VOTIVE_RITUAL' | 'DEAD';
  status: RubricPermission;
  shortLabelVi: string;
  shortLabelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  imRef: string;
}

export interface DailyMassRubricsIM372 {
  tierId:
    | 'TRIDUUM_OR_OBLIGATION_SOLEMNITY_OR_STRONG_SUNDAY'
    | 'OTHER_SOLEMNITY'
    | 'ASH_WED_HOLY_WEEK_EASTER_OCTAVE'
    | 'ALL_SOULS'
    | 'ORDINARY_OR_CHRISTMAS_SUNDAY'
    | 'FEAST'
    | 'PRIVILEGED_WEEKDAY'
    | 'OBLIGATORY_MEMORIAL_OR_SEASON_WEEKDAY'
    | 'ORDINARY_WEEKDAY_OR_OPTIONAL_MEMORIAL';
  tierLabelVi: string;
  tierLabelEn: string;
  summaryVi: string;
  summaryEn: string;
  items: MassRubricItem[];
}

/**
 * Solemnities of Obligation (Lễ Trọng buộc / Lễ Trọng bậc I) where even Funeral Mass (D1)
 * is canonically forbidden under GIRM / IM 380.
 */
const SOLEMNITIES_OF_OBLIGATION_SLUGS = new Set([
  'nativity-of-the-lord',
  'mary-mother-of-god',
  'epiphany-of-the-lord',
  'ascension-of-the-lord',
  'pentecost-sunday',
  'corpus-christi',
  'assumption-of-mary',
  'all-saints',
  'immaculate-conception',
  'st-joseph',
  'sts-peter-and-paul',
  'christ-the-king',
  'easter-sunday',
]);

function buildItems(
  statuses: Record<MassRubricCode, RubricPermission>
): MassRubricItem[] {
  return [
    {
      code: 'V1',
      group: 'VOTIVE_RITUAL',
      status: statuses.V1,
      shortLabelVi: 'Nghi thức riêng',
      shortLabelEn: 'Ritual Masses',
      descriptionVi: 'Lễ có nghi thức riêng (Hôn phối, Khấn dòng, Truyền chức...)',
      descriptionEn: 'Ritual Masses (Marriage, Religious Profession, Ordination...)',
      imRef: 'IM 372',
    },
    {
      code: 'V2',
      group: 'VOTIVE_RITUAL',
      status: statuses.V2,
      shortLabelVi: 'Nhu cầu (ĐBQ)',
      shortLabelEn: 'Grave Need',
      descriptionVi: 'Lễ cầu cho các nhu cầu khi có lý do nghiêm trọng / theo lệnh Đấng Bản Quyền',
      descriptionEn: 'Masses for Various Needs in grave necessity / mandated by Ordinary',
      imRef: 'IM 374',
    },
    {
      code: 'V3',
      group: 'VOTIVE_RITUAL',
      status: statuses.V3,
      shortLabelVi: 'Ngoại lịch / Tùy ý',
      shortLabelEn: 'Votive / Choice',
      descriptionVi: 'Lễ ngoại lịch & Lễ cầu cho các nhu cầu theo mục vụ / lòng đạo đức',
      descriptionEn: 'Votive Masses & Masses for Various Needs for pastoral utility',
      imRef: 'IM 375–376',
    },
    {
      code: 'D1',
      group: 'DEAD',
      status: statuses.D1,
      shortLabelVi: 'An táng',
      shortLabelEn: 'Funeral Mass',
      descriptionVi: 'Thánh lễ An táng (cấm vào Lễ Trọng buộc, Tam Nhật & Chúa Nhật Mùa Vọng/Chay/PS)',
      descriptionEn: 'Funeral Mass (forbidden on Holy Days of Obligation, Triduum & strong Sundays)',
      imRef: 'IM 380',
    },
    {
      code: 'D2',
      group: 'DEAD',
      status: statuses.D2,
      shortLabelVi: 'Báo tử / Giỗ đầu',
      shortLabelEn: 'News / 1st Anniv.',
      descriptionVi: 'Thánh lễ khi nghe tin báo tử, cải táng lần cuối hoặc lễ giỗ giáp năm đầu tiên',
      descriptionEn: 'Mass on news of death, final burial, or first anniversary',
      imRef: 'IM 381a',
    },
    {
      code: 'D3',
      group: 'DEAD',
      status: statuses.D3,
      shortLabelVi: 'Cầu hồn thường',
      shortLabelEn: 'Daily Requiem',
      descriptionVi: 'Thánh lễ Cầu hồn thường ngày (chỉ được vào ngày thường Mùa Thường Niên không lễ nhớ buộc)',
      descriptionEn: 'Daily Masses for the Dead (Ordinary Time weekdays & optional memorials only)',
      imRef: 'IM 381b',
    },
  ];
}

/**
 * Evaluates the official GIRM / IM 372–381 (*Bảng Chỉ Dẫn Cử Hành Thánh Lễ Có Nghi Thức Riêng,
 * Tùy Nhu Cầu & Cầu Hồn*) pastoral permissions (`V1–V3`, `D1–D3`) for any resolved liturgical day.
 */
export function evaluateMassRubricsIM372(
  resolvedDay: Pick<
    ResolvedLiturgicalDay,
    'season' | 'localDateISO' | 'primaryCelebration'
  >
): DailyMassRubricsIM372 {
  const rank = resolvedDay.primaryCelebration.rankCode;
  const slug = resolvedDay.primaryCelebration.slug;
  const dateObj = new Date(`${resolvedDay.localDateISO}T00:00:00Z`);
  const isSunday = dateObj.getUTCDay() === 0;

  // 1. Paschal Triduum, Sundays of Advent/Lent/Easter, or Solemnities of Obligation
  if (
    rank === 'TRIDUUM' ||
    rank === 'SUNDAY_ADVENT_LENT_EASTER' ||
    ((rank === 'SOLEMNITY_LORD' || rank === 'SOLEMNITY_GENERAL' || rank === 'SOLEMNITY_PROPER') &&
      SOLEMNITIES_OF_OBLIGATION_SLUGS.has(slug))
  ) {
    return {
      tierId: 'TRIDUUM_OR_OBLIGATION_SOLEMNITY_OR_STRONG_SUNDAY',
      tierLabelVi: 'Tam Nhật / Lễ Trọng buộc / Chúa Nhật mùa mạnh',
      tierLabelEn: 'Triduum / Solemnity of Obligation / Strong-Season Sunday',
      summaryVi: 'Cấm tất cả các lễ V1–V3 và D1–D3 (kể cả Thánh lễ An táng).',
      summaryEn: 'All V1–V3 and D1–D3 Masses (including Funeral Mass) are forbidden.',
      items: buildItems({
        V1: 'FORBIDDEN',
        V2: 'FORBIDDEN',
        V3: 'FORBIDDEN',
        D1: 'FORBIDDEN',
        D2: 'FORBIDDEN',
        D3: 'FORBIDDEN',
      }),
    };
  }

  // 2. Other Solemnities (non-obligation, e.g. St. Vincent de Paul, Vietnamese Martyrs, Birth of John the Baptist, Annunciation)
  if (rank === 'SOLEMNITY_LORD' || rank === 'SOLEMNITY_GENERAL' || rank === 'SOLEMNITY_PROPER') {
    return {
      tierId: 'OTHER_SOLEMNITY',
      tierLabelVi: 'Lễ Trọng (không buộc)',
      tierLabelEn: 'Solemnity (Non-Obligation)',
      summaryVi: 'Cấm lễ V1–V3 và D2–D3; chỉ được phép cử hành Thánh lễ An táng (D1).',
      summaryEn: 'V1–V3 and D2–D3 forbidden; Funeral Mass (D1) is permitted.',
      items: buildItems({
        V1: 'FORBIDDEN',
        V2: 'FORBIDDEN',
        V3: 'FORBIDDEN',
        D1: 'ALLOWED',
        D2: 'FORBIDDEN',
        D3: 'FORBIDDEN',
      }),
    };
  }

  // 3. Ash Wednesday, Holy Week Mon–Wed, Easter Octave Mon–Sat
  if (
    rank === 'ASH_WEDNESDAY' ||
    rank === 'PRIVILEGED_WEEKDAY_HOLY_WEEK' ||
    rank === 'EASTER_OCTAVE'
  ) {
    return {
      tierId: 'ASH_WED_HOLY_WEEK_EASTER_OCTAVE',
      tierLabelVi: 'Thứ Tư Lễ Tro / Tuần Thánh / Bát Nhật Phục Sinh',
      tierLabelEn: 'Ash Wednesday / Holy Week / Easter Octave',
      summaryVi: 'Cấm V1–V3 và D2–D3; được phép Thánh lễ An táng (D1).',
      summaryEn: 'V1–V3 and D2–D3 forbidden; Funeral Mass (D1) is permitted.',
      items: buildItems({
        V1: 'FORBIDDEN',
        V2: 'FORBIDDEN',
        V3: 'FORBIDDEN',
        D1: 'ALLOWED',
        D2: 'FORBIDDEN',
        D3: 'FORBIDDEN',
      }),
    };
  }

  // 4. All Souls' Day (Nov 2)
  if (rank === 'ALL_SOULS') {
    return {
      tierId: 'ALL_SOULS',
      tierLabelVi: 'Lễ Cầu Cho Các Tín Hữu Đã Qua Đời (02/11)',
      tierLabelEn: 'Commemoration of All the Faithful Departed (All Souls)',
      summaryVi: 'Cấm V1–V3; ngày dành riêng cử hành các Thánh lễ Cầu hồn (D1–D3).',
      summaryEn: 'V1–V3 forbidden; day dedicated to Masses for the Dead (D1–D3).',
      items: buildItems({
        V1: 'FORBIDDEN',
        V2: 'FORBIDDEN',
        V3: 'FORBIDDEN',
        D1: 'ALLOWED',
        D2: 'ALLOWED',
        D3: 'ALLOWED',
      }),
    };
  }

  // 5. Sundays in Ordinary Time & Christmas Time Sundays (e.g. Holy Family / Baptism on Sunday)
  if (rank === 'SUNDAY_ORDINARY' || (rank === 'FEAST_LORD' && isSunday)) {
    return {
      tierId: 'ORDINARY_OR_CHRISTMAS_SUNDAY',
      tierLabelVi: 'Chúa Nhật Mùa Thường Niên / Mùa Giáng Sinh',
      tierLabelEn: 'Sunday in Ordinary Time / Christmas Time',
      summaryVi: 'Cấm V1, V3, D2, D3; được D1 (An táng); V2 chỉ khi có nhu cầu nghiêm trọng theo lệnh Đấng Bản Quyền.',
      summaryEn: 'V1, V3, D2, D3 forbidden; D1 (Funeral) allowed; V2 only by Ordinary in grave need.',
      items: buildItems({
        V1: 'FORBIDDEN',
        V2: 'RESTRICTED',
        V3: 'FORBIDDEN',
        D1: 'ALLOWED',
        D2: 'FORBIDDEN',
        D3: 'FORBIDDEN',
      }),
    };
  }

  // 6. Feasts (weekday Feasts of the Lord, BVM, Saints, Tết Mùng 2–3)
  if (rank === 'FEAST' || rank === 'FEAST_LORD') {
    return {
      tierId: 'FEAST',
      tierLabelVi: 'Lễ Kính',
      tierLabelEn: 'Feast',
      summaryVi: 'Được V1 và D1; V2 chỉ khi có nhu cầu nghiêm trọng (ĐBQ); cấm V3, D2, D3.',
      summaryEn: 'V1 and D1 permitted; V2 only in grave need; V3, D2, D3 forbidden.',
      items: buildItems({
        V1: 'ALLOWED',
        V2: 'RESTRICTED',
        V3: 'FORBIDDEN',
        D1: 'ALLOWED',
        D2: 'FORBIDDEN',
        D3: 'FORBIDDEN',
      }),
    };
  }

  // 7. Privileged Weekdays (Lent weekdays, Advent Dec 17–24, Christmas Octave Dec 29–31)
  if (rank === 'PRIVILEGED_WEEKDAY') {
    return {
      tierId: 'PRIVILEGED_WEEKDAY',
      tierLabelVi: 'Ngày thường Mùa Chay / 17–24/12 / Bát Nhật Giáng Sinh',
      tierLabelEn: 'Lent Weekday / Dec 17–24 / Christmas Octave',
      summaryVi: 'Được V1, D1, D2; V2 khi có nhu cầu nghiêm trọng theo ĐBQ; cấm V3 và D3.',
      summaryEn: 'V1, D1, D2 permitted; V2 in grave need; V3 and D3 forbidden.',
      items: buildItems({
        V1: 'ALLOWED',
        V2: 'RESTRICTED',
        V3: 'FORBIDDEN',
        D1: 'ALLOWED',
        D2: 'ALLOWED',
        D3: 'FORBIDDEN',
      }),
    };
  }

  // 8. Obligatory Memorials, or Weekdays of Advent (before Dec 17), Christmas (Jan 2–Baptism), and Easter
  const isOrdinaryTime =
    resolvedDay.season === 'ORDINARY_1' || resolvedDay.season === 'ORDINARY_2';

  if (rank === 'MEMORIAL_OBLIGATORY' || !isOrdinaryTime) {
    return {
      tierId: 'OBLIGATORY_MEMORIAL_OR_SEASON_WEEKDAY',
      tierLabelVi:
        rank === 'MEMORIAL_OBLIGATORY'
          ? 'Lễ Nhớ Bắt Buộc'
          : 'Ngày thường Mùa Vọng / Giáng Sinh / Phục Sinh',
      tierLabelEn:
        rank === 'MEMORIAL_OBLIGATORY'
          ? 'Obligatory Memorial'
          : 'Weekday of Advent / Christmas / Easter',
      summaryVi: 'Được V1, V2, D1, D2; V3 chỉ khi có ích lợi mục vụ thật sự; cấm D3 (Cầu hồn thường ngày).',
      summaryEn: 'V1, V2, D1, D2 permitted; V3 only for genuine pastoral need; D3 forbidden.',
      items: buildItems({
        V1: 'ALLOWED',
        V2: 'ALLOWED',
        V3: 'RESTRICTED',
        D1: 'ALLOWED',
        D2: 'ALLOWED',
        D3: 'FORBIDDEN',
      }),
    };
  }

  // 9. Ordinary Time Weekdays & Optional Memorials in Ordinary Time
  return {
    tierId: 'ORDINARY_WEEKDAY_OR_OPTIONAL_MEMORIAL',
    tierLabelVi: 'Ngày thường Mùa Thường Niên / Lễ Nhớ Tự Do',
    tierLabelEn: 'Ordinary Time Weekday / Optional Memorial',
    summaryVi: 'Được phép cử hành tất cả các Thánh lễ V1–V3 và D1–D3.',
    summaryEn: 'All V1–V3 and D1–D3 Masses are permitted.',
    items: buildItems({
      V1: 'ALLOWED',
      V2: 'ALLOWED',
      V3: 'ALLOWED',
      D1: 'ALLOWED',
      D2: 'ALLOWED',
      D3: 'ALLOWED',
    }),
  };
}
