import fs from 'node:fs';
import path from 'node:path';
import axios from 'axios';
import {
  parseLiturgicalHtml,
  validateAllowedLiturgyUrl,
} from '../src/engine/liturgy-html-parser.ts';
import { transformToLiturgySectionTranslations } from '../src/engine/liturgy-transformer.ts';
import type { LiturgicalHourType } from '../src/types/liturgy.ts';

interface CliArgs {
  url?: string;
  file?: string;
  out?: string;
  celebrationSlug: string;
  hourType: LiturgicalHourType;
  languageCode: string;
  liturgicalDate: string;
  psalterWeek: 1 | 2 | 3 | 4;
}

const VALID_HOURS = new Set<LiturgicalHourType>([
  'OFFICE_OF_READINGS',
  'MORNING_PRAYER',
  'MIDDAY_TERCE',
  'MIDDAY_SEXT',
  'MIDDAY_NONE',
  'EVENING_PRAYER_1',
  'EVENING_PRAYER_2',
  'NIGHT_PRAYER',
]);

function resolveConfinedPath(baseDir: string, userPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, userPath);
  if (
    resolvedTarget !== resolvedBase &&
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new Error(`Đường dẫn "${userPath}" không được phép vượt ra ngoài thư mục dự án.`);
  }
  return resolvedTarget;
}

function parseCliArgs(argv: string[]): CliArgs {
  const map = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const val = argv[i + 1];
      if (val && !val.startsWith('--')) {
        map.set(key, val);
        i++;
      }
    }
  }

  const rawHour = (map.get('hour') ?? 'MORNING_PRAYER') as LiturgicalHourType;
  const hourType = VALID_HOURS.has(rawHour) ? rawHour : 'MORNING_PRAYER';
  const rawWeek = Number(map.get('psalter-week') ?? '1');
  const psalterWeek = ([1, 2, 3, 4].includes(rawWeek) ? rawWeek : 1) as 1 | 2 | 3 | 4;

  return {
    url: map.get('url'),
    file: map.get('file'),
    out: map.get('out'),
    celebrationSlug: map.get('slug') ?? 'DEFAULT_PSALTER',
    hourType,
    languageCode: map.get('lang') ?? 'vi',
    liturgicalDate: map.get('date') ?? new Date().toISOString().slice(0, 10),
    psalterWeek,
  };
}

async function fetchAllowlistedHtml(urlString: string): Promise<string> {
  const validated = validateAllowedLiturgyUrl(urlString);
  const response = await axios.get<string>(validated.toString(), {
    timeout: 15000,
    maxRedirects: 0,
    maxContentLength: 2 * 1024 * 1024,
    responseType: 'text',
    validateStatus: () => true,
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'vi-VN,vi;q=0.9',
      'User-Agent': 'VincentianLiturgyDataProcessor/1.0 (+authorized-sync)',
    },
  });

  if (response.status === 403 || response.status === 503) {
    throw new Error(
      `Máy chủ ${validated.hostname} trả về HTTP ${response.status} (đang bật bảo vệ chống bot Cloudflare hoặc giới hạn truy cập tự động). Hãy lưu tệp HTML được cấp phép của Hội dòng và chạy lại với tham số --file <duong-dan.html>.`
    );
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Không thể tải trang nguồn (HTTP ${response.status}).`);
  }
  if (typeof response.data !== 'string' || !response.data.trim()) {
    throw new Error('Phản hồi HTML trống.');
  }
  return response.data;
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const workspaceRoot = process.cwd();

  if (!args.url && !args.file) {
    console.log(
      [
        'Cách sử dụng:',
        '  npx tsx scripts/process-kpv-liturgy.ts --file data/sample-hour.html --slug DEFAULT_PSALTER --hour MORNING_PRAYER --out data/parsed-hour.json',
        '  npx tsx scripts/process-kpv-liturgy.ts --url https://kpv.vn/ --slug DEFAULT_PSALTER --hour MORNING_PRAYER',
      ].join('\n')
    );
    process.exit(1);
  }

  let htmlContent: string;
  let sourceUrl = 'local-file';

  if (args.file) {
    const safeInputPath = resolveConfinedPath(workspaceRoot, args.file);
    htmlContent = fs.readFileSync(safeInputPath, 'utf8');
    sourceUrl = `file://${path.relative(workspaceRoot, safeInputPath)}`;
  } else {
    sourceUrl = args.url!;
    htmlContent = await fetchAllowlistedHtml(args.url!);
  }

  const parsed = parseLiturgicalHtml(htmlContent, {
    celebrationSlug: args.celebrationSlug,
    hourType: args.hourType,
    languageCode: args.languageCode,
    liturgicalDate: args.liturgicalDate,
    sourceUrl,
    psalterWeek: args.psalterWeek,
  });

  const liturgy_section_translations = transformToLiturgySectionTranslations(parsed, {
    languageCode: args.languageCode,
  });

  const outputJson = JSON.stringify(
    {
      ...parsed,
      liturgy_section_translations,
    },
    null,
    2
  );

  if (args.out) {
    const safeOutPath = resolveConfinedPath(workspaceRoot, args.out);
    fs.mkdirSync(path.dirname(safeOutPath), { recursive: true });
    fs.writeFileSync(safeOutPath, outputJson, 'utf8');
    console.log(
      `Đã ánh xạ thành công ${parsed.liturgy_hours_entries.length} mục liturgy_hours_entries, ${parsed.liturgy_hour_sections.length} phần liturgy_hour_sections và ${liturgy_section_translations.length} bản dịch JSONB liturgy_section_translations -> ${path.relative(workspaceRoot, safeOutPath)}`
    );
  } else {
    console.log(outputJson);
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Lỗi xử lý dữ liệu phụng vụ: ${message}`);
  process.exit(1);
});
