import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Language } from '../config';
import {
  analyzeRecipe,
  type AnalyzeOptions,
  type AnalyzeResult,
  type CalcContext,
} from '../domain';
import { getDb, loadCalcContext, repositories, type SettingsRecord } from '../data';
import { isLanguage } from '../i18n/detect';
import { formatLocale } from '../ui/format';

export function useDb() {
  return getDb();
}

export function useRepos() {
  const db = useDb();
  return useMemo(() => repositories(db), [db]);
}

export function useSettings(): SettingsRecord | undefined {
  const db = useDb();
  return useLiveQuery(() => db.settings.get('app'), [db]);
}

export function useLanguage(): Language {
  const { i18n } = useTranslation();
  return isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en';
}

/** Locale for Intl formatting, following the UI language. */
export function useLocale(): string {
  const lang = useLanguage();
  const settings = useSettings();
  return formatLocale(lang, settings?.locale);
}

/** Everything the engine needs, live: any data change recomputes the numbers. */
export function useCalcContext(): CalcContext | undefined {
  const db = useDb();
  return useLiveQuery(async () => {
    try {
      return await loadCalcContext(db);
    } catch {
      return undefined;
    }
  }, [db]);
}

/** The UI never calculates: it asks the engine (TZ §3). */
export function useAnalysis(
  recipeId: string | undefined,
  options: AnalyzeOptions = {},
): AnalyzeResult | undefined {
  const ctx = useCalcContext();
  const { customerPrice, channelId } = options;
  return useMemo(() => {
    if (!ctx || !recipeId || !ctx.recipes.has(recipeId)) return undefined;
    return analyzeRecipe(recipeId, ctx, { customerPrice, channelId });
  }, [ctx, recipeId, customerPrice, channelId]);
}
