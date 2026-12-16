// ============================================================
// File:        voice.spec.js
// Path:        client/e2e/voice.spec.js
// Project:     Seasonal Entertainment
// Description: Voice messages through the real pages and server (docs/CHAT.md, "Voice
//              messages"), in Chromium with its fake audio device (no real voice anywhere): one
//              member records in a room (timer, Stop, the recording to play, Send) and another
//              member plays it, live, from the server's /audio address (the file really is a
//              WebM, the sound really advances); a direct message's recording crosses encrypted
//              (no WebM header in the stored file) and plays at the other end; and axe finds
//              nothing (WCAG 2.2 AA, target size included) on the composer while recording, on
//              the recording to send and on the player in the message list. The other browsers:
//              voiceBrowsers.spec.js.
// ============================================================

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import axe from 'axe-core';
import { memberPage } from './members.js';
import { fakeMedia, needsFakeMedia } from './fakeMedia.js';

test.use(fakeMedia());
// Headless Firefox on a runner without a sound device never advances an audio element's time,
// so the two tests that play a recording cannot pass there (recording and encrypting do).
const NO_SOUND = 'Firefox without a sound device does not advance media time';
needsFakeMedia(test);

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function findings(page, include) {
  await page.evaluate(axe.source);
  return page.evaluate(
    async ({ tags, selector }) => {
      const result = await window.axe.run(
        { include: [[selector]] },
        { runOnly: { type: 'tag', values: tags } }
      );
      return result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
    },
    { tags: WCAG, selector: include }
  );
}

// Records about two seconds with the page's composer and stops it. The recording is then in the
// "to send" panel.
async function recordTwoSeconds(page) {
  await page.getByRole('button', { name: 'Record a voice message' }).click();
  const recording = page.getByRole('group', { name: 'Recording a voice message' });
  await expect(recording).toBeVisible();
  await expect(recording.getByText('0:02')).toBeVisible();
  return recording;
}

// The sound really plays: the audio element's position moves on.
async function expectPlaying(player) {
  await player.getByRole('button', { name: 'Play voice message' }).click();
  const audio = player.locator('audio');
  await expect.poll(() => audio.evaluate((a) => a.currentTime)).toBeGreaterThan(0.3);
  await player.getByRole('button', { name: 'Pause voice message' }).click();
}

test('a member records in a room and another plays it, live', async ({ browser, browserName }) => {
  test.skip(browserName === 'firefox', NO_SOUND);
  const sender = await memberPage(browser, 'voicespeaker');
  const listener = await memberPage(browser, 'voicelistener');
  await sender.page.goto('/chat');
  await listener.page.goto('/chat');

  const recording = await recordTwoSeconds(sender.page);
  expect(await findings(sender.page, '.chat-voice-draft')).toEqual([]);
  await recording.getByRole('button', { name: 'Stop' }).click();
  const toSend = sender.page.getByRole('group', { name: 'Voice message to send' });
  await expect(toSend.getByRole('button', { name: 'Play voice message' })).toBeVisible();
  expect(await findings(sender.page, '.chat-voice-draft')).toEqual([]);
  const text = `listen ${Date.now()}`;
  await sender.page.getByLabel('Message', { exact: true }).fill(text);
  await toSend.getByRole('button', { name: 'Send voice message' }).click();
  await expect(toSend).toBeHidden();

  // The listener sees it arrive and hears it from the server, by the access-checked address.
  const message = listener.page.getByRole('listitem').filter({ hasText: text });
  const player = message.getByRole('group', { name: 'Voice message' });
  await expect(player).toBeVisible();
  const src = await player.locator('audio').getAttribute('src');
  expect(src).toMatch(/^\/api\/chat\/files\/\d+\/audio$/);
  const fetched = await listener.page.request.get(src);
  expect(fetched.status()).toBe(200);
  expect(fetched.headers()['content-type']).toMatch(/^audio\/webm/);
  expect((await fetched.body()).subarray(0, 4)).toEqual(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  // The recorder's own length (a WebM file carries none): a few seconds, as long as the test took.
  await expect(player.getByText(/^0:00 \/ 0:0\d$/)).toBeVisible();
  await expectPlaying(player);
  expect(await findings(listener.page, '.chat-message')).toEqual([]);
});

test('a direct message carries the recording encrypted, and it plays at the other end', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName === 'firefox', NO_SOUND);
  const sender = await memberPage(browser, 'voicespeaker');
  const listener = await memberPage(browser, 'voicelistener');
  // The listener writes in General so that the sender has a name to click (as direct.spec.js).
  await listener.page.goto('/chat');
  const hello = `hello from voicelistener ${Date.now()}`;
  await listener.page.getByLabel('Message', { exact: true }).fill(hello);
  await listener.page.getByRole('button', { name: 'Send', exact: true }).click();
  await listener.page.getByRole('tab', { name: 'Direct' }).click();

  await sender.page.goto('/chat');
  await sender.page
    .getByRole('list', { name: 'Messages in General' })
    .getByRole('listitem')
    .filter({ hasText: hello })
    .getByRole('button', { name: 'voicelistener', exact: true })
    .click();
  await sender.page.getByRole('menuitem', { name: 'Send private message' }).click();
  const conversation = sender.page.getByRole('list', {
    name: 'Private messages with voicelistener',
  });
  await expect(conversation).toBeVisible();

  const recording = await recordTwoSeconds(sender.page);
  await recording.getByRole('button', { name: 'Stop' }).click();
  const toSend = sender.page.getByRole('group', { name: 'Voice message to send' });
  await toSend.getByRole('button', { name: 'Send voice message' }).click();
  await expect(toSend).toBeHidden();
  await expect(conversation.getByRole('group', { name: 'Voice message' })).toBeVisible();

  // What the server stored is ciphertext: no WebM header in any direct file.
  const folder = path.join(process.env.SE_E2E_DIR, 'media', 'direct');
  const stored = readdirSync(folder).map((name) => readFileSync(path.join(folder, name)));
  expect(stored.length).toBeGreaterThan(0);
  for (const bytes of stored)
    expect(bytes.subarray(0, 4)).not.toEqual(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));

  await listener.page.getByRole('button', { name: /^voicespeaker/ }).click();
  const heard = listener.page
    .getByRole('list', { name: 'Private messages with voicespeaker' })
    .getByRole('group', { name: 'Voice message' });
  await expect(heard).toBeVisible();
  await expectPlaying(heard);
});
