import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';
import { getDb, initDatabase, repositories } from '../../data';
import i18n, { initI18n } from '../../i18n';
import { nameFontSize, type CardContent } from './card-layout';
import { CardView } from './CardView';
import { cardFileName } from './exportCard';

const base: CardContent = {
  template: 'classic',
  name: 'Cake',
  price: '$45.54',
  brand: {},
  watermark: true,
  labels: { ingredients: 'Ingredients', weight: 'Weight', watermark: 'made with Assayla' },
};

describe('CardView', () => {
  it.each(['classic', 'minimal', 'bold'] as const)(
    '%s: long names are shown in full, never cut',
    (template) => {
      const long =
        'Шоколадний торт «Прага» з вишнею, вершковим кремом і горіхами на замовлення до дня народження';
      render(<CardView content={{ ...base, template, name: long }} />);
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toHaveTextContent(long);
      expect(heading.style.overflowWrap).toBe('anywhere');
      expect(heading.style.fontSize).toBe(`${nameFontSize(long)}px`);
    },
  );

  it('photo: moved and zoomed from the frame; "whole photo" is not cut; blur fills gaps', () => {
    const url = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    const { rerender } = render(
      <CardView
        content={{ ...base, photoUrl: url, photoFrame: { fit: 'cover', x: 30, y: 70, zoom: 1.5 } }}
      />,
    );
    const filled = screen.getByTestId('card-photo').querySelectorAll('img');
    expect(filled).toHaveLength(2); // soft blurred background + the photo
    const img = screen.getByTestId('card-photo-img');
    expect(img.style.objectFit).toBe('cover');
    expect(img.style.transform).toBe('translate(-20%, 20%) scale(1.5)');

    rerender(
      <CardView
        content={{ ...base, photoUrl: url, photoFrame: { fit: 'contain', x: 50, y: 50, zoom: 1 } }}
      />,
    );
    expect(screen.getByTestId('card-photo-img').style.objectFit).toBe('contain');
    expect(screen.getByTestId('card-photo-img').style.transform).toBe('translate(0%, 0%) scale(1)');
  });

  it('photo with a calm backdrop: its colour fills the frame instead of the blur', () => {
    const url = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    render(
      <CardView
        content={{
          ...base,
          photoUrl: url,
          photoFrame: { fit: 'contain', x: 50, y: 50, zoom: 1, bg: '#f7f7f7' },
        }}
      />,
    );
    const box = screen.getByTestId('card-photo');
    expect(box.style.background).toBe('rgb(247, 247, 247)');
    expect(box.querySelectorAll('img')).toHaveLength(1);
  });

  it('shrinks the font for longer names', () => {
    expect(nameFontSize('Cake')).toBeGreaterThan(
      nameFontSize('A very long cake name for a birthday'),
    );
    expect(nameFontSize('x'.repeat(200))).toBe(16);
  });

  it('shows only what is switched on; watermark only on Free', () => {
    const { rerender } = render(
      <CardView
        content={{
          ...base,
          ingredients: 'flour, sugar',
          weight: '1.2 kg',
          brand: { name: 'Sweet Home', contact: '@sweet' },
        }}
      />,
    );
    expect(screen.getByTestId('card-price')).toHaveTextContent('$45.54');
    expect(screen.getByText('flour, sugar')).toBeInTheDocument();
    expect(screen.getByText('1.2 kg')).toBeInTheDocument();
    expect(screen.getByText('Sweet Home')).toBeInTheDocument();
    expect(screen.getByTestId('card-watermark')).toHaveTextContent('made with Assayla');

    rerender(<CardView content={{ ...base, price: undefined, watermark: false }} />);
    expect(screen.queryByTestId('card-price')).toBeNull();
    expect(screen.queryByTestId('card-watermark')).toBeNull();
  });

  it('file names keep Cyrillic and drop unsafe characters', () => {
    expect(cardFileName('Торт «Прага»/2', 'png')).toBe('Торт-«Прага»2.png');
    expect(cardFileName('   ', 'pdf')).toBe('assayla-card.pdf');
  });
});

describe('Card screen', () => {
  beforeEach(async () => {
    const db = getDb();
    await Promise.all([
      db.settings.clear(),
      db.recipes.clear(),
      db.ingredients.clear(),
      db.photos.clear(),
    ]);
    await initDatabase(db, 'uk-UA', 'uk');
    await repositories(db).settings.update({ onboardingDone: true, hourlyRate: '150' });
    initI18n('uk');
    await i18n.changeLanguage('uk');
  });

  it('uk: price, ingredients and brand on the card; options are saved with the product', async () => {
    const user = userEvent.setup();
    const db = getDb();
    const repo = repositories(db);
    const cake = await repo.recipes.createFromTemplate(
      'cake',
      'uk',
      (await db.settings.get('app'))!,
    );
    for (const ing of await repo.ingredients.list())
      await repo.ingredients.update(ing.id, { purchasePrice: '10' });
    await repo.recipes.update(cake.id, { currentPrice: '950' });

    window.location.hash = `#/p/${cake.id}/card`;
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Картка для клієнта' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('card-price')).toHaveTextContent('950,00'));
    expect(screen.getByTestId('card-watermark')).toHaveTextContent('зроблено в Assayla');

    await user.click(screen.getByRole('switch', { name: 'Склад' }));
    expect(await screen.findByText(/Борошно пшеничне, Цукор, Вершкове масло/)).toBeInTheDocument();
    await waitFor(async () =>
      expect((await db.recipes.get(cake.id))?.card?.showIngredients).toBe(true),
    );

    await user.click(screen.getByRole('radio', { name: 'Яскравий' }));
    await waitFor(async () => expect((await db.recipes.get(cake.id))?.card?.template).toBe('bold'));

    await user.click(screen.getByText('Ваш бренд'));
    const brand = screen.getByLabelText('Назва бренду чи ваше ім’я');
    await user.type(brand, 'Солодкий дім{Enter}');
    await waitFor(async () =>
      expect((await db.settings.get('app'))?.brand.name).toBe('Солодкий дім'),
    );
    expect(await screen.findAllByText('Солодкий дім')).not.toHaveLength(0);
  });
});
