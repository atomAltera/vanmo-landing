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

for (const [page, html] of Object.entries({ landing, eventPage })) {
  test(page + ' marks the tournament complete and links to the final', () => {
    assert.match(html, /Турнир завершён/);
    assert.doesNotMatch(html, /регистрация открыта|Регистрация откроется позже|Зарегистрироваться на Серию/i);
    const links = imafiaLinks(html);
    assert.ok(links.every(link => !link.text.startsWith('Зарегистрироваться')));
    const finalLinks = links.filter(link => link.text === 'Результаты финала');
    assert.equal(finalLinks.length, page === 'landing' ? 1 : 3);
    for (const link of finalLinks) assert.equal(link.href, 'https://imafia.org/tournament/1754');
  });
}

test('archived qualifier results retain their original links', () => {
  const links = imafiaLinks(eventPage).filter(link => link.text === 'Посмотреть результаты');
  assert.deepEqual(links.map(link => link.href), [
    'https://imafia.org/tournament/1755#tournament-tables',
    'https://imafia.org/tournament/1889#tournament-tables',
  ]);
});

test('every schedule row has the same cells, so the shared columns line up', () => {
  const count = (cls) => [...eventPage.matchAll(new RegExp(`class="${cls}[ "]`, 'g'))].length;
  const rows = count('round-row');
  assert.ok(rows > 0);
  for (const cell of ['num', 'main', 'date', 'info', 'cta']) {
    assert.equal(count(`round-row__${cell}`), rows, `round-row__${cell}`);
  }
});
