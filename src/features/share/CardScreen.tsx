import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, ImagePlus, Share2, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useAnalysis, useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { useIsPro, useProGate } from '../../app/pro';
import {
  ingredientDisplayName,
  type CardOptions,
  type IngredientRecord,
  type RecipeRecord,
  type SettingsRecord,
} from '../../data';
import { roundMoney } from '../../domain';
import { analytics } from '../../services/analytics';
import { resizeLogo, resizePhoto } from '../../services/images';
import { Accordion } from '../../ui/Accordion';
import { AutosaveText } from '../../ui/AutosaveFields';
import { productLook } from '../../ui/look';
import { customerPriceText, pricePerModes, type PricePer } from './price-text';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { Slider } from '../../ui/Slider';
import { Switch } from '../../ui/Switch';
import { showToast } from '../../ui/toast';
import {
  CARD_H,
  CARD_W,
  DEFAULT_PHOTO_FRAME,
  PHOTO_ZOOM_MAX,
  PHOTO_ZOOM_MIN,
  dragFrame,
  nudgeFrame,
  pinchFrame,
  roundFrame,
  zoomFrame,
  type CardContent,
  type FramePoint,
  type CardTemplate,
  type PhotoFrame,
} from './card-layout';
import { CardView, type PhotoEditHandlers } from './CardView';
import { cardFileName, renderCard, shareOrDownload, type CardFormat } from './exportCard';

const DEFAULT_OPTIONS: CardOptions = {
  template: 'classic',
  showPrice: true,
  showIngredients: false,
  showWeight: false,
};
const NO_INGREDIENTS: IngredientRecord[] = [];

/** Customer card (TZ §6, feature 7): preview, what to show, brand, PNG/PDF, Android share. */
export function CardScreen({ recipeId }: { recipeId: string }) {
  const db = useDb();
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [db, recipeId]);
  const settings = useSettings();
  if (!recipe || !settings) return <Screen>{null}</Screen>;
  return <CardEditor recipe={recipe} settings={settings} />;
}

/** Object URL for a stored photo Blob, revoked when it changes. */
function usePhotoUrl(recipeId: string): string | undefined {
  const db = useDb();
  const photo = useLiveQuery(() => db.photos.get(recipeId), [db, recipeId]);
  const url = useMemo(() => (photo ? URL.createObjectURL(photo.blob) : undefined), [photo]);
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return url;
}

function CardEditor({ recipe, settings }: { recipe: RecipeRecord; settings: SettingsRecord }) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const db = useDb();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const analysis = useAnalysis(recipe.id);
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db], NO_INGREDIENTS);
  const isPro = useIsPro();
  const gate = useProGate();
  const photoUrl = usePhotoUrl(recipe.id);
  const cardRef = useRef<HTMLDivElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<CardFormat>();

  const options: CardOptions = { ...DEFAULT_OPTIONS, ...recipe.card };
  const setOptions = (patch: Partial<CardOptions>) =>
    void repos.recipes.update(recipe.id, { card: { ...options, ...patch } });

  // Photo placement on the preview: one finger moves it any way, two fingers zoom (pinch/spread).
  // Saved when the last finger lifts; until the saved value comes back, the live one is shown.
  const savedFrame: PhotoFrame = options.photo ?? DEFAULT_PHOTO_FRAME;
  const [live, setLive] = useState<{ frame: PhotoFrame; base: PhotoFrame } | null>(null);
  const frame = live && live.base === savedFrame ? live.frame : savedFrame;
  const gesture = useRef<{
    fingers: Map<number, FramePoint>;
    box: DOMRect;
    frame: PhotoFrame;
    moved: boolean;
  } | null>(null);
  const photoEdit: PhotoEditHandlers | undefined = photoUrl
    ? {
        label: t('card.photo.area'),
        onPointerDown: (e) => {
          const box = e.currentTarget.getBoundingClientRect();
          gesture.current ??= { fingers: new Map(), box, frame, moved: false };
          const g = gesture.current;
          g.fingers.set(e.pointerId, { x: e.clientX - g.box.left, y: e.clientY - g.box.top });
          try {
            // Keep getting moves even if the finger slides off the photo.
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Some pointers can't be captured; moving still works inside the photo.
          }
        },
        onPointerMove: (e) => {
          const g = gesture.current;
          const prev = g?.fingers.get(e.pointerId);
          if (!g || !prev) return;
          const before = [...g.fingers.values()];
          const now = { x: e.clientX - g.box.left, y: e.clientY - g.box.top };
          g.fingers.set(e.pointerId, now);
          const after = [...g.fingers.values()];
          const [a0, b0] = before;
          const [a1, b1] = after;
          g.frame =
            a0 && b0 && a1 && b1
              ? pinchFrame(g.frame, [a0, b0], [a1, b1], g.box.width, g.box.height)
              : dragFrame(g.frame, now.x - prev.x, now.y - prev.y, g.box.width, g.box.height);
          g.moved = true;
          setLive({ frame: g.frame, base: savedFrame });
        },
        onPointerUp: (e) => {
          const g = gesture.current;
          if (!g) return;
          g.fingers.delete(e.pointerId);
          if (g.fingers.size > 0) return;
          if (g.moved) setOptions({ photo: roundFrame(g.frame) });
          gesture.current = null;
        },
        onKeyDown: (e) => {
          const next = nudgeFrame(frame, e.key);
          if (next) {
            e.preventDefault();
            setOptions({ photo: next });
          }
        },
      }
    : undefined;

  // Price on the card: the current price, otherwise the recommended one.
  const current = analysis?.ok ? analysis.current : undefined;
  const recommended =
    analysis?.ok && analysis.recommended.ok ? analysis.recommended.value.customerPrice : undefined;
  const rawPrice = current?.customerPrice ?? recommended;
  // A zero price (nothing priced yet) is never put on a customer card.
  const priceValue = rawPrice?.gt(0) ? roundMoney(rawPrice, settings.currency) : undefined;
  // Price per item, per kg or per portion (only offered when weight / portions are known).
  const modes = pricePerModes(recipe);
  const pricePer = options.pricePer && modes.includes(options.pricePer) ? options.pricePer : 'item';
  const priceText = priceValue
    ? customerPriceText(recipe, priceValue, pricePer, settings.currency, locale, t)
    : undefined;
  const priceIsDraft =
    recipe.currentPrice === undefined && analysis?.ok === true && !analysis.complete;

  const ingredientNames = recipe.lines
    .map((l) => {
      if (l.kind === 'custom') return undefined;
      if (l.kind === 'subrecipe') return undefined;
      const ing = ingredients.find((i) => i.id === l.refId);
      return ing ? ingredientDisplayName(ing, lang) : undefined;
    })
    .filter((n): n is string => !!n);

  const content: CardContent = {
    template: options.template,
    name: recipe.name,
    description: options.description,
    photoUrl,
    photoFrame: frame,
    illustration: productLook(recipe).illustration,
    price: options.showPrice ? priceText : undefined,
    ingredients:
      options.showIngredients && ingredientNames.length ? ingredientNames.join(', ') : undefined,
    weight: options.showWeight && options.weightText ? options.weightText : undefined,
    brand: {
      name: settings.brand.name,
      contact: settings.brand.contact,
      // Own logo is Pro (TZ §8); it stays stored if Pro lapses but isn't printed.
      logoUrl: isPro ? settings.brand.logo : undefined,
    },
    watermark: !isPro,
    labels: {
      ingredients: t('card.labels.ingredients'),
      weight: t('card.labels.weight'),
      watermark: t('card.labels.watermark'),
    },
  };

  async function exportAs(format: CardFormat) {
    if (!cardRef.current || busy) return;
    setBusy(format);
    try {
      const blob = await renderCard(cardRef.current, format);
      const result = await shareOrDownload(blob, cardFileName(recipe.name, format), recipe.name);
      if (result !== 'cancelled') analytics.track({ name: 'share_card_exported', format });
      if (result === 'downloaded') showToast({ message: t('card.saved') });
    } catch {
      showToast({ message: t('card.error') });
    } finally {
      setBusy(undefined);
    }
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    try {
      const { blob, edge } = await resizePhoto(file);
      await db.photos.put({ id: recipe.id, blob });
      // A new photo starts whole and centred, beside it the photo's own background colour.
      setOptions({ photo: { ...DEFAULT_PHOTO_FRAME, ...(edge ? { bg: edge } : {}) } });
    } catch {
      showToast({ message: t('card.photoError') });
    }
  }

  async function onLogo(file: File | undefined) {
    if (!file) return;
    try {
      const logo = await resizeLogo(file);
      await repos.settings.update({ brand: { ...settings.brand, logo } });
    } catch {
      showToast({ message: t('card.photoError') });
    }
  }

  // Preview scale: the card keeps its real size (360×450) and is scaled to the screen width.
  const [scale, setScale] = useState(1);
  const previewBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = previewBox.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setScale(Math.min(1, entry.contentRect.width / CARD_W));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <Screen
      title={t('card.title')}
      onBack={() => navigate(`/p/${recipe.id}`)}
      backLabel={recipe.name}
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => void exportAs('png')} disabled={!!busy}>
            <Share2 aria-hidden="true" size={20} />
            {busy === 'png' ? t('card.working') : t('card.sharePng')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => gate('card_pdf') && void exportAs('pdf')}
            disabled={!!busy}
          >
            <FileText aria-hidden="true" size={20} />
            {busy === 'pdf' ? t('card.working') : t('card.pdf')}
          </Button>
        </div>
      }
    >
      <div ref={previewBox} className="w-full">
        <div
          className="mx-auto overflow-hidden rounded-card shadow-md"
          style={{ width: CARD_W * scale, height: CARD_H * scale }}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: CARD_W }}>
            <CardView ref={cardRef} content={content} photoEdit={photoEdit} />
          </div>
        </div>
      </div>
      {!isPro ? (
        <button
          type="button"
          onClick={() => gate('card_no_mark')}
          className="min-h-12 self-start text-sm font-semibold text-accent"
        >
          {t('card.removeMark')}
        </button>
      ) : null}
      {priceIsDraft && options.showPrice ? (
        <p className="text-sm text-caution">{t('card.priceDraft')}</p>
      ) : null}

      <SegmentedControl<CardTemplate>
        label={t('card.template')}
        value={options.template}
        options={(['classic', 'minimal', 'bold'] as const).map((v) => ({
          value: v,
          label: t(`card.templates.${v}`),
        }))}
        onChange={(template) => setOptions({ template })}
      />

      <div className="flex flex-col gap-1 rounded-card border border-border bg-surface p-4">
        <h2 className="font-semibold">{t('card.show')}</h2>
        <Switch
          label={t('card.showPrice')}
          checked={options.showPrice}
          onChange={(v) => setOptions({ showPrice: v })}
        />
        {options.showPrice && modes.length > 1 ? (
          <div className="pb-2">
            <SegmentedControl<PricePer>
              label={t('card.pricePer.label')}
              value={pricePer}
              options={modes.map((v) => ({ value: v, label: t(`card.pricePer.${v}`) }))}
              onChange={(v) => setOptions({ pricePer: v })}
            />
          </div>
        ) : null}
        <Switch
          label={t('card.showIngredients')}
          checked={options.showIngredients}
          onChange={(v) => setOptions({ showIngredients: v })}
        />
        <Switch
          label={t('card.showWeight')}
          checked={options.showWeight}
          onChange={(v) => setOptions({ showWeight: v })}
        />
        {options.showWeight ? (
          <AutosaveText
            key={`w-${options.weightText ?? ''}`}
            label={t('card.weightText')}
            initial={options.weightText ?? ''}
            maxLength={60}
            onSave={(weightText) => setOptions({ weightText })}
          />
        ) : null}
        <AutosaveText
          key={`d-${options.description ?? ''}`}
          label={t('card.description')}
          initial={options.description ?? ''}
          maxLength={300}
          onSave={(description) => setOptions({ description })}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => photoInput.current?.click()}>
          <ImagePlus aria-hidden="true" size={20} />
          {photoUrl ? t('card.replacePhoto') : t('card.addPhoto')}
        </Button>
        {photoUrl ? (
          <Button variant="ghost" onClick={() => void db.photos.delete(recipe.id)}>
            <Trash2 aria-hidden="true" size={18} />
            {t('card.removePhoto')}
          </Button>
        ) : null}
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label={t('card.addPhoto')}
          onChange={(e) => void onPhoto(e.target.files?.[0])}
        />
      </div>

      {photoUrl ? (
        <div className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card">
          <SegmentedControl<PhotoFrame['fit']>
            label={t('card.photo.title')}
            value={frame.fit}
            options={[
              { value: 'contain', label: t('card.photo.contain') },
              { value: 'cover', label: t('card.photo.cover') },
            ]}
            onChange={(fit) => setOptions({ photo: { ...DEFAULT_PHOTO_FRAME, fit, bg: frame.bg } })}
          />
          <p className="text-sm text-muted">{t('card.photo.dragHint')}</p>
          <Slider
            label={t('card.photo.zoom')}
            value={Math.round(frame.zoom * 100)}
            min={PHOTO_ZOOM_MIN * 100}
            max={PHOTO_ZOOM_MAX * 100}
            step={10}
            valueText={`${Math.round(frame.zoom * 100)}%`}
            onChange={(v) => setOptions({ photo: roundFrame(zoomFrame(frame, v / 100)) })}
          />
          <Button
            variant="ghost"
            onClick={() =>
              setOptions({ photo: { ...DEFAULT_PHOTO_FRAME, fit: frame.fit, bg: frame.bg } })
            }
          >
            {t('card.photo.reset')}
          </Button>
        </div>
      ) : null}

      <Accordion title={t('card.brand.title')} summary={settings.brand.name}>
        <p className="text-sm text-muted">{t('card.brand.hint')}</p>
        <AutosaveText
          key={`bn-${settings.brand.name ?? ''}`}
          label={t('card.brand.name')}
          initial={settings.brand.name ?? ''}
          maxLength={100}
          onSave={(name) => void repos.settings.update({ brand: { ...settings.brand, name } })}
        />
        <AutosaveText
          key={`bc-${settings.brand.contact ?? ''}`}
          label={t('card.brand.contact')}
          initial={settings.brand.contact ?? ''}
          maxLength={200}
          onSave={(contact) =>
            void repos.settings.update({ brand: { ...settings.brand, contact } })
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          {settings.brand.logo ? (
            <img src={settings.brand.logo} alt="" className="h-12 w-12 rounded-full object-cover" />
          ) : null}
          <Button
            variant="secondary"
            onClick={() => gate('card_logo') && logoInput.current?.click()}
          >
            {settings.brand.logo ? t('card.brand.replaceLogo') : t('card.brand.addLogo')}
          </Button>
          {settings.brand.logo ? (
            <Button
              variant="ghost"
              onClick={() => {
                void repos.settings.update({
                  brand: { name: settings.brand.name, contact: settings.brand.contact },
                });
              }}
            >
              {t('card.brand.removeLogo')}
            </Button>
          ) : null}
          <input
            ref={logoInput}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-label={t('card.brand.addLogo')}
            onChange={(e) => void onLogo(e.target.files?.[0])}
          />
        </div>
      </Accordion>
    </Screen>
  );
}
