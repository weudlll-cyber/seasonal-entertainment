// ============================================================
// File:        clock.mjs
// Path:        scripts/pictures/clock.mjs
// Project:     Seasonal Entertainment
// Description: The shifted clock of the picture run on GitHub (.github/workflows/pictures.yml).
//              Loaded first by every Node process of the run (NODE_OPTIONS --import, settings.mjs,
//              and env.mjs for the picture scripts): with SE_PICTURES_SHIFT set (milliseconds, the
//              shared instant minus the real time when the demo site started) `Date` reads that
//              much earlier and keeps ticking, so the two sides of a comparison stand at the same
//              instant however long their jobs waited. Without it nothing changes. The shift is
//              never positive: a token the site signs must not start in the real future.
// ============================================================

const shift = Number(process.env.SE_PICTURES_SHIFT ?? 0);

if (shift !== 0 && Number.isFinite(shift) && shift < 0) {
  const RealDate = Date;
  const now = () => RealDate.now() + shift;
  globalThis.Date = new Proxy(RealDate, {
    construct: (target, args, newTarget) =>
      args.length === 0 ? new target(now()) : Reflect.construct(target, args, newTarget),
    apply: () => new RealDate(now()).toString(),
    get: (target, property, receiver) =>
      property === 'now' ? now : Reflect.get(target, property, receiver),
  });
}
