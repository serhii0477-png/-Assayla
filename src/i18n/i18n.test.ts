import { describe, expect, it } from 'vitest';
import i18n, { initI18n } from './index';
import { detectLanguage } from './detect';

describe('detectLanguage', () => {
  it('picks Ukrainian from region-specific tags', () => {
    expect(detectLanguage(['uk-UA'])).toBe('uk');
    expect(detectLanguage(['UK_ua'])).toBe('uk');
  });

  it('uses the first supported preference', () => {
    expect(detectLanguage(['fr-FR', 'uk', 'en'])).toBe('uk');
    expect(detectLanguage(['pl-PL', 'uk'])).toBe('pl');
    expect(detectLanguage(['de-AT'])).toBe('de');
    expect(detectLanguage(['es-419'])).toBe('es');
    expect(detectLanguage(['ru-RU'])).toBe('ru');
    expect(detectLanguage(['en-US', 'uk'])).toBe('en');
  });

  it('falls back to English', () => {
    expect(detectLanguage([])).toBe('en');
    expect(detectLanguage(['fr-FR', 'it'])).toBe('en');
  });
});

describe('plurals', () => {
  initI18n('uk');

  it('uses CLDR plural categories for Ukrainian', async () => {
    await i18n.changeLanguage('uk');
    expect(i18n.t('home.count', { count: 1 })).toBe('1 виріб');
    expect(i18n.t('home.count', { count: 3 })).toBe('3 вироби');
    expect(i18n.t('home.count', { count: 5 })).toBe('5 виробів');
    expect(i18n.t('home.count', { count: 21 })).toBe('21 виріб');
  });

  it('uses one/other for English', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('home.count', { count: 1 })).toBe('1 product');
    expect(i18n.t('home.count', { count: 2 })).toBe('2 products');
  });
});

describe('new languages', () => {
  initI18n('uk');

  it('uses CLDR plural categories for ru, pl, de, es', async () => {
    await i18n.changeLanguage('ru');
    expect(i18n.t('home.count', { count: 1 })).toBe('1 изделие');
    expect(i18n.t('home.count', { count: 3 })).toBe('3 изделия');
    expect(i18n.t('home.count', { count: 5 })).toBe('5 изделий');
    await i18n.changeLanguage('pl');
    expect(i18n.t('home.count', { count: 1 })).toBe('1 produkt');
    expect(i18n.t('home.count', { count: 3 })).toBe('3 produkty');
    expect(i18n.t('home.count', { count: 5 })).toBe('5 produktów');
    await i18n.changeLanguage('de');
    expect(i18n.t('home.count', { count: 2 })).toBe('2 Produkte');
    await i18n.changeLanguage('es');
    expect(i18n.t('home.count', { count: 1 })).toBe('1 producto');
    expect(i18n.t('home.count', { count: 4 })).toBe('4 productos');
  });

  it('never shows a double dot after a unit abbreviation', async () => {
    await i18n.changeLanguage('de');
    expect(i18n.t('result.perUnit', { count: 4, unit: i18n.t('units.pcs') })).toBe(
      'Die Zahlen gelten pro Stück. Eine Charge ergibt 4 Stk.',
    );
    await i18n.changeLanguage('uk');
    expect(i18n.t('result.perUnit', { count: 2, unit: i18n.t('units.tbsp') })).toMatch(
      /2 ст\. л\.$/,
    );
  });
});
