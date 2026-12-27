export type MonthNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface ThemeCssVariables {
  '--theme-primary': string;
  '--theme-primary-hover': string;
  '--theme-secondary': string;
  '--theme-accent': string;
  '--theme-background': string;
  '--theme-surface': string;
  '--theme-surface-muted': string;
  '--theme-text': string;
  '--theme-text-muted': string;
  '--theme-border': string;
  '--theme-success': string;
  '--theme-warning': string;
  '--theme-danger': string;
  '--theme-on-primary': string;
  '--theme-on-primary-muted': string;
  '--theme-on-primary-accent': string;
  '--theme-on-primary-border': string;
  '--theme-on-secondary': string;
  '--theme-accent-soft': string;
  '--theme-scrim': string;
}

export interface MonthlyThemeConfig {
  id: string;
  monthNumber: MonthNumber;
  monthIndex: number; // 0-11 (Date.prototype.getMonth())
  monthName: string;
  themeTitle: string;
  paletteSummary: string;
  variables: ThemeCssVariables;
}

export const MONTHLY_THEMES: readonly MonthlyThemeConfig[] = [
  {
    id: 'theme-01-ocak',
    monthNumber: 1,
    monthIndex: 0,
    monthName: 'Ocak',
    themeTitle: 'Sıcak Kiremit',
    paletteSummary: 'Kiremit, tarçın, sıcak krem',
    variables: {
      '--theme-primary': '#B75D43',
      '--theme-primary-hover': '#9E4C34',
      '--theme-secondary': '#7C3A27',
      '--theme-accent': '#8F3D25',
      '--theme-background': '#FBF6F1',
      '--theme-surface': '#FFFDFB',
      '--theme-surface-muted': '#F3E7DC',
      '--theme-text': '#241A16',
      '--theme-text-muted': '#5A463D',
      '--theme-border': '#E1CEC0',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#FFFFFF',
      '--theme-on-primary-muted': '#FFFFFF',
      '--theme-on-primary-accent': '#FFFFFF',
      '--theme-on-primary-border': '#D1816A',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#EFE0D3',
      '--theme-scrim': 'rgba(30, 18, 14, 0.60)',
    },
  },
  {
    id: 'theme-02-subat',
    monthNumber: 2,
    monthIndex: 1,
    monthName: 'Şubat',
    themeTitle: 'Gül Kurusu Zarafeti',
    paletteSummary: 'Gül kurusu, pudra, mürdüm',
    variables: {
      '--theme-primary': '#B65E7A',
      '--theme-primary-hover': '#C5738E',
      '--theme-secondary': '#7B314A',
      '--theme-accent': '#883552',
      '--theme-background': '#FCF5F7',
      '--theme-surface': '#FFFCFD',
      '--theme-surface-muted': '#F5E5EA',
      '--theme-text': '#26161C',
      '--theme-text-muted': '#5D404A',
      '--theme-border': '#E4C9D2',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#0B0507',
      '--theme-on-primary-muted': '#0F070A',
      '--theme-on-primary-accent': '#12080B',
      '--theme-on-primary-border': '#964761',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#F2DCE3',
      '--theme-scrim': 'rgba(32, 14, 21, 0.60)',
    },
  },
  {
    id: 'theme-03-mart',
    monthNumber: 3,
    monthIndex: 2,
    monthName: 'Mart',
    themeTitle: 'Bahar Uyanışı',
    paletteSummary: 'Adaçayı, zeytin yaprağı, keten',
    variables: {
      '--theme-primary': '#718A68',
      '--theme-primary-hover': '#809977',
      '--theme-secondary': '#41543A',
      '--theme-accent': '#435A3C',
      '--theme-background': '#F6F8F3',
      '--theme-surface': '#FCFDFB',
      '--theme-surface-muted': '#E8EFE3',
      '--theme-text': '#1B2318',
      '--theme-text-muted': '#485542',
      '--theme-border': '#CDD7C5',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#0D140B',
      '--theme-on-primary-muted': '#111A0E',
      '--theme-on-primary-accent': '#10190E',
      '--theme-on-primary-border': '#556C4D',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#DFEAD8',
      '--theme-scrim': 'rgba(20, 28, 17, 0.60)',
    },
  },
  {
    id: 'theme-04-nisan',
    monthNumber: 4,
    monthIndex: 3,
    monthName: 'Nisan',
    themeTitle: 'Lavanta Esintisi',
    paletteSummary: 'Lavanta, leylak, açık krem',
    variables: {
      '--theme-primary': '#8D79B5',
      '--theme-primary-hover': '#9C88C2',
      '--theme-secondary': '#56417C',
      '--theme-accent': '#5C4685',
      '--theme-background': '#F8F6FC',
      '--theme-surface': '#FDFCFF',
      '--theme-surface-muted': '#ECE6F6',
      '--theme-text': '#20182A',
      '--theme-text-muted': '#524467',
      '--theme-border': '#D6CAE7',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#110C1B',
      '--theme-on-primary-muted': '#181126',
      '--theme-on-primary-accent': '#1D152E',
      '--theme-on-primary-border': '#6F5B97',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#E6DDF4',
      '--theme-scrim': 'rgba(25, 18, 36, 0.60)',
    },
  },
  {
    id: 'theme-05-mayis',
    monthNumber: 5,
    monthIndex: 4,
    monthName: 'Mayıs',
    themeTitle: 'Turkuaz Çarşı',
    paletteSummary: 'Turkuaz, mint, inci beyazı',
    variables: {
      '--theme-primary': '#319D98',
      '--theme-primary-hover': '#3EABA6',
      '--theme-secondary': '#156360',
      '--theme-accent': '#146662',
      '--theme-background': '#F3FAF9',
      '--theme-surface': '#FBFEFD',
      '--theme-surface-muted': '#E0F0EE',
      '--theme-text': '#132422',
      '--theme-text-muted': '#3A5552',
      '--theme-border': '#C1DDD9',
      '--theme-success': '#1B5A3E',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#071B1A',
      '--theme-on-primary-muted': '#0B2624',
      '--theme-on-primary-accent': '#0D2B29',
      '--theme-on-primary-border': '#1E7A76',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#D6ECE9',
      '--theme-scrim': 'rgba(12, 32, 30, 0.60)',
    },
  },
  {
    id: 'theme-06-haziran',
    monthNumber: 6,
    monthIndex: 5,
    monthName: 'Haziran',
    themeTitle: 'Bal Sarısı Işığı',
    paletteSummary: 'Bal sarısı, güneş altını, keten',
    variables: {
      '--theme-primary': '#C69736',
      '--theme-primary-hover': '#D2A445',
      '--theme-secondary': '#785310',
      '--theme-accent': '#7A530D',
      '--theme-background': '#FBF7EC',
      '--theme-surface': '#FFFDF7',
      '--theme-surface-muted': '#F2E8CE',
      '--theme-text': '#251D10',
      '--theme-text-muted': '#58482F',
      '--theme-border': '#DFD1AE',
      '--theme-success': '#1E593B',
      '--theme-warning': '#7D4A0C',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#161004',
      '--theme-on-primary-muted': '#241B08',
      '--theme-on-primary-accent': '#2A1F09',
      '--theme-on-primary-border': '#9B721E',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#ECE0C1',
      '--theme-scrim': 'rgba(30, 22, 9, 0.60)',
    },
  },
  {
    id: 'theme-07-temmuz',
    monthNumber: 7,
    monthIndex: 6,
    monthName: 'Temmuz',
    themeTitle: 'Akdeniz Mercanı',
    paletteSummary: 'Mercan, sıcak kum, terakota',
    variables: {
      '--theme-primary': '#D66E48',
      '--theme-primary-hover': '#DF7D59',
      '--theme-secondary': '#8D3619',
      '--theme-accent': '#9C3A1B',
      '--theme-background': '#FBF4EC',
      '--theme-surface': '#FFFBF7',
      '--theme-surface-muted': '#F4E3D3',
      '--theme-text': '#261A14',
      '--theme-text-muted': '#5D4539',
      '--theme-border': '#E2CBB7',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#180A05',
      '--theme-on-primary-muted': '#241008',
      '--theme-on-primary-accent': '#2A130A',
      '--theme-on-primary-border': '#AF4F2D',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#EFDCCB',
      '--theme-scrim': 'rgba(33, 17, 12, 0.60)',
    },
  },
  {
    id: 'theme-08-agustos',
    monthNumber: 8,
    monthIndex: 7,
    monthName: 'Ağustos',
    themeTitle: 'Anadolu Mavisi',
    paletteSummary: 'İndigo, çivit mavisi, taş beyazı',
    variables: {
      '--theme-primary': '#426C9B',
      '--theme-primary-hover': '#345985',
      '--theme-secondary': '#29486D',
      '--theme-accent': '#2E527D',
      '--theme-background': '#F4F7FB',
      '--theme-surface': '#FBFCFE',
      '--theme-surface-muted': '#E4ECF5',
      '--theme-text': '#161F2D',
      '--theme-text-muted': '#435268',
      '--theme-border': '#C8D4E4',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#FFFFFF',
      '--theme-on-primary-muted': '#EBF2FA',
      '--theme-on-primary-accent': '#E4EFFD',
      '--theme-on-primary-border': '#668CB8',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#DCE6F3',
      '--theme-scrim': 'rgba(15, 23, 38, 0.60)',
    },
  },
  {
    id: 'theme-09-eylul',
    monthNumber: 9,
    monthIndex: 8,
    monthName: 'Eylül',
    themeTitle: 'Hasat Zamanı',
    paletteSummary: 'Zeytin, hasat hardalı, keten',
    variables: {
      '--theme-primary': '#8A8045',
      '--theme-primary-hover': '#988E52',
      '--theme-secondary': '#514B1F',
      '--theme-accent': '#565021',
      '--theme-background': '#F8F6EE',
      '--theme-surface': '#FDFCF7',
      '--theme-surface-muted': '#ECE7D4',
      '--theme-text': '#222116',
      '--theme-text-muted': '#524F37',
      '--theme-border': '#D7D0B7',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#0F0E05',
      '--theme-on-primary-muted': '#151307',
      '--theme-on-primary-accent': '#181608',
      '--theme-on-primary-border': '#6D642F',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#E5E0CA',
      '--theme-scrim': 'rgba(26, 25, 13, 0.60)',
    },
  },
  {
    id: 'theme-10-ekim',
    monthNumber: 10,
    monthIndex: 9,
    monthName: 'Ekim',
    themeTitle: 'Sonbahar Bakırı',
    paletteSummary: 'Bakır, sonbahar toprağı, krem',
    variables: {
      '--theme-primary': '#A9583B',
      '--theme-primary-hover': '#90472D',
      '--theme-secondary': '#733520',
      '--theme-accent': '#8B3F25',
      '--theme-background': '#FAF4EF',
      '--theme-surface': '#FFFBF8',
      '--theme-surface-muted': '#F1E3D8',
      '--theme-text': '#251815',
      '--theme-text-muted': '#5B423B',
      '--theme-border': '#DFC7B8',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#FFFFFF',
      '--theme-on-primary-muted': '#FCF5F0',
      '--theme-on-primary-accent': '#FDF2EC',
      '--theme-on-primary-border': '#C67B5F',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#EBDBD0',
      '--theme-scrim': 'rgba(31, 16, 13, 0.60)',
    },
  },
  {
    id: 'theme-11-kasim',
    monthNumber: 11,
    monthIndex: 10,
    monthName: 'Kasım',
    themeTitle: 'Mürdüm Zarafeti',
    paletteSummary: 'Mürdüm, erik, yumuşak taş',
    variables: {
      '--theme-primary': '#79516F',
      '--theme-primary-hover': '#633F5A',
      '--theme-secondary': '#55324D',
      '--theme-accent': '#653C5B',
      '--theme-background': '#F7F4F8',
      '--theme-surface': '#FDFBFD',
      '--theme-surface-muted': '#EBE3EE',
      '--theme-text': '#221821',
      '--theme-text-muted': '#544554',
      '--theme-border': '#D4C7D8',
      '--theme-success': '#1E593B',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#FFFFFF',
      '--theme-on-primary-muted': '#EDE4EB',
      '--theme-on-primary-accent': '#F5DFF0',
      '--theme-on-primary-border': '#9B7591',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#E5DBE9',
      '--theme-scrim': 'rgba(28, 15, 25, 0.60)',
    },
  },
  {
    id: 'theme-12-aralik',
    monthNumber: 12,
    monthIndex: 11,
    monthName: 'Aralık',
    themeTitle: 'Çam Sıcaklığı',
    paletteSummary: 'Çam yeşili, krem, pirinç',
    variables: {
      '--theme-primary': '#285A49',
      '--theme-primary-hover': '#1E4739',
      '--theme-secondary': '#6E562E',
      '--theme-accent': '#215443',
      '--theme-background': '#F7F5EE',
      '--theme-surface': '#FDFCF8',
      '--theme-surface-muted': '#EAE5D7',
      '--theme-text': '#19231D',
      '--theme-text-muted': '#47554C',
      '--theme-border': '#D4CEBD',
      '--theme-success': '#1D5C3F',
      '--theme-warning': '#824D0D',
      '--theme-danger': '#962222',
      '--theme-on-primary': '#FFFFFF',
      '--theme-on-primary-muted': '#DCE6E0',
      '--theme-on-primary-accent': '#F0E3BF',
      '--theme-on-primary-border': '#467D6A',
      '--theme-on-secondary': '#FFFFFF',
      '--theme-accent-soft': '#E2DFD1',
      '--theme-scrim': 'rgba(15, 28, 22, 0.60)',
    },
  },
];

export function getThemeByMonthNumber(monthNumber: number): MonthlyThemeConfig {
  const normalized = Math.min(12, Math.max(1, Math.trunc(monthNumber)));
  return (
    MONTHLY_THEMES.find((t) => t.monthNumber === normalized) || MONTHLY_THEMES[0]
  );
}

export function getThemeByDate(date: Date = new Date()): MonthlyThemeConfig {
  const monthNumber = date.getMonth() + 1;
  return getThemeByMonthNumber(monthNumber);
}

export function resolveActiveMonthlyTheme(date: Date = new Date()): MonthlyThemeConfig {
  return getThemeByDate(date);
}

export function applyMonthlyThemeToRoot(
  theme: MonthlyThemeConfig,
  targetElement?: HTMLElement | null
): void {
  if (typeof document === 'undefined') return;
  const target = targetElement || document.documentElement;
  const entries = Object.entries(theme.variables) as [
    keyof ThemeCssVariables,
    string,
  ][];
  for (const [key, value] of entries) {
    target.style.setProperty(key, value);
  }
  target.setAttribute('data-arasta-theme', theme.id);
  target.setAttribute('data-arasta-month', String(theme.monthNumber));
}
