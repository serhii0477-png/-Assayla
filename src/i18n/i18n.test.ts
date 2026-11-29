import { describe, expect, it } from 'vitest';
import i18n, { initI18n } from './index';
import { detectLanguage } from './detect';

describe('detectLanguage', () => {
  it('picks Ukrainian from region-specific tags', () => {
    expect(detectLanguage(['uk-UA'])).toBe('uk');
    expect(detectLanguage(['UK_ua'])).toBe('uk');
  });

  it('uses the first supported preference', () => {
    expect(detectLanguage(['pl-PL', 'uk', 'en'])).toBe('uk');
    expect(detectLanguage(['en-US', 'uk'])).toBe('en');
  });

  it('falls back to English', () => {
    expect(detectLanguage([])).toBe('en');
    expect(detectLanguage(['de-DE', 'pl'])).toBe('en');
  });
});

describe('plurals', () => {
  initI18n('uk');

  it('uses CLDR plural categories for Ukrainian', async () => {
    await i18n.changeLanguage('uk');
    expect(i18n.t('shell.home.productCount', { count: 1 })).toBe('1 виріб');
    expect(i18n.t('shell.home.productCount', { count: 3 })).toBe('3 вироби');
    expect(i18n.t('shell.home.productCount', { count: 5 })).toBe('5 виробів');
    expect(i18n.t('shell.home.productCount', { count: 21 })).toBe('21 виріб');
  });

  it('uses one/other for English', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('shell.home.productCount', { count: 1 })).toBe('1 product');
    expect(i18n.t('shell.home.productCount', { count: 2 })).toBe('2 products');
  });
});
