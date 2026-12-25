import { act, render } from '@testing-library/react-native';
import { useEffect, useImperativeHandle as mockHandle } from 'react';

import { type ReceiptReader } from '../reader.types';
import { useReceiptReader } from '../useReceiptReader';

type PageProps = { ref?: { current: unknown }; onMessage: (e: { nativeEvent: { data: string } }) => void; onError: () => void };
let mockPage: PageProps | null = null;
const mockInject = jest.fn();

jest.mock('react-native-webview', () => ({
  WebView: (props: PageProps) => {
    mockHandle(props.ref, () => ({ injectJavaScript: mockInject }));
    mockPage = props;
    return null;
  },
}));

let reader: ReceiptReader;
function Host() {
  const current = useReceiptReader();
  useEffect(() => {
    reader = current;
  });
  return <>{current.host}</>;
}

const say = (message: object) => act(async () => mockPage!.onMessage({ nativeEvent: { data: JSON.stringify(message) } }));


beforeEach(async () => {
  mockPage = null;
  mockInject.mockClear();
  await render(<Host />);
});

describe('receipt reader on phones', () => {
  it('loads its page only when needed, then returns the text', async () => {
    expect(mockPage).toBeNull();
    const progress = jest.fn();
    let result = '';
    await act(async () => {
      reader.read('photo', progress).then((text) => {
        result = text;
      });
    });
    expect(mockInject).not.toHaveBeenCalled();
    await say({ type: 'ready' });
    expect(mockInject).toHaveBeenCalledWith('window.readReceipt("1", "photo"); true;');
    await say({ type: 'progress', status: 'recognizing text', progress: 0.5 });
    expect(progress).toHaveBeenLastCalledWith({ stage: 'reading', value: 0.5 });
    await say({ type: 'result', id: '1', text: 'TOTAL 5.00' });
    expect(result).toBe('TOTAL 5.00');
  });

  it('says when there is no internet, and can try again', async () => {
    let offline: boolean | null = null;
    await act(async () => {
      reader.read('photo', jest.fn()).catch((e) => {
        offline = e.offline;
      });
    });
    await say({ type: 'unavailable' });
    expect(offline).toBe(true);
    mockPage = null;
    await act(async () => {
      reader.read('photo', jest.fn()).catch(() => undefined);
    });
    expect(mockPage).not.toBeNull();
  });
});
