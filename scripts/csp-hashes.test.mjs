import { describe, expect, it } from 'vitest';
import { extractInline, hashOf } from './csp-hashes.mjs';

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
});
