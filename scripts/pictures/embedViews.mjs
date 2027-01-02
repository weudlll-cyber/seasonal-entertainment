// ============================================================
// File:        embedViews.mjs
// Path:        scripts/pictures/embedViews.mjs
// Project:     Seasonal Entertainment
// Description: The chat and the call view inside a game (shoot.mjs): each is framed, at the size
//              a game gives it, in a page under /games/<slug>/ and pictured alone. Desktop: the
//              100px docked strip's chat (267 and 931 wide) and call row, the taller chat box and
//              the 16:9 call picture. Phone: the chat sheet and the 48px call strip.
// ============================================================

import { directConversation, directList } from './chatViews.mjs';

/* global document */

const chat = '/embed/chat?room=general';

export function embedViews(liveCall) {
  const call = `/embed/call/${liveCall}`;
  const listen = async (frame) => {
    await frame.getByRole('button', { name: 'Listen' }).first().click();
    await frame.getByRole('button', { name: 'Mute the call' }).waitFor();
  };
  const desktop = [
    { name: 'embed-chat-strip', src: chat, width: 267, height: 90 },
    { name: 'embed-chat-strip-wide', src: chat, width: 931, height: 90 },
    { name: 'embed-chat-box', src: chat, width: 360, height: 520 },
    { name: 'embed-call-strip', src: call, width: 267, height: 94 },
    { name: 'embed-call-listening', src: call, width: 267, height: 94, inside: listen },
    { name: 'embed-call-picture', src: call, width: 338, height: 190, inside: listen },
    { name: 'embed-direct', src: chat, width: 360, height: 520, inside: directList, member: true },
    {
      name: 'embed-direct-open',
      src: chat,
      width: 360,
      height: 520,
      inside: directConversation,
      member: true,
    },
  ];
  const phone = [
    { name: 'embed-chat-strip', src: chat, width: 390, height: 90 },
    { name: 'embed-chat-box', src: chat, width: 390, height: 620 },
    { name: 'embed-call-bar', src: call, width: 390, height: 48 },
    { name: 'embed-call-listening', src: call, width: 390, height: 48, inside: listen },
    { name: 'embed-direct', src: chat, width: 390, height: 620, inside: directList, member: true },
    {
      name: 'embed-direct-open',
      src: chat,
      width: 390,
      height: 620,
      inside: directConversation,
      member: true,
    },
  ];
  return { desktop, phone };
}

// Puts the frame into the page (styles through the CSSOM: the CSP blocks a style attribute) and
// returns its element and its frame.
export async function frameIn(page, { src, width, height }) {
  await page.goto('/games/test-game/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(
    ([url, w, h]) => {
      // The window is the picture: a backdrop hides the page behind the frame.
      const backdrop = document.createElement('div');
      Object.assign(backdrop.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '99',
        background: '#fff',
      });
      document.body.append(backdrop);
      const frame = document.createElement('iframe');
      frame.src = url;
      frame.title = 'framed';
      frame.allow = 'autoplay; fullscreen';
      Object.assign(frame.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        zIndex: '100',
        width: `${w}px`,
        height: `${h}px`,
        border: '0',
      });
      document.body.append(frame);
    },
    [src, width, height]
  );
  const element = page.locator('iframe[title="framed"]');
  const frame = await (await element.elementHandle()).contentFrame();
  await frame.waitForLoadState('networkidle');
  return { element, frame };
}
