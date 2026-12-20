import { splitLinks } from '../links';

describe('splitLinks', () => {
  it('finds web links and keeps the rest as text', () => {
    expect(splitLinks('See https://example.com/brief?a=1, then call.')).toEqual([
      { text: 'See ', url: null },
      { text: 'https://example.com/brief?a=1', url: 'https://example.com/brief?a=1' },
      { text: ', then call.', url: null },
    ]);
  });

  it('adds https to links that start with www', () => {
    expect(splitLinks('(www.kitadesk.my)')).toEqual([
      { text: '(', url: null },
      { text: 'www.kitadesk.my', url: 'https://www.kitadesk.my' },
      { text: ')', url: null },
    ]);
  });

  it('leaves text without links alone', () => {
    expect(splitLinks('No links here, email me at a@b.com')).toEqual([{ text: 'No links here, email me at a@b.com', url: null }]);
    expect(splitLinks('')).toEqual([]);
  });

  it('ignores other kinds of links', () => {
    expect(splitLinks('javascript:alert(1) ftp://x')).toEqual([{ text: 'javascript:alert(1) ftp://x', url: null }]);
  });
});
