import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImageIcon } from 'lucide-react';
import { Button, ErrorState, Spinner } from '@/components/ui';
import { SegmentedChoice } from '@/components/ui/SegmentedChoice';
import { type BodyView, useMessageBodyLogic } from './useMessageBodyLogic';

const VIEWS: readonly BodyView[] = ['html', 'text'];

/**
 * The mail's HTML in a sandboxed frame.
 *
 * No `allow-scripts`, so nothing in the mail runs. `allow-same-origin` is there only so this page
 * can read the document's height and size the frame to it: without scripts, the mail cannot use
 * that origin for anything. Links open in a new tab via the injected `<base target>`.
 */
function HtmlFrame({ srcDoc, title }: { readonly srcDoc: string; readonly title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(200);
  const observer = useRef<ResizeObserver | null>(null);

  const measure = useCallback(() => {
    const root = frame.current?.contentDocument?.documentElement;
    if (!root) return;
    setHeight(root.scrollHeight);
    observer.current?.disconnect();
    observer.current = new ResizeObserver(() => setHeight(root.scrollHeight));
    observer.current.observe(root);
  }, []);

  useEffect(() => () => observer.current?.disconnect(), []);

  return (
    <iframe
      ref={frame}
      title={title}
      srcDoc={srcDoc}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      onLoad={measure}
      style={{ height }}
      className="w-full border-0 bg-white"
    />
  );
}

/**
 * The full mail below the verdict, as it arrived.
 *
 * Falls back to the stored snippet for mail Hermes received before it kept bodies.
 */
export function MessageBody({
  messageId,
  snippet,
}: {
  readonly messageId: string;
  readonly snippet?: string;
}) {
  const { t } = useTranslation();
  const state = useMessageBodyLogic(messageId);

  if (state.isLoading) return <Spinner label={t('common.loading')} />;
  if (state.isError) {
    return (
      <ErrorState
        message={t('inbox.bodyError')}
        retryLabel={t('common.retry')}
        onRetry={() => void state.refetch()}
      />
    );
  }

  if (!state.hasBody) {
    return (
      <div className="flex flex-col gap-2">
        {snippet && (
          <div className="max-w-[62ch] font-sans text-[14.5px] leading-relaxed whitespace-pre-wrap text-ink-soft">
            {snippet}
          </div>
        )}
        <p className="text-[11px] text-ink-fainter">{t('inbox.bodyMissing')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {(state.hasBoth || (state.view === 'html' && !state.allowRemote)) && (
        <div className="flex flex-wrap items-end gap-3">
          {state.hasBoth && (
            <div className="w-48">
              <SegmentedChoice
                legend={t('inbox.bodyView')}
                name={`body-view-${messageId}`}
                options={VIEWS}
                value={state.view}
                onChange={state.setView}
                renderLabel={(view) => t(`inbox.bodyViews.${view}`)}
              />
            </div>
          )}
          {state.view === 'html' && !state.allowRemote && (
            <Button onClick={state.loadRemote} className="ml-auto" title={t('inbox.remoteHint')}>
              <ImageIcon size={12} aria-hidden />
              {t('inbox.loadRemote')}
            </Button>
          )}
        </div>
      )}

      {state.view === 'html' && state.srcDoc ? (
        <HtmlFrame srcDoc={state.srcDoc} title={t('inbox.bodyTitle')} />
      ) : (
        <div className="font-sans text-[14.5px] leading-relaxed break-words whitespace-pre-wrap text-ink-soft">
          {state.text}
        </div>
      )}
    </div>
  );
}
