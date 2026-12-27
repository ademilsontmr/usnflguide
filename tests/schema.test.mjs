import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../scripts/schema.mjs';
const page = (...g) => ({ '@context': 'https://schema.org', '@graph': g }); const faq = (a) => ({ '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Why?', acceptedAnswer: { '@type': 'Answer', text: a } }] });
test('good structured data passes', () => { assert.deepEqual(validate(page(faq('Because.')), 'Why? Because.'), []); });
test('the usual mistakes are caught', () => {
  const has = (d, r, t) => assert.match(validate(d, t).join('; '), r);
  has(page({ '@type': 'Artcle' }), /unknown type/); has(page({ '@type': 'Thing', nome: 'x' }), /no property nome/); has(page({ '@type': 'Article', headline: 'x' }), /without image/); has(page(faq('Hidden.')), /not on the page/, 'Why?');
  has(page({ '@type': 'Thing', name: 'x', sameAs: '/x/' }), /full address/); has(page({ '@type': 'WebPage', dateModified: '27/12/2026' }), /not a date/); has(page({ '@type': 'WebPage', isPartOf: { '@id': 'tag:x' } }), /points to tag:x/); has(page({ '@type': 'Thing', name: '' }), /empty/);
  has(page({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 2, name: 'x' }] }), /should be 1/); has(page({ '@type': 'Thing', '@id': 'a', name: 'x' }, { '@type': 'Thing', '@id': 'a', name: 'y' }), /used twice/);
});
