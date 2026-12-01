import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Illustration } from '../../ui/illustrations';
import { ILLUSTRATIONS, TONE_BG, TONES, type Look } from '../../ui/look';

/** Picture (32 line drawings) and colour (6 pastels) as two radio groups. */
export function LookPicker({ look, setLook }: { look: Look; setLook: (look: Look) => void }) {
  const { t } = useTranslation();
  const nameId = useId();
  return (
    <>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-muted">
          {t('onboarding.pick.tile.picture')}
        </legend>
        <div className="grid grid-cols-6 gap-1.5" data-testid="picture-choices">
          {ILLUSTRATIONS.map((pic) => {
            const checked = look.illustration === pic;
            return (
              <label
                key={pic}
                title={t(`look.picture.${pic}`)}
                className={[
                  'flex aspect-square min-h-12 cursor-pointer items-center justify-center rounded-xl',
                  'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent',
                  checked ? `${TONE_BG[look.tone]} ring-2 ring-text` : 'bg-surface-2',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name={`${nameId}-pic`}
                  className="sr-only"
                  checked={checked}
                  aria-label={t(`look.picture.${pic}`)}
                  onChange={() => setLook({ ...look, illustration: pic })}
                />
                <Illustration name={pic} size={32} className="text-text" />
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-muted">
          {t('onboarding.pick.tile.color')}
        </legend>
        <div className="flex flex-wrap gap-2">
          {TONES.map((tone) => {
            const checked = look.tone === tone;
            return (
              <label
                key={tone}
                title={t(`look.tone.${tone}`)}
                className={[
                  'flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-border',
                  'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent',
                  TONE_BG[tone],
                  checked ? 'ring-2 ring-text ring-offset-2 ring-offset-surface' : '',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name={`${nameId}-tone`}
                  className="sr-only"
                  checked={checked}
                  aria-label={t(`look.tone.${tone}`)}
                  onChange={() => setLook({ ...look, tone })}
                />
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
