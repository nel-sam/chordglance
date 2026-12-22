import { createStore, Store } from '../state/createStore';
import { createJsonWriter, isRecord, KeyValueStorage, readJson } from './storage';

export const VISUALIZATIONS = ['compact', 'table', 'jazz', 'nashville'] as const;
export type VisualizationId = (typeof VISUALIZATIONS)[number];

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEMES)[number];

export const NASHVILLE_KEY_MODES = ['original', 'transposed'] as const;
export type NashvilleKeyMode = (typeof NASHVILLE_KEY_MODES)[number];

export const SETTINGS_STORAGE_KEY = 'chordglance.settings';
export const SETTINGS_VERSION = 1;

export interface Settings {
  version: number;
  defaultVisualization: VisualizationId;
  theme: ThemePreference;
  nashvilleKeyMode: NashvilleKeyMode;
}

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  defaultVisualization: 'compact',
  theme: 'system',
  nashvilleKeyMode: 'original',
};

function oneOf<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/**
 * Turn whatever is stored into valid settings. Invalid values fall back to their defaults;
 * keys this version does not know about are kept so they are not lost on the next save.
 */
export function migrateSettings(stored: unknown): { settings: Settings; extra: Record<string, unknown> } {
  if (!isRecord(stored)) {
    return { settings: { ...DEFAULT_SETTINGS }, extra: {} };
  }

  // Version 0 (no version field) had no settings worth carrying over; future
  // migrations go here as `if (version < N) { ... }` steps.
  const { version, defaultVisualization, theme, nashvilleKeyMode, ...extra } = stored;
  void version;

  return {
    settings: {
      version: SETTINGS_VERSION,
      defaultVisualization: oneOf(VISUALIZATIONS, defaultVisualization, DEFAULT_SETTINGS.defaultVisualization),
      theme: oneOf(THEMES, theme, DEFAULT_SETTINGS.theme),
      nashvilleKeyMode: oneOf(NASHVILLE_KEY_MODES, nashvilleKeyMode, DEFAULT_SETTINGS.nashvilleKeyMode),
    },
    extra,
  };
}

export class SettingsService {
  readonly store: Store<Settings> = createStore({ ...DEFAULT_SETTINGS });
  private extra: Record<string, unknown> = {};
  private canPersist = true;
  private readonly write: (value: unknown) => Promise<void>;

  constructor(private readonly storage: KeyValueStorage) {
    this.write = createJsonWriter(storage, SETTINGS_STORAGE_KEY);
  }

  async load(): Promise<void> {
    const result = await readJson(this.storage, SETTINGS_STORAGE_KEY);
    // If storage could not be read, do not overwrite what may still be there.
    this.canPersist = result.status !== 'error';
    const { settings, extra } = migrateSettings(result.status === 'ok' ? result.value : undefined);
    this.extra = extra;
    this.store.setState(settings);
  }

  /** Back to the defaults. Unknown fields kept from newer versions are dropped too. */
  async reset(): Promise<void> {
    this.extra = {};
    this.canPersist = true;
    this.store.setState({ ...DEFAULT_SETTINGS });
    await this.write({ ...DEFAULT_SETTINGS });
  }

  get(): Settings {
    return this.store.getState();
  }

  async update(changes: Partial<Omit<Settings, 'version'>>): Promise<void> {
    const { settings } = migrateSettings({ ...this.get(), ...changes });
    this.store.setState(settings);
    if (this.canPersist) {
      await this.write({ ...this.extra, ...settings });
    }
  }
}
