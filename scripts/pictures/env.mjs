// ============================================================
// File:        env.mjs
// Path:        scripts/pictures/env.mjs
// Project:     Seasonal Entertainment
// Description: Puts the shifted clock (clock.mjs) and the demo site's environment (settings.mjs,
//              demoEnv) into this process when it is loaded. The client's e2e helpers (members.js, adminState.js, globalSetup.js) read
//              SE_E2E_DIR when they load, so every picture script that imports them imports this
//              file first: static imports run in the order written.
// ============================================================

import './clock.mjs';
import { demoEnv } from './settings.mjs';

Object.assign(process.env, demoEnv());
