import { describe, expect, it } from 'vitest';
import { parseCsv, parseCsvObjects, toCsv } from '../../worker/lib/csv';
import { checkAffiliateUrl, hostMatches, isSafeHttpUrl, likeEscape, Validator } from '../../worker/lib/validate';
import { hashPassword, verifyPassword, timingSafeEqualStr } from '../../worker/lib/crypto';
import { renderMarkdown, safeUrl } from '../../shared/markdown';
import { discountPercent, formatPaise, slugify } from '../../shared/format';

describe('csv', () => {
  it('parses quotes, commas, newlines and BOM', () => {
    const rows = parseCsv('﻿a,b\n"x, y","multi\nline"\n"say ""hi""",2\n');
    expect(rows).toEqual([['a', 'b'], ['x, y', 'multi\nline'], ['say "hi"', '2']]);
  });
  it('maps header to objects case-insensitively', () => {
    expect(parseCsvObjects('Name,Price_INR\nPhone,100')).toEqual([{ name: 'Phone', price_inr: '100' }]);
  });
  it('round-trips and neutralises spreadsheet formulas', () => {
    const out = toCsv(['a', 'b'], [['=HYPERLINK("x")', 'plain, text'], ['+1', '@cmd']]);
    expect(out).toContain(`"'=HYPERLINK(""x"")"`);
    expect(out).toContain(`"plain, text"`);
    expect(out).toContain(`'+1`);
    expect(parseCsv(out)[1][1]).toBe('plain, text');
  });
});

describe('url validation', () => {
  it('accepts https and rejects dangerous schemes', () => {
    expect(isSafeHttpUrl('https://www.amazon.in/dp/X', true)).toBe(true);
    expect(isSafeHttpUrl('http://www.amazon.in/dp/X', true)).toBe(false);
    expect(isSafeHttpUrl('javascript:alert(1)', false)).toBe(false);
    expect(isSafeHttpUrl('data:text/html,hi', false)).toBe(false);
    expect(isSafeHttpUrl('https://user:pass@amazon.in/', true)).toBe(false);
    expect(isSafeHttpUrl('https://localhost/', true)).toBe(false);
  });
  it('matches allowed domains including subdomains, not look-alikes', () => {
    expect(hostMatches('www.amazon.in', 'amazon.in,amzn.to')).toBe(true);
    expect(hostMatches('amzn.to', 'amazon.in,amzn.to')).toBe(true);
    expect(hostMatches('amazon.in.evil.com', 'amazon.in')).toBe(false);
    expect(hostMatches('evilamazon.in', 'amazon.in')).toBe(false);
    expect(hostMatches('anything.com', '')).toBe(true);
  });
  it('blocks self-referencing and off-network affiliate links', () => {
    expect(checkAffiliateUrl('https://www.flipkart.com/x', 'site.workers.dev', 'flipkart.com')).toBeNull();
    expect(checkAffiliateUrl('https://site.workers.dev/go/x', 'site.workers.dev', '')).toMatch(/cannot point/);
    expect(checkAffiliateUrl('https://evil.com/x', null, 'flipkart.com')).toMatch(/not in this network/);
  });
  it('escapes LIKE wildcards', () => {
    expect(likeEscape('50%_off\\')).toBe('50\\%\\_off\\\\');
  });
});

describe('validator', () => {
  it('converts rupees to paise and rejects bad values', () => {
    const v = new Validator({ a: '1,299.50', b: '₹ 99', c: 'abc', d: '-1' });
    expect(v.rupeesToPaise('a')).toBe(129950);
    expect(v.rupeesToPaise('b')).toBe(9900);
    v.rupeesToPaise('c'); v.rupeesToPaise('d');
    expect(Object.keys(v.errors)).toEqual(['c', 'd']);
  });
  it('parses specs from lines and drops incomplete pairs', () => {
    const v = new Validator({ s: 'Battery: 30 h\nNo value\nWeight:  200 g ' });
    expect(v.specs('s')).toEqual([{ key: 'Battery', value: '30 h' }, { key: 'Weight', value: '200 g' }]);
  });
});

describe('password hashing', () => {
  it('hashes with PBKDF2 and verifies', async () => {
    const h = await hashPassword('correct horse battery', 10_000);
    expect(h.startsWith('pbkdf2_sha256$10000$')).toBe(true);
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
    expect(await hashPassword('same', 10_000)).not.toBe(await hashPassword('same', 10_000));
  });
  it('compares strings in constant time', () => {
    expect(timingSafeEqualStr('abc', 'abc')).toBe(true);
    expect(timingSafeEqualStr('abc', 'abd')).toBe(false);
    expect(timingSafeEqualStr('abc', 'abcd')).toBe(false);
  });
});

describe('markdown renderer', () => {
  it('escapes raw HTML and script', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
  });
  it('drops javascript: links and images', () => {
    const html = renderMarkdown('[click](javascript:alert(1)) ![x](javascript:alert(2))');
    expect(html).not.toContain('javascript:');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('//evil.com')).toBeNull();
  });
  it('does not allow attribute injection through URLs', () => {
    const html = renderMarkdown('[x](https://a.com/"onmouseover="alert(1))');
    expect(html).not.toMatch(/"\s*onmouseover=/);
  });
  it('renders headings, lists, emphasis and safe links', () => {
    const html = renderMarkdown('## Title\n\n- **bold** and *it*\n- [site](https://example.com)\n\n1. one\n\n> quote');
    expect(html).toContain('<h3>Title</h3>');
    expect(html).toContain('<ul><li><strong>bold</strong> and <em>it</em></li>');
    expect(html).toContain('href="https://example.com" target="_blank" rel="noopener noreferrer"');
    expect(html).toContain('<ol><li>one</li></ol>');
    expect(html).toContain('<blockquote>');
  });
});

describe('format', () => {
  it('formats INR', () => {
    expect(formatPaise(1299900)).toBe('₹12,999');
    expect(formatPaise(null)).toBeNull();
  });
  it('only computes honest discounts', () => {
    expect(discountPercent(80000, 100000, '2026-12-01')).toBe(20);
    expect(discountPercent(80000, 100000, null)).toBeNull();
    expect(discountPercent(100000, 80000, '2026-12-01')).toBeNull();
    expect(discountPercent(null, 100000, '2026-12-01')).toBeNull();
  });
  it('slugifies', () => {
    expect(slugify('Rubik’s Cubes & Puzzles!')).toBe('rubiks-cubes-and-puzzles');
  });
});

describe('markdown tables', () => {
  it('renders a pipe table with escaped cells', () => {
    const html = renderMarkdown('Intro\n\n| | A | B |\n|---|---|---|\n| Mute | Yes | <b>x</b> |\n| Gain | **No** |\n\nAfter');
    expect(html).toContain('<table>');
    expect(html).toContain('<th>A</th>');
    expect(html).toContain('<td>Mute</td><td>Yes</td><td>&lt;b&gt;x&lt;/b&gt;</td>');
    expect(html).toContain('<td>Gain</td><td><strong>No</strong></td><td></td>');
    expect(html).toContain('<p>After</p>');
  });
  it('leaves a lone pipe in normal text alone', () => {
    expect(renderMarkdown('a | b')).toBe('<p>a | b</p>');
  });
});
