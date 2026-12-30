// ============================================================
// File:        accountStore.js
// Path:        client/src/chat/accountStore.js
// Project:     Seasonal Entertainment
// Description: A per-page store of one signed-in member's server state (the favourites in
//              favourites.js, the unread counters in unread.js): held once so every component
//              agrees, loaded for the account when a member is signed in, cleared for a guest,
//              and forgotten when the last component using it leaves. The two stores only differ
//              in what they fetch and what they do on a live event.
// ============================================================

import { useEffect, useSyncExternalStore } from 'react';

// `empty` is the state of a guest; `fetchState()` returns the member's state from the server.
// Returns load(userId) (rejects when the request fails), reload(userId) (the same, failures
// ignored), reloadSoon(userId, ms) (reload after ms; a new call within that time replaces the
// waiting one), apply(userId, change) (a change a live event carries, see below) and
// useAccountState(userId) (the current state; loads it on a change of account).
export function createAccountStore(empty, fetchState) {
  let state = empty;
  let loadedFor = null; // the account the state belongs to
  const listeners = new Set();

  const setState = (next) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        state = empty;
        loadedFor = null;
      }
    };
  };

  let loading = 0; // loads in flight
  let changedMeanwhile = false; // a change was applied while one was in flight

  async function load(userId) {
    loadedFor = userId;
    loading += 1;
    changedMeanwhile = false;
    try {
      const next = await fetchState();
      // A reply for an account that is no longer the page's (a logout meanwhile) is dropped.
      if (loadedFor === userId) setState(next);
    } finally {
      loading -= 1;
    }
    // The reply may not know a change that came while it was on its way: ask once more.
    if (changedMeanwhile && loading === 0 && loadedFor === userId) {
      changedMeanwhile = false;
      reloadSoon(userId, 0);
    }
  }
  const reload = (userId) => load(userId).catch(() => {});

  // Applies a change a live event carries, without a request: change(state) returns the next
  // state, or null when the event cannot be applied (it names what the page does not hold);
  // then the state is loaded afresh. Nothing happens for another account than the loaded one.
  const apply = (userId, change) => {
    if (loadedFor !== userId) return;
    if (loading > 0) changedMeanwhile = true;
    const next = change(state);
    if (next === null) reloadSoon(userId, 0);
    else setState(next);
  };
  // One reload per burst of live events, however many components listen.
  let timer = null;
  const reloadSoon = (userId, ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => reload(userId), ms);
  };

  function useAccountState(userId) {
    const current = useSyncExternalStore(subscribe, () => state);
    useEffect(() => {
      if (userId === null) {
        loadedFor = null;
        if (state !== empty) setState(empty);
      } else if (loadedFor !== userId) {
        reload(userId);
      }
    }, [userId]);
    return current;
  }

  return { load, reload, reloadSoon, apply, useAccountState };
}
