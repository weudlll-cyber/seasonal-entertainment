// ============================================================
// File:        LazyBoundary.jsx
// Path:        client/src/app/LazyBoundary.jsx
// Project:     Seasonal Entertainment
// Description: Where a page part loaded on first use (lazyPage, staleChunks.js) is shown: a
//              Suspense boundary (nothing shows for the moment it loads) and an error boundary.
//              A part that could not be loaded even after the reload for an update shows a
//              plain message with a Reload button in the kit's error banner, not a blank
//              page. Another page (resetKey, the path) clears the message.
// ============================================================

import { Banner } from '@seasonal/kit/react';
import { Component, Suspense } from 'react';

export default class LazyBoundary extends Component {
  state = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  render() {
    if (this.state.failed) {
      return (
        <Banner tone="error" action={{ label: 'Reload', run: () => window.location.reload() }}>
          This part of the page could not be loaded.
        </Banner>
      );
    }
    return <Suspense>{this.props.children}</Suspense>;
  }
}
