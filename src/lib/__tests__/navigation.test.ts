import { router } from 'expo-router';

import { currentPage, goBack, pagesAboveTabs, pagesChanged, watchPages, whenOnPage } from '../navigation';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: jest.fn(() => true) },
}));

const at = (...pages: string[]) => ({
  index: 0,
  routes: [{ name: '(app)', key: 'app', state: { index: pages.length, routes: [{ name: '(tabs)', key: 'tabs' }, ...pages.map((key) => ({ name: key, key }))] } }],
});

beforeEach(() => jest.clearAllMocks());

it('counts the pages open above the tabs', () => {
  expect(pagesAboveTabs(at('history', 'item'))).toBe(2);
  expect(pagesAboveTabs(at())).toBe(0);
  expect(pagesAboveTabs({ routes: [{ name: '(auth)', state: { routes: [{ name: 'sign-in' }] } }] })).toBe(0);
  expect(pagesAboveTabs(undefined)).toBe(0);
});

it('goes to the page it belongs to when the app was opened on a page', () => {
  let state = at('deal-form');
  watchPages(() => state);
  state = at('deal');
  pagesChanged();
  goBack('/sales');
  expect(router.dismissTo).toHaveBeenCalledWith('/sales');
  state = at('deal', 'client');
  goBack('/sales');
  expect(router.back).toHaveBeenCalledTimes(1);
});

it('goes back normally once the tabs were opened', () => {
  let state = at('history');
  watchPages(() => state);
  state = at();
  pagesChanged();
  state = at('item');
  pagesChanged();
  goBack('/items');
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(router.dismissTo).not.toHaveBeenCalled();
  jest.mocked(router.canGoBack).mockReturnValueOnce(false);
  goBack('/more');
  expect(router.replace).toHaveBeenCalledWith('/more');
});

it('moves on after a slow save only when the person is still on that page', () => {
  let state = at('form1');
  watchPages(() => state);
  const page = currentPage();
  expect(page).toBe('form1');
  const go = jest.fn();
  whenOnPage(page, go);
  expect(go).toHaveBeenCalledTimes(1);

  state = at('form2');
  whenOnPage(page, go);
  pagesChanged();
  expect(go).toHaveBeenCalledTimes(1);

  state = at('form1', 'item');
  whenOnPage(page, go);
  expect(go).toHaveBeenCalledTimes(1);
  state = at('form1');
  pagesChanged();
  pagesChanged();
  expect(go).toHaveBeenCalledTimes(2);
});
