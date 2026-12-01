import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'wouter';
import { useDb, useLanguage, useLocale, useRepos, useSettings } from '../../app/hooks';
import { ingredientDisplayName, type IngredientRecord, type RecipeRecord } from '../../data';
import { parseUserNumber } from '../../domain';
import { analytics } from '../../services/analytics';
import { Button } from '../../ui/Button';
import { currencySymbol } from '../../ui/format';
import { Screen } from '../../ui/Screen';
import { PackPriceFields, type PackPriceValue } from '../pantry/PackPriceFields';
import { AddLineSheet } from '../products/AddLineSheet';
import { IngredientsStep } from './IngredientsStep';
import { MakingBadge } from './MakingBadge';

/** Ingredient ids used by the product (lines + packaging), in order, without duplicates. */
function usedIngredientIds(recipe: Pick<RecipeRecord, 'lines' | 'packaging'>): string[] {
  const ids: string[] = [];
  for (const l of [...recipe.lines, ...recipe.packaging]) {
    if (l.kind === 'ingredient' && !ids.includes(l.refId)) ids.push(l.refId);
  }
  return ids;
}

/**
 * Step 3 (TZ §6). A product that starts empty first gets "What goes into it?".
 * Then one ingredient at a time — "Flour — how much is a pack?" — with the package
 * size prefilled. Only ingredients without a price are asked; skipping is allowed (the result is
 * then marked not final).
 */
export function QuickPrices({ recipeId }: { recipeId: string }) {
  const [, navigate] = useLocation();
  const db = useDb();
  const settings = useSettings();

  const queue = useLiveQuery(async () => {
    const recipe = await db.recipes.get(recipeId);
    if (!recipe) return [];
    const ings = await db.ingredients.bulkGet(usedIngredientIds(recipe));
    return ings
      .filter((i): i is IngredientRecord => !!i && i.purchasePrice === undefined)
      .map((i) => i.id);
  }, [db, recipeId]);
  const recipe = useLiveQuery(() => db.recipes.get(recipeId), [db, recipeId]);
  // Frozen at the first answer, so entering a price doesn't reshuffle the steps. Ingredients
  // added later without a price ("+ Add ingredient") join at the end.
  const [frozen, setFrozen] = useState<string[]>();
  const steps = useMemo(
    () => (frozen ? [...frozen, ...(queue ?? []).filter((id) => !frozen.includes(id))] : queue),
    [frozen, queue],
  );
  const [index, setIndex] = useState(0);
  const [adding, setAdding] = useState(false);
  // A product that starts empty first asks what goes into it (then prices, then time).
  const [askIngredients, setAskIngredients] = useState<boolean>();
  if (askIngredients === undefined && recipe) setAskIngredients(recipe.lines.length === 0);

  const currentId = steps?.[index];
  const ingredient = useLiveQuery(
    () => (currentId ? db.ingredients.get(currentId) : undefined),
    [db, currentId],
  );

  useEffect(() => {
    if (askIngredients === false && steps && steps.length === 0) {
      navigate(`/p/${recipeId}/time`, { replace: true });
    }
  }, [askIngredients, steps, navigate, recipeId]);

  function freeze() {
    if (!frozen && steps) setFrozen(steps);
  }

  function advance() {
    if (!steps) return;
    freeze();
    if (index + 1 < steps.length) setIndex(index + 1);
    else navigate(`/p/${recipeId}/time`);
  }

  if (askIngredients && recipe) {
    return <IngredientsStep recipe={recipe} onNext={() => setAskIngredients(false)} />;
  }
  if (
    askIngredients === undefined ||
    !steps ||
    !settings ||
    !ingredient ||
    ingredient.id !== currentId
  ) {
    return <Screen>{null}</Screen>;
  }
  return (
    <>
      <PriceStep
        key={ingredient.id}
        ingredient={ingredient}
        recipe={recipe}
        currency={settings.currency}
        step={index + 1}
        total={steps.length}
        onPriced={freeze}
        onDone={advance}
        onBack={() => (index > 0 ? setIndex(index - 1) : history.back())}
        onAdd={() => {
          freeze(); // the current step must not move when a line is inserted
          setAdding(true);
        }}
      />
      {recipe ? (
        <AddLineSheet
          recipe={recipe}
          target="lines"
          open={adding}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}

function PriceStep({
  ingredient,
  recipe,
  currency,
  step,
  total,
  onPriced,
  onDone,
  onBack,
  onAdd,
}: {
  ingredient: IngredientRecord;
  recipe: RecipeRecord | undefined;
  currency: string;
  step: number;
  total: number;
  onPriced: () => void;
  onDone: () => void;
  onBack: () => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const repos = useRepos();
  const lang = useLanguage();
  const locale = useLocale();
  const [value, setValue] = useState<PackPriceValue>({
    qty: ingredient.purchaseQty,
    unit: ingredient.purchaseUnit,
    price: ingredient.purchasePrice ?? '',
  });
  const [errors, setErrors] = useState<{ qty?: string; price?: string }>({});
  // Blocks double taps while saving, so a price never lands on the next item.
  const [busy, setBusy] = useState(false);

  async function next() {
    if (busy) return;
    if (value.price.trim() === '') {
      onDone(); // treated as "skip"
      return;
    }
    const price = parseUserNumber(value.price);
    const qty = parseUserNumber(value.qty);
    const nextErrors: typeof errors = {};
    if (!price || price.lt(0)) nextErrors.price = t('errors.number');
    if (!qty || qty.lte(0)) nextErrors.qty = t('errors.positive');
    setErrors(nextErrors);
    if (nextErrors.price || nextErrors.qty || !price || !qty) return;
    setBusy(true);
    onPriced();
    try {
      await repos.ingredients.update(ingredient.id, {
        purchasePrice: price.toString(),
        purchaseQty: qty.toString(),
        purchaseUnit: value.unit,
      });
      analytics.track({ name: 'ingredient_price_updated' });
      onDone();
    } finally {
      setBusy(false);
    }
  }

  const name = ingredientDisplayName(ingredient, lang);
  return (
    <Screen
      eyebrow={t('onboarding.prices.progress', { current: step, total })}
      title={t('onboarding.prices.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      footer={
        <>
          <Button block onClick={() => void next()} disabled={busy}>
            {t('common.next')}
          </Button>
          <Button block variant="ghost" onClick={onDone} disabled={busy}>
            {t('common.skip')}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        {recipe ? <MakingBadge recipe={recipe} /> : null}
        <h2 className="text-xl font-bold">{t('onboarding.prices.question', { name })}</h2>
        <PackPriceFields
          value={value}
          onChange={setValue}
          currencySymbol={currencySymbol(currency, locale)}
          errors={errors}
          autoFocusPrice
        />
        <p className="text-sm text-muted">{t('onboarding.prices.skipHint')}</p>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
      <div className="mt-2 flex flex-col items-start gap-1 rounded-card bg-surface p-4 shadow-card">
        <p className="text-sm text-muted">{t('onboarding.prices.addHint')}</p>
        <button
          type="button"
          onClick={onAdd}
          disabled={busy}
          className="-ml-2 flex min-h-12 items-center gap-2 rounded-full px-2 font-bold text-accent"
        >
          <Plus aria-hidden="true" size={20} strokeWidth={2.5} />
          {t('editor.addIngredient')}
        </button>
      </div>
    </Screen>
  );
}
