// Shared storage. Every group is one Firestore document, spaces/{secret id}, with its players, games and
// live (the round being played) below it. This module merges the groups this phone has joined into the
// four flat collections the app reads: groups, players, games and live.
import { initializeApp } from './vendor/firebase-app.js';
import { getAuth, signInAnonymously, connectAuthEmulator } from './vendor/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  doc, collection, onSnapshot, writeBatch, arrayUnion, arrayRemove,
  deleteDoc, getDocsFromServer } from './vendor/firebase-firestore.js';

const KINDS = ['players', 'games', 'live'];

// joined: ids of the groups on this phone. onJoined(ids) saves that list.
export async function connect(config, joined, onJoined) {
  const app = initializeApp(config), auth = getAuth(app);
  const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (config.emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(fs, '127.0.0.1', 8080);
  }
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);

  const spaces = new Map(), listeners = {}, waiting = [];
  let failed = null;
  const at = (s, ...rest) => doc(fs, 'spaces', s, ...rest);
  const isKnown = s => ['group', ...KINDS].every(k => s.seen[k]);

  function merged(kind) {
    const out = {};
    for (const [sid, s] of spaces) {
      if (kind === 'groups') { if (s.group) out[sid] = s.group; continue; }
      for (const [id, d] of Object.entries(s[kind])) {
        if (kind === 'games') out[id] = { ...d, group: sid };
        else if (kind === 'players') { if (!out[id] || (d.at || 0) > (out[id].at || 0)) out[id] = d; }
        else out[id] = d;
      }
    }
    return out;
  }
  function emit(kind) {
    const all = merged(kind), key = kind === 'groups' ? 'group' : kind;
    listeners[kind]?.next({
      docs: Object.entries(all).map(([id, d]) => ({ id, data: () => d })),
      metadata: { fromCache: [...spaces.values()].some(s => s.seen[key] !== 'server') },
    });
  }
  function emitAll() { ['groups', ...KINDS].forEach(emit); }
  function settle() {
    if ([...spaces.values()].every(isKnown)) waiting.splice(0).forEach(f => f());
  }
  const loaded = () => [...spaces.values()].every(isKnown) ? Promise.resolve() : new Promise(r => waiting.push(r));

  function watch(sid) {
    const s = { group: null, players: {}, games: {}, live: {}, seen: {}, stop: [] };
    spaces.set(sid, s);
    const see = (key, snap) => { if (s.seen[key] !== 'server') s.seen[key] = snap.metadata.fromCache ? 'cache' : 'server'; };
    const fail = e => { failed = e; Object.values(listeners).forEach(l => l.error?.(e)); };
    const opt = { includeMetadataChanges: true };
    s.stop.push(onSnapshot(at(sid), opt, snap => {
      // Deleted by someone else: forget it on this phone too.
      if (s.group && !snap.exists() && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) return leave(sid);
      see('group', snap); s.group = snap.exists() ? snap.data() : null; emit('groups'); settle();
    }, fail));
    for (const k of KINDS) s.stop.push(onSnapshot(collection(fs, 'spaces', sid, k), opt, snap => {
      see(k, snap); s[k] = Object.fromEntries(snap.docs.map(d => [d.id, d.data()])); emit(k); settle();
    }, fail));
  }
  function join(sid) {
    if (spaces.has(sid)) return;
    watch(sid); onJoined([...spaces.keys()]);
  }
  function leave(sid) {
    spaces.get(sid)?.stop.forEach(f => f());
    spaces.delete(sid); onJoined([...spaces.keys()]); emitAll(); settle();
  }

  // A group keeps its own copy of each of its players, so an invited phone needs nothing else.
  function copyPlayers(batch, sid, ids) {
    const known = merged('players'), have = spaces.get(sid).players;
    for (const id of ids) if (!have[id] && known[id]) batch.set(at(sid, 'players', id), known[id]);
  }
  const homeOf = game => [...spaces.keys()].find(sid => spaces.get(sid).games[game]);

  async function write(kind, id, data) {
    if (kind === 'groups') {
      const isNew = !spaces.has(id);
      if (isNew) join(id);
      await loaded();
      const s = spaces.get(id); if (!s) return;
      const before = s.group?.players || [], gone = before.filter(p => !data.players.includes(p));
      const batch = writeBatch(fs);
      // Merge the player list so two phones adding someone at once both count.
      batch.set(at(id), { name: data.name, players: arrayUnion(...data.players) }, { merge: true });
      if (gone.length) batch.update(at(id), { players: arrayRemove(...gone) });
      copyPlayers(batch, id, data.players);
      s.group = { name: data.name, players: [...data.players] };
      return batch.commit();
    }
    await loaded();
    const batch = writeBatch(fs);
    if (kind === 'players') {
      const homes = [...spaces.keys()].filter(sid => spaces.get(sid).players[id] || spaces.get(sid).group?.players.includes(id));
      if (!homes.length) return;
      homes.forEach(sid => batch.set(at(sid, 'players', id), data));
    } else if (kind === 'games') {
      const { group: sid, ...body } = data, old = homeOf(id);
      if (!spaces.has(sid)) return;
      batch.set(at(sid, 'games', id), body);
      copyPlayers(batch, sid, data.players);
      if (old && old !== sid) {
        batch.delete(at(old, 'games', id));
        for (const [k, d] of Object.entries(spaces.get(old).live)) if (k.startsWith(id + '.')) {
          batch.set(at(sid, 'live', k), d); batch.delete(at(old, 'live', k));
        }
      }
    } else {
      const sid = homeOf(id.split('.')[0]);
      if (!sid) return;
      batch.set(at(sid, 'live', id), data);
    }
    return batch.commit();
  }
  async function erase(kind, id) {
    await loaded();
    const batch = writeBatch(fs);
    for (const [sid, s] of spaces) if (s[kind]?.[id]) batch.delete(at(sid, kind, id));
    return batch.commit();
  }

  // Deletes a group for everyone. Needs a connection, so that nothing is missed.
  async function remove(sid) {
    const found = await Promise.all(KINDS.map(k => getDocsFromServer(collection(fs, 'spaces', sid, k))));
    // The group goes first: if the rules refuse, nothing else has been touched.
    await deleteDoc(at(sid));
    const refs = found.flatMap(f => f.docs.map(d => d.ref));
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(fs);
      refs.slice(i, i + 400).forEach(r => batch.delete(r));
      await batch.commit();
    }
    leave(sid);
  }

  joined.forEach(watch);
  return {
    join, leave, remove,
    collection: kind => ({ onSnapshot(next, error) { listeners[kind] = { next, error }; if (failed) error(failed); else emit(kind); } }),
    doc: path => { const [kind, id] = path.split('/'); return { set: d => write(kind, id, d), delete: () => erase(kind, id) }; },
  };
}
