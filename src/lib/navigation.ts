import { router, type Href } from 'expo-router';

type State = { index?: number; routes: { name: string; key?: string; state?: State }[] };

const TABS = '(tabs)';

let readState: () => State | undefined = () => undefined;
let tabsUnopened = false;
let waiting: { page: string; go: () => void }[] = [];

export function pagesAboveTabs(state: State | undefined): number {
  if (!state) return 0;
  const index = state.index ?? state.routes.length - 1;
  const tabs = state.routes.findIndex((route) => route.name === TABS);
  if (tabs >= 0) return Math.max(0, index - tabs);
  return pagesAboveTabs(state.routes[index]?.state);
}

function openPages(state: State | undefined): string[] {
  return (state?.routes ?? []).flatMap((route) => [...openPages(route.state), ...(route.key ? [route.key] : [])]);
}

export function currentPage(): string | null {
  let state = readState();
  let page: string | null = null;
  while (state) {
    const route: State['routes'][number] | undefined = state.routes[state.index ?? state.routes.length - 1];
    page = route?.key ?? page;
    state = route?.name === TABS ? undefined : route?.state;
  }
  return page;
}

export function whenOnPage(page: string | null, go: () => void) {
  if (page === null || currentPage() === page) go();
  else if (openPages(readState()).includes(page)) waiting.push({ page, go });
}

export function watchPages(read: () => State | undefined) {
  readState = read;
  tabsUnopened = pagesAboveTabs(read()) > 0;
}

export function pagesChanged() {
  if (tabsUnopened && pagesAboveTabs(readState()) === 0) tabsUnopened = false;
  if (waiting.length === 0) return;
  const list = waiting;
  waiting = [];
  list.forEach(({ page, go }) => whenOnPage(page, go));
}

export function goBack(fallback: Href) {
  if (tabsUnopened && pagesAboveTabs(readState()) === 1) {
    router.dismissTo(fallback);
  } else if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
