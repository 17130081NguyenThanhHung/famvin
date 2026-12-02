import React, { useMemo, useState } from 'react';
import {
  CloudUpload,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  Languages,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { resolveLiturgicalDay } from '../../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../../engine/timezone-clock';
import {
  canonicalizeCitation,
  transformToLiturgySectionTranslations,
} from '../../engine/liturgy-transformer';
import type { ParsedLiturgyPayload } from '../../engine/liturgy-html-parser';
import type {
  ChoirRole,
  LiturgicalColor,
  LiturgicalHourType,
  ModuleVisibilityConfig,
  StructuredLiturgyBlock,
} from '../../types/liturgy';
import type { CanonizationRank, ConferenceCode } from '../../types/heritage';
import type { SimulatedContext } from '../liturgy/LiturgyWorkspace';
import {
  CANONIZATION_RANK_NAMES,
  CONFERENCE_REGIONS,
  HOUR_LABELS,
  LITURGICAL_COLOR_NAMES,
  pickLocalized,
  uiLabel,
} from '../../lib/i18n';

type AdminTab =
  | 'SIMULATOR'
  | 'BRANCHES_RULES'
  | 'LITURGY_EDITOR'
  | 'HERITAGE_CRUD'
  | 'TRANSLATOR'
  | 'SYSTEM_CLOUD';

interface AdminCmsWorkspaceProps {
  simulation: SimulatedContext;
  onApplySimulation: (sim: SimulatedContext) => void;
  onResetSimulation: () => void;
}

const PRESET_TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Europe/Paris',
  'Europe/Rome',
  'America/New_York',
  'America/Bogota',
  'Asia/Manila',
  'Africa/Addis_Ababa',
  'UTC',
];

const QUICK_DATES: { label: Record<string, string>; date: string; time: string }[] = [
  {
    label: {
      vi: 'Lễ Thánh Vinh Sơn Phaolô (27/09)',
      en: 'St. Vincent de Paul (Sep 27)',
      fr: 'Saint Vincent de Paul (27/09)',
      es: 'San Vicente de Paúl (27/09)',
      it: 'San Vincenzo de’ Paoli (27/09)',
    },
    date: '2026-09-27',
    time: '07:00',
  },
  {
    label: {
      vi: 'Áp Lễ Đức Mẹ Ảnh Phép Lạ (26/11 · 17:00)',
      en: 'Vigil of Miraculous Medal (Nov 26 · 17:00)',
      fr: 'Veille Médaille Miraculeuse (26/11 · 17:00)',
      es: 'Víspera Medalla Milagrosa (26/11 · 17:00)',
      it: 'Vigilia Medaglia Miracolosa (26/11 · 17:00)',
    },
    date: '2026-11-26',
    time: '17:00',
  },
  {
    label: {
      vi: 'Lễ Đức Mẹ Ảnh Phép Lạ (27/11)',
      en: 'Our Lady of the Miraculous Medal (Nov 27)',
      fr: 'N.-D. de la Médaille Miraculeuse (27/11)',
      es: 'Ntra. Sra. de la Medalla Milagrosa (27/11)',
      it: 'Madonna della Medaglia Miracolosa (27/11)',
    },
    date: '2026-11-27',
    time: '08:00',
  },
  {
    label: {
      vi: 'Lễ Thánh nữ Louise (09/05)',
      en: 'St. Louise de Marillac (May 9)',
      fr: 'Sainte Louise de Marillac (09/05)',
      es: 'Santa Luisa de Marillac (09/05)',
      it: 'Santa Luisa di Marillac (09/05)',
    },
    date: '2026-05-09',
    time: '07:30',
  },
  {
    label: {
      vi: 'Lễ Chân phước Ozanam (09/09)',
      en: 'Bl. Frédéric Ozanam (Sep 9)',
      fr: 'Bx Frédéric Ozanam (09/09)',
      es: 'Beato Federico Ozanam (09/09)',
      it: 'Beato Federico Ozanam (09/09)',
    },
    date: '2026-09-09',
    time: '09:30',
  },
  {
    label: {
      vi: 'Thứ Tư Mùa Chay (04/03)',
      en: 'Wednesday in Lent (Mar 4)',
      fr: 'Mercredi de Carême (04/03)',
      es: 'Miércoles de Cuaresma (04/03)',
      it: 'Mercoledì di Quaresima (04/03)',
    },
    date: '2026-03-04',
    time: '12:15',
  },
];

export function AdminCmsWorkspace({
  simulation,
  onApplySimulation,
  onResetSimulation,
}: AdminCmsWorkspaceProps) {
  const {
    cms,
    updateCms,
    resetCmsToDefaults,
    exportBackupJson,
    importBackupJson,
    user,
    cloudSyncStatus,
    cloudSyncMessage,
    loginAdminGoogle,
    logoutAdmin,
    publishCmsToCloud,
  } = useAppData();
  const { prefs, updatePrefs } = useStudio();
  const lang = prefs.primaryLanguage;
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const [activeTab, setActiveTab] = useState<AdminTab>('SIMULATOR');
  const [feedback, setFeedback] = useState<string | null>(null);

  // 1. Simulator state
  const [simDate, setSimDate] = useState(simulation.dateISO);
  const [simTime, setSimTime] = useState(simulation.timeHHMM);
  const [simTz, setSimTz] = useState(simulation.ianaTimezone);
  const [simBranch, setSimBranch] = useState(prefs.branchCode);

  // 2. Branch & Override form state
  const [newBranchCode, setNewBranchCode] = useState('');
  const [newBranchName, setNewBranchName] = useState('');
  const [ovBranch, setOvBranch] = useState('CM');
  const [ovCelId, setOvCelId] = useState(cms.celebrations[0]?.id ?? '');
  const [ovRank, setOvRank] = useState('SOLEMNITY_PROPER');
  const [ovColor, setOvColor] = useState<LiturgicalColor>('WHITE');

  // 3. Liturgy Rubric & Choir Editor state
  const availableSlugs = useMemo(() => Object.keys(cms.hoursContent), [cms.hoursContent]);
  const [editSlug, setEditSlug] = useState(availableSlugs[0] ?? 'DEFAULT_PSALTER');
  const [editHour, setEditHour] = useState<LiturgicalHourType>('MORNING_PRAYER');
  const [editLang, setEditLang] = useState('vi');
  const [newBlockType, setNewBlockType] = useState<StructuredLiturgyBlock['type']>('verse');
  const [newBlockRole, setNewBlockRole] = useState<ChoirRole>('CHOIR_1');
  const [newBlockText, setNewBlockText] = useState('');
  const [newBlockPeople, setNewBlockPeople] = useState('');
  const [parsedLiturgyJson, setParsedLiturgyJson] = useState('');

  // 4. Heritage CRUD state
  const [newSaintName, setNewSaintName] = useState('');
  const [newSaintRank, setNewSaintRank] = useState<CanonizationRank>('BLESSED');
  const [newSaintBranch, setNewSaintBranch] = useState('CM');
  const [newSaintMonth, setNewSaintMonth] = useState(9);
  const [newSaintDay, setNewSaintDay] = useState(27);
  const [newSaintCountry, setNewSaintCountry] = useState('Việt Nam');

  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookAuthor, setNewBookAuthor] = useState('Thánh Vinh Sơn Phaolô');
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [newChapterBody, setNewChapterBody] = useState('');

  const [newProvName, setNewProvName] = useState('');
  const [newProvConf, setNewProvConf] = useState<ConferenceCode>('ASPAC');
  const [newProvCity, setNewProvCity] = useState('');

  // 5. Translator state
  const [targetLang, setTargetLang] = useState('en');
  const [newLangCode, setNewLangCode] = useState('');
  const [newLangNative, setNewLangNative] = useState('');

  // 6. Custom Font & Backup state
  const [fontName, setFontName] = useState('');
  const [fontFamily, setFontFamily] = useState('');
  const [fontUrl, setFontUrl] = useState('');
  const [backupInput, setBackupInput] = useState('');

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  // Simulator live calculation
  const simulatedInstant = useMemo(
    () => buildInstantForLocalDateTime(simDate, simTime, simTz),
    [simDate, simTime, simTz]
  );

  const simulatedResult = useMemo(
    () =>
      resolveLiturgicalDay({
        instant: simulatedInstant,
        ianaTimezone: simTz,
        branchCode: simBranch,
        celebrations: cms.celebrations,
        branchOverrides: cms.overrides,
        ranks: cms.ranks,
        languageCode: prefs.primaryLanguage,
      }),
    [simulatedInstant, simTz, simBranch, cms.celebrations, cms.overrides, cms.ranks, prefs.primaryLanguage]
  );

  const branchComparison = useMemo(() => {
    return cms.branches
      .filter((b) => b.isActive)
      .map((branch) => {
        const res = resolveLiturgicalDay({
          instant: simulatedInstant,
          ianaTimezone: simTz,
          branchCode: branch.code,
          celebrations: cms.celebrations,
          branchOverrides: cms.overrides,
          ranks: cms.ranks,
          languageCode: prefs.primaryLanguage,
        });
        return {
          branch,
          result: res,
        };
      });
  }, [cms.branches, simulatedInstant, simTz, cms.celebrations, cms.overrides, cms.ranks, prefs.primaryLanguage]);

  // Editor active sections
  const editorSections = cms.hoursContent[editSlug]?.[editHour] ?? [];

  const handleAddBlockToFirstSection = () => {
    if (!newBlockText.trim()) return;
    const block: StructuredLiturgyBlock =
      newBlockType === 'response'
        ? { type: 'response', leader: newBlockText.trim(), people: newBlockPeople.trim() || 'Amen.' }
        : newBlockType === 'verse'
          ? {
              type: 'verse',
              role: newBlockRole,
              lines: newBlockText
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean),
            }
          : { type: newBlockType, text: newBlockText.trim() };

    updateCms((prev) => {
      const bundle = { ...(prev.hoursContent[editSlug] ?? {}) };
      const sections = [...(bundle[editHour] ?? [])];
      if (sections.length === 0) {
        sections.push({
          id: `sec-${Date.now()}`,
          titleByLang: { vi: 'Phần Kinh Mới', en: 'New Section' },
          blocksByLang: { [editLang]: [block] },
        });
      } else {
        const target = { ...sections[0] };
        const existingBlocks = target.blocksByLang[editLang] ?? [];
        target.blocksByLang = {
          ...target.blocksByLang,
          [editLang]: [...existingBlocks, block],
        };
        sections[0] = target;
      }
      bundle[editHour] = sections;
      return {
        ...prev,
        hoursContent: { ...prev.hoursContent, [editSlug]: bundle },
      };
    });
    setNewBlockText('');
    setNewBlockPeople('');
    showToast('Đã thêm đoạn kinh mới vào cấu trúc giờ kinh.');
  };

  const handleDeleteBlock = (sectionIndex: number, blockIndex: number) => {
    updateCms((prev) => {
      const bundle = { ...(prev.hoursContent[editSlug] ?? {}) };
      const sections = [...(bundle[editHour] ?? [])];
      const target = { ...sections[sectionIndex] };
      const blocks = [...(target.blocksByLang[editLang] ?? [])];
      blocks.splice(blockIndex, 1);
      target.blocksByLang = { ...target.blocksByLang, [editLang]: blocks };
      sections[sectionIndex] = target;
      bundle[editHour] = sections;
      return {
        ...prev,
        hoursContent: { ...prev.hoursContent, [editSlug]: bundle },
      };
    });
  };

  const handleImportParsedLiturgyJson = () => {
    try {
      const parsed = JSON.parse(parsedLiturgyJson) as Partial<ParsedLiturgyPayload>;

      const sections = parsed?.liturgy_hour_sections;
      if (!Array.isArray(sections) || sections.length === 0) {
        showToast(
          bi(
            'JSON cần có mảng liturgy_hour_sections từ script xử lý dữ liệu.',
            'JSON must include a liturgy_hour_sections array from the parser script.'
          )
        );
        return;
      }

      const entry = parsed.liturgy_hours_entries?.[0];
      const targetSlug = entry?.celebration_slug || editSlug;
      const targetHour = entry?.hour_type || editHour;
      const targetLangCode = (entry?.language_code || editLang).trim().toLowerCase();

      const normalizedPayload: ParsedLiturgyPayload = {
        liturgy_hours_entries: entry
          ? [entry]
          : [
              {
                id: `${targetSlug}-${targetHour}-${targetLangCode}`,
                celebration_slug: targetSlug,
                hour_type: targetHour,
                language_code: targetLangCode,
                liturgical_date: new Date().toISOString().slice(0, 10),
                title: targetSlug,
                source_url: 'cms-import',
                psalter_week: 1,
                parsed_at: new Date().toISOString(),
              },
            ],
        liturgy_hour_sections: sections.map((sec, idx) => ({
          id: sec.id || `imported-sec-${Date.now()}-${idx}`,
          entry_id: sec.entry_id || entry?.id || `${targetSlug}-${targetHour}`,
          section_order: typeof sec.section_order === 'number' ? sec.section_order : idx + 1,
          section_type: sec.section_type || 'GENERAL',
          title: String(sec.title || `Section ${idx + 1}`),
          citation: sec.citation ?? null,
          content_blocks: Array.isArray(sec.content_blocks) ? sec.content_blocks : [],
        })),
        app_hour_sections: [],
      };

      updateCms((prev) => {
        const existingSections = prev.hoursContent[targetSlug]?.[targetHour] ?? [];
        const sharedMetadataByOrder = Object.fromEntries(
          existingSections.map((sec, idx) => [
            idx + 1,
            {
              section_id: sec.id,
              section_order: idx + 1,
              section_type: normalizedPayload.liturgy_hour_sections[idx]?.section_type ?? 'GENERAL',
              canonical_citation: canonicalizeCitation(sec.citation),
            },
          ])
        );

        const normalizedRows = transformToLiturgySectionTranslations(normalizedPayload, {
          languageCode: targetLangCode,
          sharedMetadataByOrder,
        });

        const mergedSections = normalizedRows.map((row, idx) => {
          const existing = existingSections[idx];
          const citation = row.canonical_citation ?? existing?.citation;
          return {
            id: existing?.id ?? row.section_id,
            titleByLang: {
              ...(existing?.titleByLang ?? {}),
              [targetLangCode]: row.title,
            },
            ...(citation ? { citation } : {}),
            blocksByLang: {
              ...(existing?.blocksByLang ?? {}),
              [targetLangCode]: row.structured_content.blocks,
            },
          };
        });

        return {
          ...prev,
          hoursContent: {
            ...prev.hoursContent,
            [targetSlug]: {
              ...(prev.hoursContent[targetSlug] ?? {}),
              [targetHour]: mergedSections,
            },
          },
        };
      });

      setEditSlug(targetSlug);
      setEditHour(targetHour);
      setEditLang(targetLangCode);
      setParsedLiturgyJson('');
      showToast(
        bi(
          `Đã chuẩn hóa và nạp ${sections.length} phần kinh vào ${targetSlug} (${targetHour} · ${targetLangCode}).`,
          `Normalized and imported ${sections.length} sections into ${targetSlug} (${targetHour} · ${targetLangCode}).`
        )
      );
    } catch {
      showToast(
        bi(
          'Không thể đọc JSON — vui lòng kiểm tra lại định dạng đầu ra từ script.',
          'Unable to parse JSON — please check the parser script output format.'
        )
      );
    }
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newBranchCode.trim().toUpperCase();
    if (!code || !newBranchName.trim()) return;
    updateCms((prev) => ({
      ...prev,
      branches: [
        ...prev.branches,
        {
          code,
          accentHex: '#15803D',
          sortOrder: prev.branches.length + 1,
          isActive: true,
          translations: {
            vi: { name: newBranchName.trim(), shortName: code, description: 'Nhánh Hội dòng tùy chỉnh tạo từ CMS' },
            en: { name: newBranchName.trim(), shortName: code, description: 'Custom Vincentian Branch' },
          },
        },
      ],
    }));
    setNewBranchCode('');
    setNewBranchName('');
    showToast(`Đã thêm nhánh hội dòng ${code}.`);
  };

  const handleAddOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ovBranch || !ovCelId) return;
    updateCms((prev) => ({
      ...prev,
      overrides: [
        ...prev.overrides.filter(
          (o) => !(o.branchCode === ovBranch && o.celebrationId === ovCelId)
        ),
        {
          id: `ov-${ovBranch}-${ovCelId}-${Date.now()}`,
          branchCode: ovBranch,
          celebrationId: ovCelId,
          overrideRankCode: ovRank,
          overrideColor: ovColor,
          isObligatory: true,
          isSuppressed: false,
          customPrecedenceBoost: ovRank === 'SOLEMNITY_PROPER' ? 1 : 0,
        },
      ],
    }));
    showToast('Đã lưu quy tắc nâng bậc lễ riêng cho nhánh.');
  };

  const handleAddSaint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSaintName.trim()) return;
    const slug = `custom-saint-${Date.now()}`;
    updateCms((prev) => ({
      ...prev,
      saints: [
        {
          id: slug,
          slug,
          canonizationRank: newSaintRank,
          branchCode: newSaintBranch,
          countryCode: 'VN',
          feastMonth: newSaintMonth,
          feastDay: newSaintDay,
          translations: {
            vi: {
              fullName: newSaintName.trim(),
              religiousTitle: `Thành viên Gia đình Vinh Sơn (${newSaintBranch})`,
              countryName: newSaintCountry.trim() || 'Việt Nam',
              famousQuote: 'Yêu mến Thiên Chúa bằng sức lực cánh tay và mồ hôi trên trán.',
              shortBio: 'Hồ sơ được biên tập trực tiếp từ hệ thống Quản trị CMS.',
              fullBiography: 'Hồ sơ tiểu sử được khởi tạo qua Admin CMS và sẵn sàng đồng bộ ngoại tuyến.',
            },
            en: {
              fullName: newSaintName.trim(),
              religiousTitle: `Vincentian Family (${newSaintBranch})`,
              countryName: newSaintCountry.trim() || 'Vietnam',
              famousQuote: 'Let us love God with the strength of our arms and the sweat of our brows.',
              shortBio: 'Profile created directly in Admin CMS.',
              fullBiography: 'Biography profile managed via Admin CMS.',
            },
          },
        },
        ...prev.saints,
      ],
    }));
    setNewSaintName('');
    showToast('Đã thêm hồ sơ Thánh / Chân phước mới vào danh mục.');
  };

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBookTitle.trim() || !newChapterTitle.trim()) return;
    const bookId = `book-cms-${Date.now()}`;
    updateCms((prev) => ({
      ...prev,
      books: [
        {
          id: bookId,
          slug: bookId,
          category: 'SPIRITUALITY',
          publicationYear: new Date().getFullYear(),
          translations: {
            vi: {
              title: newBookTitle.trim(),
              subtitle: 'Ấn phẩm biên tập CMS',
              authorDisplay: newBookAuthor.trim() || 'Gia Đình Vinh Sơn',
              description: 'Tài liệu được nhập trực tiếp từ trình quản trị Thư viện.',
            },
            en: {
              title: newBookTitle.trim(),
              subtitle: 'CMS Edition',
              authorDisplay: newBookAuthor.trim() || 'Vincentian Family',
              description: 'Document added via Library CMS.',
            },
          },
          chapters: [
            {
              id: `${bookId}-ch-1`,
              chapterNumber: 1,
              chapterCode: 'Chương I',
              translations: {
                vi: {
                  title: newChapterTitle.trim(),
                  contentMarkdown: newChapterBody.trim() || 'Nội dung đang được biên tập.',
                },
                en: {
                  title: newChapterTitle.trim(),
                  contentMarkdown: newChapterBody.trim() || 'Content in preparation.',
                },
              },
            },
          ],
        },
        ...prev.books,
      ],
    }));
    setNewBookTitle('');
    setNewChapterTitle('');
    setNewChapterBody('');
    showToast('Đã xuất bản đầu sách mới vào Thư viện.');
  };

  const handleAddProvince = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProvName.trim()) return;
    updateCms((prev) => ({
      ...prev,
      provinces: [
        ...prev.provinces,
        {
          id: `prov-cms-${Date.now()}`,
          conferenceCode: newProvConf,
          branchCode: 'CM',
          provinceType: 'MISSION',
          countries: [newProvCity.trim() || 'International'],
          headquartersCity: newProvCity.trim() || 'Thành phố Hồ Chí Minh',
          address: 'Cập nhật từ Admin CMS',
          lat: 10.776,
          lng: 106.7,
          websiteUrl: 'https://cmglobal.org',
          translations: {
            vi: {
              name: newProvName.trim(),
              ministryFields: 'Truyền giáo bình dân, đào tạo hàng giáo sĩ và bác ái xã hội.',
            },
            en: {
              name: newProvName.trim(),
              ministryFields: 'Popular missions, formation, and charitable service.',
            },
          },
        },
      ],
    }));
    setNewProvName('');
    setNewProvCity('');
    showToast('Đã thêm đơn vị hiện diện mới vào Bản đồ Toàn cầu.');
  };

  const handleAddLanguage = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newLangCode.trim().toLowerCase();
    if (!code || !newLangNative.trim()) return;
    updateCms((prev) => {
      if (prev.languages.some((l) => l.code === code)) return prev;
      return {
        ...prev,
        languages: [
          ...prev.languages,
          { code, name: newLangNative.trim(), nativeName: newLangNative.trim(), isActive: true },
        ],
        uiTranslations: {
          ...prev.uiTranslations,
          [code]: { ...(prev.uiTranslations.en ?? prev.uiTranslations.vi) },
        },
      };
    });
    setTargetLang(code);
    setNewLangCode('');
    setNewLangNative('');
    showToast(`Đã kích hoạt ngôn ngữ mới (${code}).`);
  };

  const handleExportTranslationsCsv = () => {
    const keys = Object.keys(cms.uiTranslations.vi ?? {});
    const rows = [
      ['key', 'vi', targetLang].join(','),
      ...keys.map((k) => {
        const viVal = (cms.uiTranslations.vi?.[k] ?? '').replace(/"/g, '""');
        const tVal = (cms.uiTranslations[targetLang]?.[k] ?? '').replace(/"/g, '""');
        return `"${k}","${viVal}","${tVal}"`;
      }),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vincentian-translations-vi-${targetLang}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJsonBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vincentian-cms-backup-v${cms.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddCustomFont = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fontName.trim() || !fontFamily.trim()) return;
    const slug = fontName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const trimmedUrl = fontUrl.trim();
    updateCms((prev) => ({
      ...prev,
      customFonts: [
        ...prev.customFonts,
        {
          slug,
          displayName: fontName.trim(),
          fontFamily: fontFamily.trim(),
          category: 'SERIF',
          ...(trimmedUrl ? { fontUrl: trimmedUrl } : {}),
        },
      ],
    }));
    setFontName('');
    setFontFamily('');
    setFontUrl('');
    showToast('Đã thêm phông chữ mới vào Bộ tùy chỉnh Giao diện.');
  };

  const TABS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'SIMULATOR', label: uiLabel(lang, 'adminTabSimulator'), icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'BRANCHES_RULES', label: uiLabel(lang, 'adminTabBranches'), icon: <Sparkles className="w-4 h-4" /> },
    { id: 'LITURGY_EDITOR', label: uiLabel(lang, 'adminTabLiturgy'), icon: <Save className="w-4 h-4" /> },
    { id: 'HERITAGE_CRUD', label: uiLabel(lang, 'adminTabHeritage'), icon: <Database className="w-4 h-4" /> },
    { id: 'TRANSLATOR', label: uiLabel(lang, 'adminTabTranslator'), icon: <Languages className="w-4 h-4" /> },
    { id: 'SYSTEM_CLOUD', label: uiLabel(lang, 'adminTabSystem'), icon: <CloudUpload className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Cloud Sync Action Bar */}
      <section
        className="rounded-2xl border p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--v-accent)' }}>
            {uiLabel(lang, 'adminEyebrow', { v: cms.version })}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold">
            {uiLabel(lang, 'adminHeading')}
          </h1>
          <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'adminSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user ? (
            <>
              <span className="text-xs font-medium px-2" style={{ color: 'var(--v-text-muted)' }}>
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => void publishCmsToCloud()}
                disabled={cloudSyncStatus === 'syncing'}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold min-h-[44px]"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <CloudUpload className="w-4 h-4" />
                <span>
                  {cloudSyncStatus === 'syncing'
                    ? uiLabel(lang, 'adminPublishing')
                    : uiLabel(lang, 'adminPublishCloud')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void logoutAdmin()}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-medium min-h-[44px]"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                <LogOut className="w-4 h-4" />
                <span>{uiLabel(lang, 'adminLogout')}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void loginAdminGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold min-h-[44px]"
              style={{
                borderColor: 'var(--v-accent)',
                color: 'var(--v-accent)',
                backgroundColor: 'var(--v-accent-soft)',
              }}
            >
              <LogIn className="w-4 h-4" />
              <span>{uiLabel(lang, 'adminLoginGoogle')}</span>
            </button>
          )}
        </div>
      </section>

      {(feedback || cloudSyncMessage) && (
        <div
          role="status"
          className="rounded-xl border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: 'var(--v-accent-soft)',
            borderColor: 'var(--v-accent)',
            color: 'var(--v-text-primary)',
          }}
        >
          {feedback ?? cloudSyncMessage}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-2 border-b"
        style={{ borderColor: 'var(--v-border)' }}
        role="tablist"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px]"
              style={{
                backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: TIME & TIMEZONE SIMULATOR */}
      {activeTab === 'SIMULATOR' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
              style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
            >
              <h2 className="text-xl font-semibold">{uiLabel(lang, 'adminSimTitle')}</h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'adminSimDesc')}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sim-date" className="text-xs font-semibold block mb-1">
                    {uiLabel(lang, 'adminSimDate')}
                  </label>
                  <input
                    id="sim-date"
                    type="date"
                    value={simDate}
                    onChange={(e) => setSimDate(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="sim-time" className="text-xs font-semibold block mb-1">
                    {uiLabel(lang, 'adminSimTime')}
                  </label>
                  <input
                    id="sim-time"
                    type="time"
                    value={simTime}
                    onChange={(e) => setSimTime(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sim-tz" className="text-xs font-semibold block mb-1">
                  {uiLabel(lang, 'adminSimTz')}
                </label>
                <select
                  id="sim-tz"
                  value={simTz}
                  onChange={(e) => setSimTz(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {PRESET_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sim-branch" className="text-xs font-semibold block mb-1">
                  {uiLabel(lang, 'adminSimBranch')}
                </label>
                <select
                  id="sim-branch"
                  value={simBranch}
                  onChange={(e) => setSimBranch(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {cms.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {pickLocalized(b.translations, lang)?.name ?? b.code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 pt-2">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'adminSimQuickPresets')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_DATES.map((qd) => {
                    const labelText = pickLocalized(qd.label, lang) ?? qd.date;
                    return (
                      <button
                        key={qd.date + qd.time}
                        type="button"
                        onClick={() => {
                          setSimDate(qd.date);
                          setSimTime(qd.time);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs hover:opacity-85"
                        style={{
                          borderColor: 'var(--v-border)',
                          backgroundColor: 'var(--v-bg-secondary)',
                        }}
                      >
                        {labelText}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    updatePrefs({ branchCode: simBranch });
                    onApplySimulation({
                      enabled: true,
                      dateISO: simDate,
                      timeHHMM: simTime,
                      ianaTimezone: simTz,
                    });
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold min-h-[44px]"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  {uiLabel(lang, 'adminSimApply')}
                </button>
                {simulation.enabled && (
                  <button
                    type="button"
                    onClick={onResetSimulation}
                    className="py-2.5 px-4 rounded-lg border text-sm font-medium min-h-[44px]"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                    }}
                  >
                    {uiLabel(lang, 'adminSimDisable')}
                  </button>
                )}
              </div>
            </div>

            {/* Live Engine Output + Cross-Branch Matrix */}
            <div
              className="lg:col-span-7 rounded-2xl border p-6 space-y-5"
              style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
            >
              <div className="space-y-2 pb-4 border-b" style={{ borderColor: 'var(--v-border)' }}>
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
                  {uiLabel(lang, 'adminSimOutputTitle')} ({simulatedResult.localDateISO} · {simulatedResult.localTimeDisplay} · {simulatedResult.ianaTimezone})
                </div>
                <h3 className="text-2xl font-semibold">{simulatedResult.primaryCelebration.title}</h3>
                <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'adminColRank')}: <strong>{simulatedResult.primaryCelebration.rankLabel}</strong> ·{' '}
                  {bi('Màu áo', 'Vestment')}:{' '}
                  <strong>
                    {pickLocalized(LITURGICAL_COLOR_NAMES[simulatedResult.primaryCelebration.color], lang) ??
                      simulatedResult.primaryCelebration.color}
                  </strong>{' '}
                  · {bi('Giờ kinh mở mặc định', 'Active Hour')}:{' '}
                  <strong>
                    {pickLocalized(HOUR_LABELS[simulatedResult.activeHour], lang) ?? simulatedResult.activeHour}
                  </strong>
                </p>
                <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                  {pickLocalized(HOUR_LABELS.EVENING_PRAYER_1, lang)}:{' '}
                  <strong>
                    {simulatedResult.isFirstVespersActive ? uiLabel(lang, 'yes') : uiLabel(lang, 'no')}
                  </strong>{' '}
                  · {bi('Tuần Thánh Vịnh', 'Psalter Week')} <strong>{simulatedResult.psalterWeek}</strong> ·{' '}
                  {bi('Năm Chúa Nhật', 'Sunday Year')} <strong>{simulatedResult.sundayCycle}</strong> ·{' '}
                  {bi('Năm Ngày Thường', 'Weekday Cycle')}{' '}
                  <strong>
                    {simulatedResult.weekdayCycle === 'ODD' ? bi('Lẻ (I)', 'Odd (I)') : bi('Chẵn (II)', 'Even (II)')}
                  </strong>{' '}
                  · Alleluia:{' '}
                  <strong>
                    {simulatedResult.alleluiaEnabled ? bi('Bật', 'Enabled') : bi('Tắt (Mùa Chay)', 'Omitted (Lent)')}
                  </strong>
                </p>
                {simulatedResult.availableOptions.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs font-semibold" style={{ color: 'var(--v-rubric)' }}>
                      {bi(
                        `Thanh Phương án trong ngày sẽ hiển thị ${simulatedResult.availableOptions.length} lựa chọn:`,
                        `In-day Option Tabs will display ${simulatedResult.availableOptions.length} choices:`
                      )}
                    </p>
                    <ul className="text-xs mt-1 space-y-0.5 list-disc pl-5" style={{ color: 'var(--v-text-muted)' }}>
                      {simulatedResult.availableOptions.map((o) => (
                        <li key={o.optionId}>{o.label}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'adminSimCompareTitle')} {simDate}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}>
                        <th className="py-2 pr-3 font-semibold">{uiLabel(lang, 'adminColBranch')}</th>
                        <th className="py-2 pr-3 font-semibold">{uiLabel(lang, 'adminColFeast')}</th>
                        <th className="py-2 pr-3 font-semibold">{uiLabel(lang, 'adminColRank')}</th>
                        <th className="py-2 font-semibold">{uiLabel(lang, 'adminColSecondReading')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
                      {branchComparison.map(({ branch, result }) => (
                        <tr key={branch.code}>
                          <td className="py-2.5 pr-3 font-semibold">{branch.code}</td>
                          <td className="py-2.5 pr-3">{result.primaryCelebration.title}</td>
                          <td className="py-2.5 pr-3" style={{ color: 'var(--v-accent)' }}>
                            {result.primaryCelebration.rankLabel}
                          </td>
                          <td className="py-2.5">
                            {result.hasSecondReading ? uiLabel(lang, 'yes') : uiLabel(lang, 'no')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BRANCHES & PRECEDENCE OVERRIDE RULES */}
      {activeTab === 'BRANCHES_RULES' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">
              {bi(`Quản lý Nhánh Hội dòng (${cms.branches.length})`, `Manage Congregation Branches (${cms.branches.length})`)}
            </h2>
            <div className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
              {cms.branches.map((br) => {
                const loc = pickLocalized(br.translations, lang);
                return (
                  <div key={br.code} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {loc?.name ?? br.code}{' '}
                        <span className="text-xs opacity-70">({br.code})</span>
                      </div>
                      <div className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                        {loc?.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateCms((prev) => ({
                          ...prev,
                          branches: prev.branches.map((b) =>
                            b.code === br.code ? { ...b, isActive: !b.isActive } : b
                          ),
                        }))
                      }
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0"
                      style={{
                        borderColor: br.isActive ? 'var(--v-accent)' : 'var(--v-border)',
                        color: br.isActive ? 'var(--v-accent)' : 'var(--v-text-muted)',
                      }}
                    >
                      {br.isActive ? bi('Đang bật', 'Active') : bi('Đang ẩn', 'Hidden')}
                    </button>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddBranch} className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Thêm Nhánh Hội dòng mới', 'Add New Branch')}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newBranchCode}
                  onChange={(e) => setNewBranchCode(e.target.value)}
                  placeholder={bi('Mã (vd: AIC)', 'Code (e.g. AIC)')}
                  className="rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <input
                  type="text"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  placeholder={bi('Tên Hội dòng...', 'Congregation name...')}
                  className="col-span-2 rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
              >
                <Plus className="w-4 h-4" />
                <span>{bi('Thêm Nhánh', 'Add Branch')}</span>
              </button>
            </form>
          </section>

          <section
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">
              {bi(`Quy tắc Nâng Bậc lễ theo Nhánh (${cms.overrides.length})`, `Branch Rank Override Rules (${cms.overrides.length})`)}
            </h2>
            <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--v-border)' }}>
              {cms.overrides.map((ov) => {
                const cel = cms.celebrations.find((c) => c.id === ov.celebrationId);
                return (
                  <div key={ov.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold" style={{ color: 'var(--v-accent)' }}>
                        [{ov.branchCode}]
                      </span>{' '}
                      <span>{pickLocalized(cel?.translations, lang)?.title ?? ov.celebrationId}</span>
                      <div style={{ color: 'var(--v-text-muted)' }}>
                        {bi('Nâng lên:', 'Promoted to:')}{' '}
                        <strong>
                          {pickLocalized(cms.ranks[ov.overrideRankCode]?.labels, lang) ?? ov.overrideRankCode}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={bi('Xóa quy tắc nâng bậc', 'Delete override rule')}
                      onClick={() =>
                        updateCms((prev) => ({
                          ...prev,
                          overrides: prev.overrides.filter((o) => o.id !== ov.id),
                        }))
                      }
                      className="p-2 rounded-lg hover:opacity-75"
                      style={{ color: 'var(--v-rubric)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddOverride} className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Thiết lập quy tắc nâng bậc mới', 'Create New Rank Override')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={ovBranch}
                  onChange={(e) => setOvBranch(e.target.value)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {cms.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code}
                    </option>
                  ))}
                </select>
                <select
                  value={ovCelId}
                  onChange={(e) => setOvCelId(e.target.value)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {cms.celebrations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {pickLocalized(c.translations, lang)?.title ?? c.slug}
                    </option>
                  ))}
                </select>
                <select
                  value={ovRank}
                  onChange={(e) => setOvRank(e.target.value)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {Object.values(cms.ranks).map((r) => (
                    <option key={r.code} value={r.code}>
                      {pickLocalized(r.labels, lang) ?? r.code}
                    </option>
                  ))}
                </select>
                <select
                  value={ovColor}
                  onChange={(e) => setOvColor(e.target.value as LiturgicalColor)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {(['WHITE', 'RED', 'GREEN', 'VIOLET', 'ROSE'] as LiturgicalColor[]).map((col) => (
                    <option key={col} value={col}>
                      {pickLocalized(LITURGICAL_COLOR_NAMES[col], lang) ?? col}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
              >
                <Plus className="w-4 h-4" />
                <span>{bi('Lưu quy tắc nâng bậc', 'Save Rank Override')}</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 3: LITURGY RUBRIC & CHOIR EDITOR */}
      {activeTab === 'LITURGY_EDITOR' && (
        <section
          className="rounded-2xl border p-6 space-y-5"
          style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">
                {bi('Biên tập Chữ Đỏ Nghi Thức & Giờ Kinh', 'Liturgical Rubrics & Hours Editor')}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                {bi(
                  'Thêm hoặc chỉnh sửa trực tiếp các khối Rubric (Chữ đỏ), Điệp ca, Đối đáp Chủ sự / Cộng đoàn và các khổ Thánh Vịnh.',
                  'Directly edit Rubric blocks, Antiphons, Presider/Assembly responses, and Psalm stanzas.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label={bi('Chọn bộ kinh', 'Select celebration bundle')}
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
                className="rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              >
                {availableSlugs.map((slug) => (
                  <option key={slug} value={slug}>
                    {slug}
                  </option>
                ))}
              </select>
              <select
                aria-label={bi('Chọn giờ kinh', 'Select liturgical hour')}
                value={editHour}
                onChange={(e) => setEditHour(e.target.value as LiturgicalHourType)}
                className="rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              >
                {(
                  [
                    'OFFICE_OF_READINGS',
                    'MORNING_PRAYER',
                    'MIDDAY_TERCE',
                    'MIDDAY_SEXT',
                    'MIDDAY_NONE',
                    'EVENING_PRAYER_2',
                    'NIGHT_PRAYER',
                  ] as LiturgicalHourType[]
                ).map((h) => (
                  <option key={h} value={h}>
                    {pickLocalized(HOUR_LABELS[h], lang) ?? h}
                  </option>
                ))}
              </select>
              <select
                aria-label={bi('Chọn ngôn ngữ biên tập', 'Select editor language')}
                value={editLang}
                onChange={(e) => setEditLang(e.target.value)}
                className="rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              >
                {cms.languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-xl border p-4 space-y-3" style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                {bi('Thêm khối nội dung phụng vụ mới', 'Add Liturgical Content Block')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newBlockType}
                  onChange={(e) => setNewBlockType(e.target.value as StructuredLiturgyBlock['type'])}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
                >
                  <option value="rubric">{bi('Chữ đỏ (Rubric)', 'Rubric (Red Text)')}</option>
                  <option value="antiphon">{bi('Điệp ca (Antiphon)', 'Antiphon')}</option>
                  <option value="response">{bi('Đối đáp (Chủ sự / Cộng đoàn)', 'Response (V./ R./)')}</option>
                  <option value="verse">{bi('Khổ Thánh Vịnh', 'Psalm Stanza')}</option>
                  <option value="paragraph">{bi('Đoạn đọc / Lời nguyện', 'Reading / Prayer')}</option>
                </select>
                {newBlockType === 'verse' && (
                  <select
                    value={newBlockRole}
                    onChange={(e) => setNewBlockRole(e.target.value as ChoirRole)}
                    className="rounded-lg border px-2.5 py-2 text-xs"
                    style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
                  >
                    <option value="CHOIR_1">{bi('Khổ lẻ', 'Odd Stanza')}</option>
                    <option value="CHOIR_2">{bi('Khổ chẵn', 'Even Stanza')}</option>
                    <option value="ALL">{bi('Cộng đoàn', 'Assembly')}</option>
                  </select>
                )}
              </div>
              <textarea
                rows={3}
                value={newBlockText}
                onChange={(e) => setNewBlockText(e.target.value)}
                placeholder={
                  newBlockType === 'response'
                    ? bi('Lời Chủ sự xướng...', 'Presider versicle...')
                    : bi(
                        'Nhập nội dung (xuống dòng để tách từng câu Thánh Vịnh)...',
                        'Enter liturgical text (use line breaks for verses)...'
                      )
                }
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
              {newBlockType === 'response' && (
                <input
                  type="text"
                  value={newBlockPeople}
                  onChange={(e) => setNewBlockPeople(e.target.value)}
                  placeholder={bi('Lời Cộng đoàn thưa...', 'Assembly response...')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
                />
              )}
              <button
                type="button"
                onClick={handleAddBlockToFirstSection}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold min-h-[42px]"
                style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
              >
                {bi('Thêm vào Giờ Kinh đang chọn', 'Append to Selected Hour')}
              </button>
            </div>

            <div className="lg:col-span-7 space-y-4">
              {editorSections.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                  {bi(
                    'Giờ kinh này đang kế thừa từ Thánh Vịnh mặc định (DEFAULT_PSALTER). Thêm khối mới bên trái để tạo phần kinh riêng.',
                    'This hour currently inherits from DEFAULT_PSALTER. Add a block on the left to customize it.'
                  )}
                </p>
              ) : (
                editorSections.map((sec, sIdx) => {
                  const blocks = sec.blocksByLang[editLang] ?? [];
                  return (
                    <div
                      key={sec.id}
                      className="rounded-xl border p-4 space-y-2.5"
                      style={{ borderColor: 'var(--v-border)' }}
                    >
                      <div className="text-sm font-semibold" style={{ color: 'var(--v-rubric)' }}>
                        {pickLocalized(sec.titleByLang, editLang) ?? sec.id}
                      </div>
                      <div className="space-y-2">
                        {blocks.map((bl, bIdx) => (
                          <div
                            key={bIdx}
                            className="rounded-lg border px-3 py-2 flex items-start justify-between gap-3 text-xs"
                            style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                          >
                            <div className="space-y-0.5">
                              <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
                                {bl.type}
                                {bl.role ? ` · ${bl.role}` : ''}
                              </span>
                              <p className="m-0">
                                {bl.text ??
                                  bl.lines?.join(' / ') ??
                                  `${bl.leader ?? ''} → ${bl.people ?? ''}`}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={bi('Xóa khối kinh', 'Delete block')}
                              onClick={() => handleDeleteBlock(sIdx, bIdx)}
                              className="p-1.5 rounded hover:opacity-75 shrink-0"
                              style={{ color: 'var(--v-rubric)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Direct JSON Importer for scripts/process-kpv-liturgy.ts output */}
          <div
            className="pt-5 border-t space-y-2.5"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Nhập kết quả từ Script xử lý dữ liệu (liturgy_hours_entries & liturgy_hour_sections JSON)',
                'Import Parsed Liturgy JSON (liturgy_hours_entries & liturgy_hour_sections)'
              )}
            </p>
            <textarea
              rows={3}
              value={parsedLiturgyJson}
              onChange={(e) => setParsedLiturgyJson(e.target.value)}
              placeholder={bi(
                'Dán JSON đầu ra từ lệnh "npm run parse:liturgy -- --file <ten-tep.html>" để nạp toàn bộ các phần kinh...',
                'Paste JSON output from "npm run parse:liturgy -- --file <file.html>" to import sections...'
              )}
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <button
              type="button"
              onClick={handleImportParsedLiturgyJson}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
              style={{ borderColor: 'var(--v-accent)', color: 'var(--v-accent)' }}
            >
              <Upload className="w-4 h-4" />
              <span>{bi('Nạp JSON vào Giờ Kinh', 'Import JSON into Hour')}</span>
            </button>
          </div>
        </section>
      )}

      {/* TAB 4: HERITAGE CRUD */}
      {activeTab === 'HERITAGE_CRUD' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add Saint */}
          <form
            onSubmit={handleAddSaint}
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h3 className="text-lg font-semibold">
              {bi(`Thêm Thánh / Chân phước (${cms.saints.length})`, `Add Saint / Blessed (${cms.saints.length})`)}
            </h3>
            <input
              type="text"
              value={newSaintName}
              onChange={(e) => setNewSaintName(e.target.value)}
              placeholder={bi('Họ và tên vị Thánh / Chân phước...', 'Full name...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newSaintRank}
                onChange={(e) => setNewSaintRank(e.target.value as CanonizationRank)}
                className="rounded-lg border px-2.5 py-2 text-xs"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              >
                {(['SAINT', 'BLESSED', 'VENERABLE', 'SERVANT_OF_GOD'] as CanonizationRank[]).map((r) => (
                  <option key={r} value={r}>
                    {pickLocalized(CANONIZATION_RANK_NAMES[r], lang) ?? r}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newSaintBranch}
                onChange={(e) => setNewSaintBranch(e.target.value)}
                placeholder={bi('Nhánh (CM/DC/SSVP)', 'Branch (CM/DC/SSVP)')}
                className="rounded-lg border px-2.5 py-2 text-xs"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={1}
                max={31}
                value={newSaintDay}
                onChange={(e) => setNewSaintDay(Number(e.target.value))}
                placeholder={bi('Ngày', 'Day')}
                className="rounded-lg border px-2.5 py-2 text-xs"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
              <input
                type="number"
                min={1}
                max={12}
                value={newSaintMonth}
                onChange={(e) => setNewSaintMonth(Number(e.target.value))}
                placeholder={bi('Tháng', 'Month')}
                className="rounded-lg border px-2.5 py-2 text-xs"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
              <input
                type="text"
                value={newSaintCountry}
                onChange={(e) => setNewSaintCountry(e.target.value)}
                placeholder={bi('Quốc gia', 'Country')}
                className="rounded-lg border px-2.5 py-2 text-xs"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg text-sm font-semibold min-h-[42px]"
              style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
            >
              {bi('Thêm vào Sổ Bộ Các Thánh', 'Add to Saints Catalog')}
            </button>
          </form>

          {/* Add Library Book */}
          <form
            onSubmit={handleAddBook}
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h3 className="text-lg font-semibold">
              {bi(`Xuất bản Sách Thư viện (${cms.books.length})`, `Publish Library Book (${cms.books.length})`)}
            </h3>
            <input
              type="text"
              value={newBookTitle}
              onChange={(e) => setNewBookTitle(e.target.value)}
              placeholder={bi('Tên đầu sách / Bút tích...', 'Book / Manuscript title...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <input
              type="text"
              value={newBookAuthor}
              onChange={(e) => setNewBookAuthor(e.target.value)}
              placeholder={bi('Tác giả...', 'Author...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <input
              type="text"
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              placeholder={bi('Tiêu đề Chương I...', 'Chapter I title...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <textarea
              rows={3}
              value={newChapterBody}
              onChange={(e) => setNewChapterBody(e.target.value)}
              placeholder={bi('Nội dung chương...', 'Chapter text...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg text-sm font-semibold min-h-[42px]"
              style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
            >
              {bi('Thêm sách vào Thư viện', 'Add to Library')}
            </button>
          </form>

          {/* Add Global Province */}
          <form
            onSubmit={handleAddProvince}
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h3 className="text-lg font-semibold">
              {bi(`Thêm Tỉnh Dòng / Sứ vụ (${cms.provinces.length})`, `Add Province / Mission (${cms.provinces.length})`)}
            </h3>
            <input
              type="text"
              value={newProvName}
              onChange={(e) => setNewProvName(e.target.value)}
              placeholder={bi('Tên Tỉnh dòng / Miền truyền giáo...', 'Province or mission name...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <select
              value={newProvConf}
              onChange={(e) => setNewProvConf(e.target.value as ConferenceCode)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            >
              {(['ASPAC', 'CEVIM', 'COVIAM', 'CLAPVI', 'NCV'] as ConferenceCode[]).map((c) => (
                <option key={c} value={c}>
                  {c} ({pickLocalized(CONFERENCE_REGIONS[c], lang) ?? c})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newProvCity}
              onChange={(e) => setNewProvCity(e.target.value)}
              placeholder={bi('Trụ sở / Thành phố...', 'Headquarters city...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg text-sm font-semibold min-h-[42px]"
              style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
            >
              {bi('Thêm lên Bản đồ Toàn cầu', 'Add to Global Map')}
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: SIDE-BY-SIDE TRANSLATOR & CSV EXPORT */}
      {activeTab === 'TRANSLATOR' && (
        <section
          className="rounded-2xl border p-6 space-y-5"
          style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold">
                {bi('Biên dịch Song song (Side-by-Side Translator)', 'Side-by-Side Multilingual Translator')}
              </h2>
              <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                {bi(
                  'Thêm ngôn ngữ mới không giới hạn và dịch trực tiếp từng khóa giao diện giữa Tiếng Việt (gốc) và ngôn ngữ đích.',
                  'Add unlimited languages and translate every UI key side-by-side.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={bi('Chọn ngôn ngữ đích', 'Select target language')}
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              >
                {cms.languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {bi('Đích:', 'Target:')} {l.nativeName} ({l.code})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportTranslationsCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{bi('Xuất CSV', 'Export CSV')}</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleAddLanguage} className="flex flex-wrap gap-2 items-center">
            <Globe className="w-4 h-4" style={{ color: 'var(--v-accent)' }} />
            <input
              type="text"
              value={newLangCode}
              onChange={(e) => setNewLangCode(e.target.value)}
              placeholder={bi('Mã mới (vd: pt, pl, ko)', 'New code (e.g. pt, pl, ko)')}
              className="rounded-lg border px-3 py-1.5 text-xs w-40"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <input
              type="text"
              value={newLangNative}
              onChange={(e) => setNewLangNative(e.target.value)}
              placeholder={bi('Tên bản ngữ (vd: Português)', 'Native name (e.g. Português)')}
              className="rounded-lg border px-3 py-1.5 text-xs w-48"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold"
              style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
            >
              {bi('Thêm ngôn ngữ', 'Add Language')}
            </button>
          </form>

          <div className="max-h-96 overflow-y-auto border rounded-xl" style={{ borderColor: 'var(--v-border)' }}>
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0" style={{ backgroundColor: 'var(--v-bg-secondary)' }}>
                <tr className="border-b" style={{ borderColor: 'var(--v-border)' }}>
                  <th className="p-3 font-semibold w-44">{bi('Khóa (Key)', 'Key')}</th>
                  <th className="p-3 font-semibold">{bi('Tiếng Việt (Nguồn)', 'Vietnamese (Source)')}</th>
                  <th className="p-3 font-semibold">{bi('Ngôn ngữ đích', 'Target Language')} ({targetLang})</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
                {Object.entries(cms.uiTranslations.vi ?? {}).map(([key, viText]) => (
                  <tr key={key}>
                    <td className="p-3 font-mono text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                      {key}
                    </td>
                    <td className="p-3">{viText}</td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={cms.uiTranslations[targetLang]?.[key] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateCms((prev) => ({
                            ...prev,
                            uiTranslations: {
                              ...prev.uiTranslations,
                              [targetLang]: {
                                ...(prev.uiTranslations[targetLang] ?? {}),
                                [key]: val,
                              },
                            },
                          }));
                        }}
                        className="w-full rounded border px-2.5 py-1.5 text-xs"
                        style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 6: CUSTOM FONTS, MODULE VISIBILITY & JSON BACKUP */}
      {activeTab === 'SYSTEM_CLOUD' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section
            className="rounded-2xl border p-6 space-y-5"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <div className="space-y-3">
              <h2 className="text-xl font-semibold inline-flex items-center gap-2">
                <Type className="w-5 h-5" style={{ color: 'var(--v-accent)' }} />
                <span>{bi('Quản lý Phông chữ & Hiển thị Phân hệ', 'Custom Fonts & Module Visibility')}</span>
              </h2>

              <form onSubmit={handleAddCustomFont} className="space-y-2.5">
                <input
                  type="text"
                  value={fontName}
                  onChange={(e) => setFontName(e.target.value)}
                  placeholder={bi('Tên hiển thị (vd: Crimson Pro)', 'Display name (e.g. Crimson Pro)')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <input
                  type="text"
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  placeholder='CSS font-family (e.g. "Crimson Pro", Georgia, serif)'
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <input
                  type="url"
                  value={fontUrl}
                  onChange={(e) => setFontUrl(e.target.value)}
                  placeholder={bi('URL tệp .woff2 tùy chọn...', 'Optional .woff2 font URL...')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                  style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
                >
                  {bi('Thêm Phông chữ', 'Add Font')}
                </button>
              </form>
            </div>

            <div className="pt-4 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Bật / Tắt Phân hệ trên Thanh điều hướng', 'Toggle Navigation Modules')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(Object.keys(cms.moduleVisibility) as (keyof ModuleVisibilityConfig)[]).map(
                  (modKey) => (
                    <label
                      key={modKey}
                      className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                      }}
                    >
                      <span>{modKey}</span>
                      <input
                        type="checkbox"
                        checked={cms.moduleVisibility[modKey]}
                        onChange={(e) =>
                          updateCms((prev) => ({
                            ...prev,
                            moduleVisibility: {
                              ...prev.moduleVisibility,
                              [modKey]: e.target.checked,
                            },
                          }))
                        }
                      />
                    </label>
                  )
                )}
              </div>
            </div>
          </section>

          <section
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">
              {bi('Sao lưu & Phục hồi Toàn bộ Dữ liệu (JSON)', 'Full CMS Backup & Restore (JSON)')}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Tải xuống bản sao lưu JSON đầy đủ bao gồm Lịch phụng vụ, Quy tắc nâng bậc lễ, Thánh & Chân phước, Thư viện Sách, Bề Trên Tổng Quyền, Bản đồ Tỉnh dòng và Đa ngôn ngữ.',
                'Download a complete JSON snapshot covering the Liturgical Calendar, Rank Overrides, Saints, Library, Superiors General, Global Provinces, and Translations.'
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadJsonBackup}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold min-h-[44px]"
                style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
              >
                <Download className="w-4 h-4" />
                <span>{bi('Tải xuống bản sao lưu JSON', 'Download JSON Backup')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  resetCmsToDefaults();
                  showToast(bi('Đã khôi phục toàn bộ dữ liệu gốc ban đầu.', 'Restored default CMS dataset.'));
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium min-h-[44px]"
                style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
              >
                <RotateCcw className="w-4 h-4" />
                <span>{bi('Khôi phục dữ liệu mặc định', 'Reset to Defaults')}</span>
              </button>
            </div>

            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--v-border)' }}>
              <label htmlFor="json-restore-input" className="text-xs font-semibold block">
                {bi('Dán nội dung tệp JSON sao lưu để phục hồi', 'Paste JSON Backup to Restore')}
              </label>
              <textarea
                id="json-restore-input"
                rows={4}
                value={backupInput}
                onChange={(e) => setBackupInput(e.target.value)}
                placeholder='{"version": 1, "branches": [...]}'
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
              <button
                type="button"
                onClick={() => {
                  const res = importBackupJson(backupInput);
                  if (res.ok) {
                    setBackupInput('');
                    showToast(bi('Đã khôi phục dữ liệu từ bản sao lưu JSON thành công.', 'Successfully restored CMS from JSON backup.'));
                  } else {
                    showToast(res.error ?? bi('Lỗi phục hồi JSON.', 'JSON restore failed.'));
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{ borderColor: 'var(--v-accent)', color: 'var(--v-accent)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{bi('Phục hồi từ JSON', 'Restore from JSON')}</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
