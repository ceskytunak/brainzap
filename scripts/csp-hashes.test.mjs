import { describe, expect, it } from 'vitest';
import { extractInline, findInlineAttributes, hashOf } from './csp-hashes.mjs';

describe('csp hashes', () => {
  it('hashes exact text like browsers do (expected value from openssl)', () => {
    // printf '%s' 'console.log(1)' | openssl dgst -sha256 -binary | base64
    expect(hashOf('console.log(1)')).toBe("'sha256-CihokcEcBW4atb/CW/XWsvWwbTjqwQlE9nj9ii5ww5M='");
  });

  it('extracts inline scripts and styles but skips external scripts', () => {
    const html =
      '<html><head><style>a{b:c}</style><script src="/x.js"></script></head>' +
      '<body><script type="module">console.log(1)</script></body></html>';
    expect(extractInline(html)).toEqual({ scripts: ['console.log(1)'], styles: ['a{b:c}'] });
  });

  it('does not mistake data-src for an external script', () => {
    const html = '<script data-src="/x.js">alert(1)</script><script src = "/y.js"></script>';
    expect(extractInline(html).scripts).toEqual(['alert(1)']);
  });

  it('flags inline style, event handler and javascript: attributes', () => {
    expect(findInlineAttributes('<p style="color:red">x</p>')).toHaveLength(1);
    expect(findInlineAttributes('<button onclick="go()">x</button>')).toHaveLength(1);
    expect(findInlineAttributes('<a href="javascript:void(0)">x</a>')).toHaveLength(1);
    expect(findInlineAttributes('<p class="a">style=x onclick=y</p><a href="/ok">x</a>')).toEqual([]);
  });
});
