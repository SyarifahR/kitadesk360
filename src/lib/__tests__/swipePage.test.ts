import { pageAfterSwipe } from '../swipePage';

it('moves one page in the direction of the swipe, and stays inside the list', () => {
  expect(pageAfterSwipe(0, -120, 300, 3)).toBe(1);
  expect(pageAfterSwipe(1, 120, 300, 3)).toBe(0);
  expect(pageAfterSwipe(0, 120, 300, 3)).toBe(0);
  expect(pageAfterSwipe(2, -290, 300, 3)).toBe(2);
});

it('stays put after a tiny move, or before the width is known', () => {
  expect(pageAfterSwipe(1, -20, 300, 3)).toBe(1);
  expect(pageAfterSwipe(1, -200, 0, 3)).toBe(1);
});
