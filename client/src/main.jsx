// ============================================================
// File:        main.jsx
// Path:        client/src/main.jsx
// Project:     Seasonal Entertainment
// Description: Client entry point: loads the global styles, reloads once when a page part's
//              files are gone after an update (staleChunks.js), registers the service worker
//              (serviceWorker.js: installing, web push) and mounts the app (Root.jsx: browser
//              router inside the kit's crash screen).
// ============================================================

import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/forms.css';
import './styles/kit.css';
import Root from './app/Root.jsx';
import { registerServiceWorker } from './app/serviceWorker.js';
import { reloadOnPreloadError } from './app/staleChunks.js';

reloadOnPreloadError();
registerServiceWorker();

createRoot(document.getElementById('root')).render(<Root />);
