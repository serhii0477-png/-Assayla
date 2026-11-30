import { useLiveQuery } from 'dexie-react-hooks';
import { Lightbulb, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useCalcContext,
  useDb,
  useLanguage,
  useLocale,
  useRepos,
  useSettings,
} from '../../app/hooks';
import {
  ingredientDisplayName,
  newId,
  type ChannelRecord,
  type RecipeLineRecord,
  type RecipeRecord,
} from '../../data';
import {
  dec,
  parseUserNumber,
  hiddenCosts,
  whatIf,
  type Dec,
  type LineCost,
  type RecipeAnalysis,
} from '../../domain';
import { Accordion } from '../../ui/Accordion';
import { AutosaveNumber, AutosaveText } from '../../ui/AutosaveFields';
import { Button } from '../../ui/Button';
import { currencySymbol, formatMoney, formatPercent, formatQty } from '../../ui/format';
import { NumberField } from '../../ui/NumberField';
import { Sheet } from '../../ui/Sheet';
import { Slider } from '../../ui/Slider';
import { StatusChip } from '../../ui/StatusChip';
import { Switch } from '../../ui/Switch';
import { showToast } from '../../ui/toast';
import { AddLineSheet, type LineTarget } from './AddLineSheet';
import { PortionFields } from './PortionFields';
import { ChannelCompareSheet } from './ChannelCompareSheet';
import { LineEditSheet } from './LineEditSheet';
import { SubrecipeSheet } from './SubrecipeSheet';
import { SuggestSheet } from './SuggestSheet';
import { useProGate } from '../../app/pro';

const DELIVERY_LINE_ID = 'delivery';

function useMoney() {
  const settings = useSettings();
  const locale = useLocale();
  return (v: Dec) => (settings ? formatMoney(v, settings.currency, locale) : '');
}

// ─── Lines (ingredients, packaging) ─────────────────────────────────────────

export function LinesSection({
  recipe,
  analysis,
  target,
  open,
}: {
  recipe: RecipeRecord;
  analysis: RecipeAnalysis;
  target: LineTarget;
  open?: boolean;
}) {
  const { t } = useTranslation();
  const db = useDb();
  const lang = useLanguage();
  const locale = useLocale();
  const money = useMoney();
  const repos = useRepos();
  const ingredients = useLiveQuery(() => db.ingredients.toArray(), [db]) ?? [];
  const [adding, setAdding] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const gate = useProGate();
  const recipes = useLiveQuery(() => db.recipes.toArray(), [db]) ?? [];
  const [editingId, setEditingId] = useState<string>();

  const list: RecipeLineRecord[] = target === 'lines' ? recipe.lines : recipe.packaging;
  const costs: LineCost[] =
    target === 'lines' ? analysis.cost.lineCosts : analysis.cost.packagingCosts;
  const costOf = (id: string) => costs.find((c) => c.lineId === id);
  const total = target === 'lines' ? analysis.cost.ingredientsCost : analysis.cost.packagingPerUnit;
  const editing = list.find((l) => l.id === editingId);

  return (
    <Accordion
      id={`section-${target}`}
      title={target === 'lines' ? t('editor.sections.lines') : t('editor.sections.packaging')}
      summary={money(total)}
      defaultOpen={open ?? false}
    >
      {target === 'packaging' ? (
        <p className="text-sm text-muted">{t('editor.packagingHint')}</p>
      ) : null}
      {list.length === 0 ? (
        <p className="text-muted">{t('editor.emptyLines')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {list.map((line) => {
            const c = costOf(line.id);
            const ing =
              line.kind !== 'custom' ? ingredients.find((i) => i.id === line.refId) : undefined;
            const sub =
              line.kind === 'subrecipe' ? recipes.find((r) => r.id === line.refId) : undefined;
            const name =
              line.kind === 'custom'
                ? line.label
                : line.kind === 'subrecipe'
                  ? sub
                    ? t('editor.sub.lineName', { name: sub.name })
                    : t('editor.line.missing')
                  : ing
                    ? ingredientDisplayName(ing, lang)
                    : t('editor.line.missing');
            return (
              <li key={line.id}>
                <button
                  type="button"
                  onClick={() => setEditingId(line.id)}
                  className="flex min-h-12 w-full items-center gap-3 py-2 text-left"
                >
                  <span className="flex-1 break-words">
                    {line.kind !== 'custom' ? (
                      <span className="text-muted tabular-nums">
                        {formatQty(dec(line.qty), locale)} {t(`units.${line.unit}`)}{' '}
                      </span>
                    ) : null}
                    {name}
                  </span>
                  <span
                    className={[
                      'shrink-0 text-sm tabular-nums',
                      c?.cost ? '' : 'text-caution',
                    ].join(' ')}
                  >
                    {c?.ignored ? '—' : c?.cost ? money(c.cost) : t('editor.line.noPrice')}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" size={18} />
          {target === 'lines' ? t('editor.addIngredient') : t('editor.addPackaging')}
        </Button>
        <Button variant="ghost" onClick={() => setSuggestOpen(true)}>
          <Lightbulb aria-hidden="true" size={18} />
          {target === 'lines' ? t('editor.suggest.open') : t('editor.suggest.openPackaging')}
        </Button>
        <Button variant="ghost" onClick={() => setCustomOpen(true)}>
          {t('editor.addCustom')}
        </Button>
        {target === 'lines' ? (
          <Button variant="ghost" onClick={() => gate('subrecipes') && setSubOpen(true)}>
            {t('editor.sub.add')}
          </Button>
        ) : null}
      </div>
      {target === 'lines' ? (
        <SubrecipeSheet recipe={recipe} open={subOpen} onClose={() => setSubOpen(false)} />
      ) : null}

      {suggestOpen ? (
        <SuggestSheet recipe={recipe} target={target} open onClose={() => setSuggestOpen(false)} />
      ) : null}
      <AddLineSheet
        recipe={recipe}
        target={target}
        open={adding}
        onClose={() => setAdding(false)}
      />
      <LineEditSheet
        recipe={recipe}
        target={target}
        line={editing}
        onClose={() => setEditingId(undefined)}
      />
      <CustomLineSheet
        open={customOpen}
        perUnit={target === 'packaging'}
        onClose={() => setCustomOpen(false)}
        onAdd={(label, cost) => {
          const line = { id: newId(), kind: 'custom' as const, label, cost };
          void (target === 'lines'
            ? repos.recipes.update(recipe.id, { lines: [...recipe.lines, line] })
            : repos.recipes.update(recipe.id, { packaging: [...recipe.packaging, line] }));
          setCustomOpen(false);
        }}
      />
    </Accordion>
  );
}

function CustomLineSheet({
  open,
  perUnit,
  onClose,
  onAdd,
}: {
  open: boolean;
  perUnit: boolean;
  onClose: () => void;
  onAdd: (label: string, cost: string) => void;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const locale = useLocale();
  const [label, setLabel] = useState('');
  const [cost, setCost] = useState('');
  const [error, setError] = useState<string>();
  if (!settings) return null;
  return (
    <Sheet
      open={open}
      title={t('editor.addCustom')}
      onClose={onClose}
      closeLabel={t('common.cancel')}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const value = parseUserNumber(cost);
          if (!label.trim() || !value || value.lt(0)) {
            setError(t('errors.number'));
            return;
          }
          onAdd(label.trim(), value.toString());
          setLabel('');
          setCost('');
          setError(undefined);
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted">{t('editor.custom.label')}</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('editor.custom.placeholder')}
            className="min-h-12 rounded-xl border border-border bg-surface px-3 text-base"
          />
        </label>
        <NumberField
          label={perUnit ? t('editor.custom.costPerUnit') : t('editor.custom.costPerBatch')}
          value={cost}
          onChange={setCost}
          suffix={currencySymbol(settings.currency, locale)}
          error={error}
        />
        <Button type="submit" block>
          {t('editor.add.submit')}
        </Button>
      </form>
    </Sheet>
  );
}

// ─── Labour & time ──────────────────────────────────────────────────────────

export function TimeSection({
  recipe,
  analysis,
}: {
  recipe: RecipeRecord;
  analysis: RecipeAnalysis;
}) {
  const { t } = useTranslation();
  const repos = useRepos();
  const settings = useSettings();
  const locale = useLocale();
  const money = useMoney();
  if (!settings) return null;
  const symbol = currencySymbol(settings.currency, locale);
  const update = (patch: Partial<RecipeRecord>) => void repos.recipes.update(recipe.id, patch);
  return (
    <Accordion title={t('editor.sections.time')} summary={money(analysis.cost.laborCost)}>
      <AutosaveText
        key={`name-${recipe.name}`}
        label={t('editor.time.name')}
        initial={recipe.name}
        onSave={(name) => update({ name })}
      />
      <AutosaveNumber
        key={`yield-${recipe.yieldQty}`}
        label={t('editor.time.yield')}
        hint={t('editor.time.yieldHint')}
        initial={recipe.yieldQty}
        suffix={t(`units.${recipe.yieldUnit}`)}
        min={0.001}
        onSave={(v) => v && update({ yieldQty: v.toString() })}
      />
      <PortionFields recipe={recipe} />
      <AutosaveNumber
        key={`min-${recipe.activeMinutes}`}
        label={t('onboarding.time.minutes')}
        initial={recipe.activeMinutes}
        suffix={t('units.min')}
        onSave={(v) => v && update({ activeMinutes: v.toString() })}
      />
      <AutosaveNumber
        key={`hidden-${recipe.hiddenTimePct}`}
        label={t('settings.profile.hiddenTime')}
        hint={t('settings.profile.hiddenTimeHint')}
        initial={String(recipe.hiddenTimePct)}
        suffix="%"
        max={500}
        onSave={(v) => v && update({ hiddenTimePct: v.toNumber() })}
      />
      <AutosaveNumber
        key={`rate-${recipe.hourlyRate ?? ''}`}
        label={t('editor.time.rate')}
        hint={t('editor.time.rateHint', {
          rate: formatMoney(dec(settings.hourlyRate), settings.currency, locale),
        })}
        initial={recipe.hourlyRate ?? ''}
        placeholder={settings.hourlyRate}
        allowEmpty
        suffix={`${symbol} / ${t('units.hour')}`}
        onSave={(v) => update({ hourlyRate: v?.toString() })}
      />
    </Accordion>
  );
}

// ─── Costs + "What did you forget?" (TZ §7 feature 3) ───────────────────────

export function CostsSection({
  recipe,
  analysis,
  onOpenSection,
}: {
  recipe: RecipeRecord;
  analysis: RecipeAnalysis;
  onOpenSection: (id: string) => void;
}) {
  const { t } = useTranslation();
  const repos = useRepos();
  const settings = useSettings();
  const locale = useLocale();
  const money = useMoney();
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  if (!settings) return null;
  const symbol = currencySymbol(settings.currency, locale);
  const update = (patch: Partial<RecipeRecord>) => void repos.recipes.update(recipe.id, patch);
  const hidden = hiddenCosts(analysis.cost);
  const delivery = recipe.packaging.find((l) => l.id === DELIVERY_LINE_ID);
  const otherPackaging = recipe.packaging.filter((l) => l.id !== DELIVERY_LINE_ID);

  const utilitiesOn = dec(recipe.utilitiesPerBatch).gt(0) || !!revealed.utilities;
  const lossesOn = recipe.overheadPct > 0 || !!revealed.losses;

  return (
    <Accordion
      id="section-costs"
      title={t('editor.sections.costs')}
      summary={t('editor.costs.hiddenShort', { value: formatPercent(hidden.share, locale) })}
    >
      <p className="rounded-card bg-accent-soft p-3 font-semibold" data-testid="hidden-share">
        {t('editor.costs.hiddenShare', {
          value: formatPercent(hidden.share, locale),
          sum: money(hidden.total),
        })}
      </p>
      <h3 className="font-semibold">{t('editor.costs.checklist')}</h3>

      <Switch
        label={t('editor.costs.packaging')}
        checked={otherPackaging.length > 0}
        onChange={(on) => {
          if (on) onOpenSection('section-packaging');
          else {
            const before = recipe.packaging;
            update({ packaging: delivery ? [delivery] : [] });
            showToast({
              message: t('editor.costs.packagingRemoved'),
              actionLabel: t('common.undo'),
              onAction: () => update({ packaging: before }),
            });
          }
        }}
        description={t('editor.costs.packagingHint')}
      />

      <Switch
        label={t('editor.costs.utilities')}
        checked={utilitiesOn}
        onChange={(on) => {
          setRevealed({ ...revealed, utilities: on });
          if (!on) update({ utilitiesPerBatch: '0' });
          else if (dec(settings.defaultUtilitiesPerBatch).gt(0))
            update({ utilitiesPerBatch: settings.defaultUtilitiesPerBatch });
        }}
      />
      {utilitiesOn ? (
        <AutosaveNumber
          key={`util-${recipe.utilitiesPerBatch}`}
          label={t('editor.costs.utilitiesField')}
          hint={t('editor.costs.utilitiesHint')}
          initial={recipe.utilitiesPerBatch === '0' ? '' : recipe.utilitiesPerBatch}
          suffix={symbol}
          onSave={(v) => v && update({ utilitiesPerBatch: v.toString() })}
        />
      ) : null}

      <Switch
        label={t('editor.costs.delivery')}
        checked={!!delivery}
        onChange={(on) => {
          if (on)
            update({
              packaging: [
                ...recipe.packaging,
                {
                  id: DELIVERY_LINE_ID,
                  kind: 'custom',
                  label: t('editor.costs.delivery'),
                  cost: '0',
                },
              ],
            });
          else update({ packaging: otherPackaging });
        }}
      />
      {delivery && delivery.kind === 'custom' ? (
        <AutosaveNumber
          key={`delivery-${delivery.cost}`}
          label={t('editor.costs.deliveryField')}
          initial={delivery.cost === '0' ? '' : delivery.cost}
          suffix={symbol}
          onSave={(v) =>
            v &&
            update({
              packaging: recipe.packaging.map((l) =>
                l.id === DELIVERY_LINE_ID && l.kind === 'custom' ? { ...l, cost: v.toString() } : l,
              ),
            })
          }
        />
      ) : null}

      <Switch
        label={t('editor.costs.fees')}
        checked={!!recipe.channelId}
        onChange={(on) => {
          if (on) onOpenSection('section-channel');
          else update({ channelId: undefined });
        }}
        description={t('editor.costs.feesHint')}
      />

      <Switch
        label={t('editor.costs.losses')}
        checked={lossesOn}
        onChange={(on) => {
          setRevealed({ ...revealed, losses: on });
          if (!on) update({ overheadPct: 0 });
        }}
      />
      {lossesOn ? (
        <AutosaveNumber
          key={`over-${recipe.overheadPct}`}
          label={t('editor.costs.lossesField')}
          hint={t('editor.costs.lossesHint')}
          initial={recipe.overheadPct === 0 ? '' : String(recipe.overheadPct)}
          suffix="%"
          max={500}
          onSave={(v) => v && update({ overheadPct: v.toNumber() })}
        />
      ) : null}

      <Switch
        label={t('editor.costs.hiddenTime', { pct: settings.defaultHiddenTimePct || 15 })}
        checked={recipe.hiddenTimePct > 0}
        onChange={(on) => update({ hiddenTimePct: on ? settings.defaultHiddenTimePct || 15 : 0 })}
        description={t('editor.costs.hiddenTimeHint')}
      />
    </Accordion>
  );
}

// ─── Sales channel ──────────────────────────────────────────────────────────

export function ChannelSection({ recipe }: { recipe: RecipeRecord }) {
  const { t } = useTranslation();
  const db = useDb();
  const repos = useRepos();
  const settings = useSettings();
  const locale = useLocale();
  const channels = useLiveQuery(() => repos.channels.list(), [db]) ?? [];
  const gate = useProGate();
  const [compare, setCompare] = useState(false);
  const [editing, setEditing] = useState<ChannelRecord>();
  if (!settings) return null;
  const name = (c: ChannelRecord) => (c.presetKey ? t(`channels.preset.${c.presetKey}`) : c.name);
  const current = channels.find((c) => c.id === recipe.channelId);
  const fee = (c: ChannelRecord) =>
    t('editor.channel.fee', {
      pct: c.feePct,
      fixed: formatMoney(dec(c.feeFixed), settings.currency, locale),
    });

  return (
    <Accordion
      id="section-channel"
      title={t('editor.sections.channel')}
      summary={current ? name(current) : t('editor.channel.none')}
    >
      <p className="text-sm text-muted">{t('editor.channel.hint')}</p>
      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">{t('editor.sections.channel')}</legend>
        <label className="flex min-h-12 items-center gap-3">
          <input
            type="radio"
            name={`channel-${recipe.id}`}
            checked={!recipe.channelId}
            onChange={() => void repos.recipes.update(recipe.id, { channelId: undefined })}
            className="h-5 w-5 accent-[var(--accent)]"
          />
          <span className="flex-1">{t('editor.channel.none')}</span>
        </label>
        {channels.map((c) => (
          <div key={c.id} className="flex min-h-12 items-center gap-3">
            <label className="flex min-h-12 flex-1 items-center gap-3">
              <input
                type="radio"
                name={`channel-${recipe.id}`}
                checked={recipe.channelId === c.id}
                onChange={() => void repos.recipes.update(recipe.id, { channelId: c.id })}
                className="h-5 w-5 accent-[var(--accent)]"
              />
              <span className="flex-1">
                {name(c)}
                <span className="block text-sm text-muted">{fee(c)}</span>
              </span>
            </label>
            <button
              type="button"
              className="min-h-12 px-2 font-semibold text-accent"
              onClick={() => setEditing(c)}
            >
              {t('editor.channel.editFees')}
            </button>
          </div>
        ))}
      </fieldset>
      <Button
        variant="ghost"
        className="self-start"
        onClick={() => gate('channel_compare') && setCompare(true)}
      >
        {t('editor.channel.compare')}
      </Button>
      <ChannelCompareSheet recipe={recipe} open={compare} onClose={() => setCompare(false)} />
      <Sheet
        open={!!editing}
        title={editing ? name(editing) : ''}
        onClose={() => setEditing(undefined)}
        closeLabel={t('common.done')}
      >
        {editing ? (
          <>
            <AutosaveNumber
              key={`pct-${editing.id}`}
              label={t('editor.channel.feePct')}
              hint={t('editor.channel.feePctHint')}
              initial={String(editing.feePct)}
              suffix="%"
              max={95}
              onSave={(v) => v && void repos.channels.update(editing.id, { feePct: v.toNumber() })}
            />
            <AutosaveNumber
              key={`fix-${editing.id}`}
              label={t('editor.channel.feeFixed')}
              hint={t('editor.channel.feeFixedHint')}
              initial={editing.feeFixed}
              suffix={currencySymbol(settings.currency, locale)}
              onSave={(v) =>
                v && void repos.channels.update(editing.id, { feeFixed: v.toString() })
              }
            />
          </>
        ) : null}
      </Sheet>
    </Accordion>
  );
}

// ─── What if? (TZ §7 feature 5) ─────────────────────────────────────────────

export function WhatIfSection({ recipe }: { recipe: RecipeRecord }) {
  const { t } = useTranslation();
  const ctx = useCalcContext();
  const locale = useLocale();
  const money = useMoney();
  const [discount, setDiscount] = useState(0);
  const [prices, setPrices] = useState(0);
  const [batch, setBatch] = useState(1);

  const result = useMemo(
    () =>
      ctx
        ? whatIf(recipe.id, ctx, {
            discountPct: discount,
            ingredientPricePct: prices,
            batchFactor: batch,
          })
        : undefined,
    [ctx, recipe.id, discount, prices, batch],
  );

  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  const rows = result
    ? [
        {
          key: 'price',
          label: t('editor.whatIf.price'),
          base: money(result.base.evaluation.customerPrice),
          now: money(result.scenario.evaluation.customerPrice),
        },
        {
          key: 'profit',
          label: t('editor.whatIf.profit'),
          base: money(result.base.evaluation.profit),
          now: money(result.scenario.evaluation.profit),
        },
        {
          key: 'margin',
          label: t('editor.whatIf.margin'),
          base: result.base.evaluation.margin
            ? formatPercent(result.base.evaluation.margin, locale)
            : '—',
          now: result.scenario.evaluation.margin
            ? formatPercent(result.scenario.evaluation.margin, locale)
            : '—',
        },
        {
          key: 'hour',
          label: t('editor.whatIf.hourly'),
          base: result.base.evaluation.hourlyPay ? money(result.base.evaluation.hourlyPay) : '—',
          now: result.scenario.evaluation.hourlyPay
            ? money(result.scenario.evaluation.hourlyPay)
            : '—',
        },
        {
          key: 'batch',
          label: t('editor.whatIf.batchProfit'),
          base: money(result.base.batchProfit),
          now: money(result.scenario.batchProfit),
        },
      ]
    : [];

  return (
    <Accordion title={t('editor.sections.whatIf')}>
      <p className="text-sm text-muted">{t('editor.whatIf.hint')}</p>
      <Slider
        label={t('editor.whatIf.discount')}
        value={discount}
        min={0}
        max={30}
        step={1}
        onChange={setDiscount}
        valueText={`−${discount}%`}
      />
      <Slider
        label={t('editor.whatIf.ingredientPrices')}
        value={prices}
        min={-20}
        max={20}
        step={1}
        onChange={setPrices}
        valueText={`${sign(prices)}%`}
      />
      <Slider
        label={t('editor.whatIf.batch')}
        value={batch}
        min={0.5}
        max={5}
        step={0.5}
        onChange={setBatch}
        valueText={`× ${batch.toLocaleString(locale)}`}
      />
      {result ? (
        <table className="w-full text-sm tabular-nums" data-testid="what-if">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-medium" />
              <th className="py-1 text-right font-medium">{t('editor.whatIf.now')}</th>
              <th className="py-1 text-right font-medium">{t('editor.whatIf.then')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-border">
                <th scope="row" className="py-2 text-left font-normal">
                  {r.label}
                </th>
                <td className="py-2 text-right text-muted">{r.base}</td>
                <td className="py-2 text-right font-semibold">{r.now}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-muted">{t('editor.whatIf.noPrice')}</p>
      )}
      {result ? (
        <div className="flex items-center gap-2">
          <StatusChip status={result.scenario.evaluation.status} />
        </div>
      ) : null}
      {discount || prices || batch !== 1 ? (
        <Button
          variant="ghost"
          onClick={() => {
            setDiscount(0);
            setPrices(0);
            setBatch(1);
          }}
        >
          {t('editor.whatIf.reset')}
        </Button>
      ) : null}
    </Accordion>
  );
}
