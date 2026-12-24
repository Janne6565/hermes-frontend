import { describe, expect, it } from 'vitest';
import { prepareHtml } from './useMessageBodyLogic';

describe('prepareHtml', () => {
  it('blocks remote content until it is allowed', () => {
    const blocked = prepareHtml('<img src="https://tracker.example/p.gif">', false);
    const policy = /content="([^"]*)"/.exec(blocked)?.[1] ?? '';
    expect(policy).toContain('img-src data: cid:;');
    expect(policy).not.toContain('https:');

    const allowed = prepareHtml('<img src="https://tracker.example/p.gif">', true);
    expect(allowed).toMatch(/img-src data: cid: https: http:/);
  });

  it('keeps the doctype first so the mail stays in standards mode', () => {
    const prepared = prepareHtml('<!DOCTYPE html><html><body>Hi</body></html>', false);
    expect(prepared.startsWith('<!DOCTYPE html><meta http-equiv="Content-Security-Policy"')).toBe(
      true,
    );
  });

  it('opens links in a new tab', () => {
    expect(prepareHtml('<a href="https://example.com">x</a>', false)).toContain(
      '<base target="_blank">',
    );
  });
});
