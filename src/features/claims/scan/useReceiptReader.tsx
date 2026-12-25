import { useCallback, useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { ReaderError, toProgress, type ReadProgress, type ReceiptReader } from './reader.types';
import { READER_PAGE } from './readerPage';

const TIMEOUT_MS = 120_000;

type PageHandle = { injectJavaScript: (script: string) => void };

const Page = WebView as unknown as ComponentType<{
  ref?: Ref<PageHandle>;
  source: { html: string; baseUrl: string };
  originWhitelist: string[];
  onMessage: (event: WebViewMessageEvent) => void;
  onError: () => void;
  style: StyleProp<ViewStyle>;
}>;

type Job = {
  id: string;
  base64: string;
  onProgress: (progress: ReadProgress) => void;
  resolve: (text: string) => void;
  reject: (error: ReaderError) => void;
  timer: ReturnType<typeof setTimeout>;
};

export function useReceiptReader(): ReceiptReader {
  const view = useRef<PageHandle>(null);
  const job = useRef<Job | null>(null);
  const ready = useRef(false);
  const count = useRef(0);
  const [page, setPage] = useState(0);

  const finish = useCallback((done: (job: Job) => void) => {
    const current = job.current;
    if (!current) return;
    job.current = null;
    clearTimeout(current.timer);
    done(current);
  }, []);

  const fail = useCallback(
    (offline: boolean) => {
      ready.current = false;
      setPage(0);
      finish((j) => j.reject(new ReaderError(offline)));
    },
    [finish],
  );

  useEffect(() => () => finish((j) => j.reject(new ReaderError(false))), [finish]);

  const start = useCallback(() => {
    const current = job.current;
    if (current) view.current?.injectJavaScript(`window.readReceipt(${JSON.stringify(current.id)}, ${JSON.stringify(current.base64)}); true;`);
  }, []);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let message: Record<string, unknown>;
      try {
        message = JSON.parse(event.nativeEvent.data);
      } catch {
        return;
      }
      if (message.type === 'ready') {
        ready.current = true;
        start();
      } else if (message.type === 'unavailable') {
        fail(true);
      } else if (message.type === 'progress') {
        job.current?.onProgress(toProgress(message.status, message.progress));
      } else if (message.id === job.current?.id) {
        if (message.type === 'result') finish((j) => j.resolve(String(message.text ?? '')));
        else fail(message.online === false);
      }
    },
    [fail, finish, start],
  );

  const read = useCallback<ReceiptReader['read']>(
    (base64, onProgress) => {
      finish((j) => j.reject(new ReaderError(false)));
      count.current += 1;
      const id = String(count.current);
      onProgress({ stage: 'loading', value: 0 });
      return new Promise<string>((resolve, reject) => {
        job.current = { id, base64, onProgress, resolve, reject, timer: setTimeout(() => fail(true), TIMEOUT_MS) };
        if (ready.current) start();
        else setPage(count.current);
      });
    },
    [fail, finish, start],
  );

  const host = page ? (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.hidden}>
      <Page
        key={page}
        ref={view}
        source={{ html: READER_PAGE, baseUrl: 'https://localhost/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onError={() => fail(true)}
        style={styles.page}
      />
    </View>
  ) : null;

  return { host, read };
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  page: { flex: 1 },
});
