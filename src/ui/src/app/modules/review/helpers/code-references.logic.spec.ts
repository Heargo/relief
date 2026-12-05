import { describe, expect, it } from 'vitest';

import { clickedReference, linkReferences } from './code-references.logic';

const TOTAL = 'pkg:@acme/api/billing::file:apps/api/billing/invoice.ts::sym:computeTotal';
const link = (text: string, id = TOTAL) =>
  `<a class="code-ref" data-testid="code-ref" data-target="${id}">${text}</a>`;

describe('linkReferences', () => {
  it('wraps the identifier of a plain line', () => {
    expect(
      linkReferences('  return computeTotal(x);', [{ column: 9, length: 12, target: TOTAL }]),
    ).toBe(`  return ${link('computeTotal')}(x);`);
  });

  it('leaves the line as it is without reference', () => {
    const html = '<span class="hljs-keyword">return</span> x;';
    expect(linkReferences(html, [])).toBe(html);
  });

  it('puts the link inside the highlight spans, so the tags stay balanced', () => {
    expect(
      linkReferences(
        '<span class="hljs-keyword">return</span> <span class="hljs-title">computeTotal</span>(x)',
        [{ column: 7, length: 12, target: TOTAL }],
      ),
    ).toBe(
      `<span class="hljs-keyword">return</span> <span class="hljs-title">${link('computeTotal')}</span>(x)`,
    );
  });

  it('splits a link that crosses a tag boundary into one link per text run', () => {
    expect(
      linkReferences('<span class="hljs-built_in">Foo</span>.bar()', [
        { column: 0, length: 7, target: TOTAL },
      ]),
    ).toBe(`<span class="hljs-built_in">${link('Foo')}</span>${link('.bar')}()`);
  });

  it('counts an HTML entity as one character', () => {
    expect(
      linkReferences('a &lt; computeTotal(b)', [{ column: 4, length: 12, target: TOTAL }]),
    ).toBe(`a &lt; ${link('computeTotal')}(b)`);
    expect(linkReferences('a &amp;&amp; f(b)', [{ column: 5, length: 1, target: TOTAL }])).toBe(
      `a &amp;&amp; ${link('f')}(b)`,
    );
  });

  it('links several references of a line, whatever their order in the input', () => {
    const other = 'pkg:@acme/api/billing::file:apps/api/billing/payment.ts::sym:charge';
    expect(
      linkReferences('charge(computeTotal(x))', [
        { column: 7, length: 12, target: TOTAL },
        { column: 0, length: 6, target: other },
      ]),
    ).toBe(`${link('charge', other)}(${link('computeTotal')}(x))`);
  });

  it('ignores a reference outside the line', () => {
    expect(linkReferences('foo()', [{ column: 40, length: 5, target: TOTAL }])).toBe('foo()');
  });
});

describe('linkReferences escaping', () => {
  it('leaves the escaped text outside the links as it is', () => {
    expect(linkReferences('a &lt;b&gt; "x"', [{ column: 3, length: 1, target: TOTAL }])).toBe(
      `a &lt;${link('b')}&gt; "x"`,
    );
  });

  it('escapes a double quote of the target id in data-target', () => {
    const out = linkReferences('foo()', [{ column: 0, length: 3, target: 'a"b' }]);
    expect(out).toContain('data-target="a&quot;b"');
    expect(out).not.toContain('a"b');
  });
});

describe('clickedReference', () => {
  function click(html: string, selector: string, keys: { ctrlKey?: boolean; metaKey?: boolean }) {
    const host = document.createElement('div');
    host.innerHTML = html;
    return clickedReference({
      target: host.querySelector(selector),
      ctrlKey: keys.ctrlKey ?? false,
      metaKey: keys.metaKey ?? false,
    });
  }
  const html = linkReferences('<span class="k">foo</span>()', [
    { column: 0, length: 3, target: TOTAL },
  ]);

  it('gives the target of a plain click, which selects it', () => {
    expect(click(html, 'a', {})).toEqual({ target: TOTAL, keepReading: false });
  });

  it('keeps reading with Ctrl or Cmd', () => {
    expect(click(html, 'a', { ctrlKey: true })?.keepReading).toBe(true);
    expect(click(html, 'a', { metaKey: true })?.keepReading).toBe(true);
  });

  it('finds the link from an element inside it', () => {
    const inner = linkReferences('foo()', [{ column: 0, length: 3, target: TOTAL }]);
    const host = document.createElement('div');
    host.innerHTML = inner.replace('>foo<', '><b>foo</b><');
    const got = clickedReference({
      target: host.querySelector('b'),
      ctrlKey: false,
      metaKey: false,
    });
    expect(got?.target).toBe(TOTAL);
  });

  it('is null for a click outside a link', () => {
    expect(click(`<span class="k">x</span>${html}`, 'span', {})).toBeNull();
    expect(clickedReference({ target: null, ctrlKey: false, metaKey: false })).toBeNull();
  });
});
