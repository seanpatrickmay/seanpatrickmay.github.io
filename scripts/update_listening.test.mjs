import test from 'node:test';
import assert from 'node:assert/strict';
import { feedImage } from './update_listening.mjs';

test('feedImage prefers the channel itunes:image', () => {
  const xml = `<rss><channel><title>Show</title>
    <itunes:image href="https://cdn.example/show.jpg"/>
    <image><url>https://cdn.example/small.jpg</url></image>
    <item><itunes:image href="https://cdn.example/episode.jpg"/></item></channel></rss>`;
  assert.equal(feedImage(xml), 'https://cdn.example/show.jpg');
});

test('feedImage falls back to <image><url>, CDATA or not', () => {
  assert.equal(feedImage('<channel><image><url><![CDATA[https://cdn.example/a.png]]></url></image></channel>'), 'https://cdn.example/a.png');
  assert.equal(feedImage('<channel><image>\n<url> https://cdn.example/b.png </url></image></channel>'), 'https://cdn.example/b.png');
});

test('feedImage ignores episode artwork and missing images', () => {
  assert.equal(feedImage('<channel><item><itunes:image href="https://cdn.example/ep.jpg"/></item></channel>'), null);
  assert.equal(feedImage(''), null);
});
