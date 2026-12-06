export type ChristmasThemeId = 'holly' | 'candlelight' | 'frost';

export interface ChristmasThemeMeta {
  id: ChristmasThemeId;
  name: string;
  shortName: string;
  description: string;
  themeColor: string;
  swatches: [string, string, string, string];
}

export const CHRISTMAS_THEMES: ChristmasThemeMeta[] = [
  {
    id: 'holly',
    name: 'Holly & Pine',
    shortName: 'Holly & Pine',
    description: 'Warm winter ivory parchment with classic holly crimson, evergreen pine, and antique gold.',
    themeColor: '#9B1C2E',
    swatches: ['#FBF7F0', '#9B1C2E', '#1D563B', '#B0802A'],
  },
  {
    id: 'candlelight',
    name: 'Candlelight Eve',
    shortName: 'Candlelight',
    description: 'Deep midnight spruce with lantern-warm gold and crimson—ideal for evening carol services.',
    themeColor: '#0E1C15',
    swatches: ['#0E1C15', '#1B3227', '#B8283C', '#E4B960'],
  },
  {
    id: 'frost',
    name: 'Winter Frost',
    shortName: 'Winter Frost',
    description: 'Crisp snow-white pages accented with frosted cranberry, winter fir, and silver-blue.',
    themeColor: '#1B544A',
    swatches: ['#F3F8FB', '#A32035', '#1B544A', '#87A6BC'],
  },
];

const THEME_STORAGE_KEY = 'my_carol_songs_theme_v1';
const SNOW_STORAGE_KEY = 'my_carol_songs_snow_v1';

export function loadThemeFromStorage(): ChristmasThemeId {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'holly' || saved === 'candlelight' || saved === 'frost') {
      return saved;
    }
    return 'holly';
  } catch {
    return 'holly';
  }
}

export function saveThemeToStorage(theme: ChristmasThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write failure
  }
}

export function loadSnowFromStorage(): boolean {
  try {
    const saved = window.localStorage.getItem(SNOW_STORAGE_KEY);
    if (saved === null) return true;
    return saved === 'true';
  } catch {
    return true;
  }
}

export function saveSnowToStorage(enabled: boolean): void {
  try {
    window.localStorage.setItem(SNOW_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage write failure
  }
}
