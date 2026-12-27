// ============================================================
// File:        fakeMedia.js
// Path:        client/e2e/fakeMedia.js
// Project:     Seasonal Entertainment
// Description: Fake camera, microphone and (Chromium only) screen for the call and voice specs,
//              in each browser that can have them: Chromium by launch flags, Firefox by
//              preferences. Playwright's WebKit has no fake devices and refuses the Chromium
//              flags, so those specs skip there (needsFakeMedia); Firefox cannot pick a screen
//              for a share by itself, so the screen specs skip there too (needsFakeScreen).
// ============================================================

const FIREFOX_PREFS = {
  'media.navigator.streams.fake': true,
  'media.navigator.permission.disabled': true,
  'media.autoplay.default': 0,
};

// test.use(fakeMedia(extraChromiumFlags)): the flags every call spec needs, plus its own.
export const fakeMedia = (...extra) => ({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      ...extra,
    ],
    firefoxUserPrefs: FIREFOX_PREFS,
  },
});

// The skip conditions run before the browser launches, so WebKit never sees the flags.
export const needsFakeMedia = (test) =>
  test.skip(
    ({ browserName }) => browserName === 'webkit',
    "Playwright's WebKit has no fake camera or microphone"
  );

export const needsFakeScreen = (test) =>
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'only Chromium picks a fake screen for a share without a prompt'
  );

// The first four bytes of a WebM (EBML) file, to tell a recording from encrypted bytes.
export const WEBM_MAGIC = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
