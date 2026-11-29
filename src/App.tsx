import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { Redirect, Route, Router, Switch, useLocation } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { useDb } from './app/hooks';
import { isOnboardingFinishedInSession } from './app/session';
import { QuickPrices } from './features/onboarding/QuickPrices';
import { TemplatePicker } from './features/onboarding/TemplatePicker';
import { Welcome } from './features/onboarding/Welcome';
import { YourTime } from './features/onboarding/YourTime';
import { IngredientsScreen } from './features/pantry/IngredientsScreen';
import { PriceUpdateFlow } from './features/pantry/PriceUpdateFlow';
import { HomeScreen } from './features/products/HomeScreen';
import { ProductScreen } from './features/products/ProductScreen';
import { ResultScreen } from './features/products/ResultScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { CardScreen } from './features/share/CardScreen';
import { PriceListScreen } from './features/share/PriceListScreen';
import { PaywallHost } from './features/paywall/PaywallHost';
import { ReminderScheduler } from './features/reminders/Reminders';
import { TabBar } from './ui/TabBar';
import { ToastHost } from './ui/ToastHost';

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  }, [location]);
  return null;
}

/** Evaluated at render time of the route (not of `Routes`), so the session flag is seen. */
function HomeGate({ onboardingDone }: { onboardingDone: boolean }) {
  if (!onboardingDone && !isOnboardingFinishedInSession())
    return <Redirect to="/welcome" replace />;
  return (
    <>
      <HomeScreen />
      <TabBar />
    </>
  );
}

function Routes() {
  const db = useDb();
  // `null` while loading, so we don't flash the wrong screen.
  const onboardingDone = useLiveQuery(
    async () => (await db.settings.get('app'))?.onboardingDone ?? false,
    [db],
    null,
  );
  if (onboardingDone === null) return null;

  return (
    <>
      <ScrollToTop />
      <Switch>
        <Route path="/welcome" component={Welcome} />
        <Route path="/start" component={TemplatePicker} />
        <Route path="/p/:id/prices">{(p) => <QuickPrices recipeId={p.id} />}</Route>
        <Route path="/p/:id/time">{(p) => <YourTime recipeId={p.id} />}</Route>
        <Route path="/p/:id/result">{(p) => <ResultScreen recipeId={p.id} />}</Route>
        <Route path="/p/:id/card">{(p) => <CardScreen recipeId={p.id} />}</Route>
        <Route path="/p/:id">{(p) => <ProductScreen key={p.id} recipeId={p.id} />}</Route>
        <Route path="/ingredients/update" component={PriceUpdateFlow} />
        <Route path="/pricelist" component={PriceListScreen} />
        <Route path="/ingredients">
          <IngredientsScreen />
          <TabBar />
        </Route>
        <Route path="/settings">
          <SettingsScreen />
          <TabBar />
        </Route>
        <Route path="/">
          <HomeGate onboardingDone={onboardingDone} />
        </Route>
        <Route>
          <Redirect to="/" replace />
        </Route>
      </Switch>
    </>
  );
}

/**
 * Hash routing works the same in the browser, on any static host and inside the Capacitor
 * WebView; the Android back button maps to history.back() (M8).
 */
export default function App() {
  return (
    <Router hook={useHashLocation}>
      <Routes />
      <PaywallHost />
      <ToastHost />
      <ReminderScheduler />
    </Router>
  );
}
