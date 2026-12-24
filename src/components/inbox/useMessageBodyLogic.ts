import { useMemo, useState } from 'react';
import { useMessageBody } from '@/api/queries';

export type BodyView = 'html' | 'text';

/**
 * Remote content stays blocked until asked for: an image in a mail is also a read receipt.
 * Inline styles and `data:`/`cid:` images still load, so most mail looks right without it.
 */
const CSP_BLOCKED =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data: cid:; font-src data:";
const CSP_REMOTE =
  "default-src 'none'; style-src 'unsafe-inline' https: http:; img-src data: cid: https: http:; font-src data: https: http:";

/**
 * Puts the CSP and a `_blank` link target at the top of the mail's own document.
 *
 * After a doctype if there is one, so the mail keeps its standards mode; otherwise first, where the
 * parser files the `<meta>` into an implied `<head>`.
 */
export function prepareHtml(html: string, allowRemote: boolean): string {
  const head = `<meta http-equiv="Content-Security-Policy" content="${allowRemote ? CSP_REMOTE : CSP_BLOCKED}"><base target="_blank">`;
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html);
  return doctype ? doctype[0] + head + html.slice(doctype[0].length) : head + html;
}

/** The reader pane's body: which view is showing and whether remote images may load. */
export function useMessageBodyLogic(messageId: string) {
  const body = useMessageBody(messageId);
  const [chosenView, setView] = useState<BodyView | undefined>();
  const [allowRemote, setAllowRemote] = useState(false);

  const html = body.data?.html;
  const text = body.data?.text;
  // HTML first, as Gmail shows it; text when that is all there is.
  const view: BodyView = chosenView ?? (html ? 'html' : 'text');
  const srcDoc = useMemo(
    () => (html ? prepareHtml(html, allowRemote) : undefined),
    [html, allowRemote],
  );

  return {
    isLoading: body.isLoading,
    isError: body.isError,
    refetch: body.refetch,
    hasBody: Boolean(html || text),
    hasBoth: Boolean(html && text),
    view,
    setView,
    text,
    srcDoc,
    allowRemote,
    loadRemote: () => setAllowRemote(true),
  };
}
