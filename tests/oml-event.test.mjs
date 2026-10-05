// Checks the built One More League pages. The tournament data is hardcoded in
// two places (the landing card and the event page), so these guard against the
// two drifting apart when a series is rolled over.
// Run with: npm test  (builds ./dist first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = (path) =>
  readFileSync(fileURLToPath(new URL(`../dist/${path}`, import.meta.url)), 'utf-8');

const landing = dist('index.html');
const eventPage = dist('events/one_more_league_2026/index.html');

function imafiaLinks(html) {
  const anchors = html.matchAll(
    /<a\b[^>]*href="(https:\/\/imafia\.org\/tournament\/\d+[^"]*)"[^>]*>([\s\S]*?)<\/a>/g
  );
  return [...anchors].map(([, href, body]) => ({
    href,
    text: body.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(),
  }));
}

const registrationLinks = (html) =>
  imafiaLinks(html).filter((link) => link.text.startsWith('Зарегистрироваться'));
const resultsLinks = (html) =>
  imafiaLinks(html).filter((link) => link.text === 'Посмотреть результаты');
const openSeries = (html) =>
  [...html.matchAll(/Зарегистрироваться на Серию (\d+)/g)].map(([, n]) => n);

test('event page: every registration button leads to the same tournament', () => {
  const links = registrationLinks(eventPage);
  // hero CTA + the row of the open series
  assert.equal(links.length, 2);
  assert.equal(new Set(links.map((link) => link.href)).size, 1);
  assert.match(links[0].href, /^https:\/\/imafia\.org\/tournament\/\d+$/);
});

test('landing card registers for the same series as the event page', () => {
  const [cardLink, ...rest] = registrationLinks(landing);
  assert.ok(cardLink, 'landing card has a registration button');
  assert.equal(rest.length, 0);
  assert.equal(cardLink.href, registrationLinks(eventPage)[0].href);
  assert.deepEqual(openSeries(landing), openSeries(eventPage));
});

test('live tag names the series that is open for registration', () => {
  const [series] = openSeries(eventPage);
  for (const html of [landing, eventPage]) {
    assert.match(html, new RegExp(`Серия ${series}\\s*·\\s*регистрация открыта`));
  }
});

test('finished series link to their own results, not to registration', () => {
  const results = resultsLinks(eventPage);
  const registrationUrl = registrationLinks(eventPage)[0].href;
  assert.equal(results.length, Number(openSeries(eventPage)[0]) - 1);
  assert.equal(new Set(results.map((link) => link.href)).size, results.length);
  for (const { href } of results) {
    assert.match(href, /#tournament-tables$/);
    assert.ok(!href.startsWith(registrationUrl), `${href} is still open for registration`);
  }
});

test('every schedule row has the same cells, so the shared columns line up', () => {
  const count = (cls) => [...eventPage.matchAll(new RegExp(`class="${cls}[ "]`, 'g'))].length;
  const rows = count('round-row');
  assert.ok(rows > 0);
  for (const cell of ['num', 'main', 'date', 'info', 'cta']) {
    assert.equal(count(`round-row__${cell}`), rows, `round-row__${cell}`);
  }
});
