export const APP_VERSION = '3.0.0';
export const SEEN_VERSION_KEY = 'madar_seen_version';

export interface ChangelogEntry {
  version: string;
  dateFa: string;
  dateEn: string;
  titleFa: string;
  titleEn: string;
  itemsFa: string[];
  itemsEn: string[];
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '3.0.0',
    dateFa: '۲۷ آذر ۱۴۰۵',
    dateEn: 'Dec 18, 2026',
    titleFa: 'بازطراحی جامع: امروز هوشمند، تقویم حرارتی، واگرد و آرشیو',
    titleEn: 'Major Upgrade: Smart Today, Heatmap, Undo & Archive',
    itemsFa: [
      'تفکیک هوشمند تب امروز به بخش‌های عقب‌افتاده، امروز، انجام‌شده امروز و آینده همراه با حلقه پیشرفت امروز و انتقال سریع به فردا/امروز.',
      'جستجوی زنده، تب‌های فعال / تکمیل‌شده / آرشیو، بازگردانی اهداف و اسپرینت‌ها، نمایش زمان‌بندی اسپرینت و مخفی‌سازی اختیاری انجام‌شده‌ها.',
      'ویرایش و حذف یکجای تسک‌های باقی‌مانده یک سری تکراری، به‌همراه یادداشت کوتاه قابل باز شدن روی تسک و توضیح اسپرینت.',
      'اعلان واگرد (Undo) ۵ ثانیه‌ای پس از انجام، انتقال، آرشیو یا حذف تسک.',
      'تقویم حرارتی ۱۲ هفته‌ای، نمودار ۷ و ۳۰ روزه XP، نرخ انجام به‌موقع، مقایسه با هفته قبل و فهرست آخرین فعالیت‌ها.',
      'خروجی کامل JSON و جدول تسک‌ها با فرمت CSV سازگار با Excel، به‌همراه انتخاب فشردگی نمایش (معمولی / فشرده) و کنتراست بالاتر.',
    ],
    itemsEn: [
      'Smart Today view split into Overdue, Today, Done Today, and collapsible Upcoming with a Today Progress Ring and quick postpone/rescue actions.',
      'Live search, Active / Completed / Archive tabs, restore flows, sprint time pacing, and optional hide-completed & auto-collapse controls.',
      'Batch edit or delete remaining tasks in any recurring series, plus expandable short notes on tasks and sprint descriptions.',
      '5-second floating Undo toast after completing, postponing, archiving, or deleting tasks.',
      '12-week activity heatmap, 7d/30d XP chart toggle, on-time rate, week-over-week comparison, and recent activity feed.',
      'Client-side JSON backup and Excel-ready UTF-8 CSV export, Comfortable/Compact list density switch, and higher-contrast glass styling.',
    ],
  },
  {
    version: '2.1.0',
    dateFa: '۲۷ آذر ۱۴۰۵',
    dateEn: 'Dec 18, 2026',
    titleFa: 'کپی سریع و تسک‌های تکراری در بازه مشخص',
    titleEn: 'Quick Duplicate & Recurring Task Series',
    itemsFa: [
      'افزودن دکمه کپی یک‌کلیکی برای تسک‌ها، اسپرینت‌ها (همراه با تسک‌ها) و هدف‌ها (همراه با اسپرینت‌ها و تسک‌ها).',
      'امکان ساخت تسک تکراری هنگام ثبت در یک بازه زمانی مشخص با الگوی روزانه، هر چند روز یک‌بار، روزهای خاص هفته یا هفتگی.',
    ],
    itemsEn: [
      'One-tap copy for Tasks, Sprints (including tasks), and Goals (including sprints & tasks).',
      'Create recurring task series inside any date range: daily, every N days, selected weekdays, or weekly.',
    ],
  },
  {
    version: '2.0.0',
    dateFa: '۲۷ آذر ۱۴۰۵',
    dateEn: 'Dec 18, 2026',
    titleFa: 'ساختار ساده هدف ← اسپرینت ← تسک و گیمیفیکیشن',
    titleEn: 'Simple Goal → Sprint → Task & Gamification',
    itemsFa: [
      'حذف پیچیدگی قبلی و جایگزینی با ساختار واضح ۳ مرحله‌ای: هدف بزرگ ← اسپرینت ← تسک.',
      'آپدیت مستقیم پیشرفت روی هر تسک (یک کلیک برای تیک‌زدن یا دکمه +۱/+۵ برای تسک‌های عددی) با محاسبه خودکار درصد اسپرینت و هدف.',
      'افزودن امتیاز (XP)، سطح‌بندی (Level)، زنجیره روزانه (Streak)، ۸ نشان افتخار و جشن کوچک هنگام تکمیل تسک‌ها!',
      'قالب‌های آماده شروع سریع برای ساخت هدف، اسپرینت و تسک در چند ثانیه.',
    ],
    itemsEn: [
      'Replaced confusing multi-entity tracking with a simple 3-level tree: Goal → Sprint → Task.',
      'Update progress directly on every task (one-tap check or inline +1/+5 pills) with automatic Sprint and Goal rollups.',
      'Added XP points, Levels, daily Streaks, 8 unlockable Badges, and celebratory completion feedback.',
      'One-tap starter templates to launch a Goal with Sprints and Tasks in seconds.',
    ],
  },
  {
    version: '1.2.1',
    dateFa: '۲۷ آذر ۱۴۰۵',
    dateEn: 'Dec 18, 2026',
    titleFa: 'بهبود پایداری آپدیت و کش PWA',
    titleEn: 'PWA Update & Cache Reliability Fix',
    itemsFa: [
      'رفع تداخل فایل favicon در لیست کش سرویس‌ورکر تا نصب و آپدیت نسخه جدید با خطا متوقف نشود.',
      'بررسی خودکار و بدون‌کش نسخه جدید هنگام بازگشت به برنامه و افزودن دکمه «بررسی آپدیت» در تنظیمات.',
      'نمایش شماره نسخه در صفحه ورود برای اطمینان از اجرای آخرین نسخه منتشرشده.',
    ],
    itemsEn: [
      'Removed missing favicon.ico from the service worker precache manifest so installs and updates never fail.',
      'Added no-store update checks on focus/foreground plus a manual "Check Updates" button in Settings.',
      'Displayed the current version badge on the sign-in screen for instant verification.',
    ],
  },
  {
    version: '1.2.0',
    dateFa: '۲۷ آذر ۱۴۰۵',
    dateEn: 'Dec 18, 2026',
    titleFa: 'آپدیت هوشمند، طراحی شیشه‌ای کپسولی و دسترسی لیست مجاز',
    titleEn: 'Smart Updates, Frosted Pill UI & Whitelist Access',
    itemsFa: [
      'اعلان درون‌برنامه‌ای هنگام انتشار نسخه جدید به همراه دکمه «اعمال آپدیت» و نمایش یک‌باره‌ی تغییرات نسخه.',
      'ظاهر جدیدتر و روان‌تر با نوارها و دکمه‌های کپسولی (Pill-shape) و شیشه مات عمیق‌تر.',
      'نوار دسترسی سریع در صفحه «امروز» برای ثبت ساده‌تر هدف، KPI، تارگت و پیوند.',
      'سیستم ورود امن مبتنی بر لیست مجاز (Whitelist) با امکان مدیریت مستقیم ایمیل‌ها توسط مدیر.',
    ],
    itemsEn: [
      'In-app update prompt with one-tap "Apply Update" button and a one-time post-update changelog popup.',
      'Refined visual polish featuring more pill-shaped bars and layered frosted glass surfaces.',
      'Quick-action pill bar on the Today view for faster creation of Goals, KPIs, Targets, and Links.',
      'Whitelist-based access control with in-app email allowlist management for admins.',
    ],
  },
  {
    version: '1.1.0',
    dateFa: '۲۷ آذر ۱۴۰۵',
    dateEn: 'Dec 18, 2026',
    titleFa: 'تقویم شمسی واقعی و راهنمای انواع',
    titleEn: 'Jalali Calendar Picker & Type Guide',
    itemsFa: [
      'انتخابگر تاریخ دوزبانه با تقویم کامل شمسی (شنبه تا جمعه) و گزینه‌های سریع.',
      'رفع مشکل بارگذاری تب «امروز» و نمایش پیام و دکمه تلاش مجدد در صورت خطا.',
      'افزودن توضیح کوتاه و مثال برای هدف، KPI، تارگت و پیوند.',
    ],
    itemsEn: [
      'Bilingual interactive calendar picker with full Jalali (Shamsi) and Gregorian support.',
      'Fixed Today tab loading sync with explicit retry recovery.',
      'Added short descriptions and examples for Goals, KPIs, Targets, and Links.',
    ],
  },
];
