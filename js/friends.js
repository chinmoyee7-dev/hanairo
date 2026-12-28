import { mascotAvatar } from './world.js';

const profiles = 'hanairo_profiles';
const friendships = 'hanairo_friends';
const players = 'hanairo_players';
const directoryPageSize = 24;
const codePattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, handler) {
  const node = element('button', 'secondary', text);
  node.type = 'button';
  node.addEventListener('click', handler);
  return node;
}

function playerLabel(name, mascotType) {
  const label = element('span', 'profile-identity');
  label.append(mascotAvatar(mascotType), element('strong', '', name));
  return label;
}

async function result(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

export function createFriends(client) {
  let view;
  let profileUser;
  let profileReady;

  function ensureProfile(userId, initialName) {
    if (profileUser !== userId) {
      profileUser = userId;
      profileReady = null;
    }
    if (!profileReady) {
      profileReady = result(client.from(profiles).upsert({ id: userId, display_name: initialName || 'Hanairo player' },
        { onConflict: 'id', ignoreDuplicates: true })).catch(error => {
        if (profileUser === userId) profileReady = null;
        throw error;
      });
    }
    return profileReady;
  }

  async function publish(userId, counts, initialName) {
    if (!client || !userId) return;
    await ensureProfile(userId, initialName);
    await result(client.from(profiles).update({ flower_count: counts.flower }).eq('id', userId));
  }

  async function getMascot(userId, localType, initialName) {
    await ensureProfile(userId, initialName);
    const read = () => result(client.from(profiles).select('mascot_type').eq('id', userId).single());
    const profile = await read();
    if (profile.mascot_type) return profile.mascot_type;
    const initialized = await result(client.from(profiles).update({ mascot_type: localType })
      .eq('id', userId).is('mascot_type', null).select('mascot_type').maybeSingle());
    return initialized?.mascot_type ?? (await read()).mascot_type;
  }

  async function setMascot(userId, type, initialName) {
    await ensureProfile(userId, initialName);
    await result(client.from(profiles).update({ mascot_type: type }).eq('id', userId));
  }

  function close() {
    if (!view) return;
    clearInterval(view.poll);
    view = null;
  }

  async function incoming(userId) {
    const rows = await result(client.from(friendships).select('sender_id').eq('recipient_id', userId).eq('accepted', false));
    if (!rows.length) return [];
    return result(client.from(players).select('id,display_name').in('id', rows.map(row => row.sender_id)));
  }

  function open(body, userId, initialName, openAccount, openCollection, onRequestsChanged) {
    close();
    if (!client || !userId) {
      body.append(element('p', 'form-note', 'Sign in to discover players, send friend requests, and discover their collections.'));
      body.append(button('Log in / Sign up', openAccount));
      return;
    }
    const current = view = { revision: 0 };
    const connected = () => view === current;
    const root = element('div', 'social-panel');
    root.innerHTML = `
      <div class="social-profile">
        <form class="social-inline" data-profile>
          <label>Display name<input required maxlength="40" name="name" autocomplete="nickname"></label>
          <button type="submit" class="secondary">Save</button>
        </form>
        <div class="social-inline" data-code>
          <label>Your friend code<input readonly aria-label="Your friend code"></label>
        </div>
      </div>
      <form class="social-inline" data-invite>
        <label>Add a friend<input name="code" required maxlength="36" placeholder="Paste their friend code"></label>
        <button type="submit" class="secondary">Send request</button>
      </form>
      <p class="social-status" role="status"></p>
      <section class="player-directory" aria-label="Find players">
        <h2>Find players</h2>
        <form class="social-inline" data-search>
          <label>Search by display name<input type="search" name="query" maxlength="40"></label>
          <button type="submit" class="secondary">Search</button>
        </form>
        <div class="social-directory"></div>
        <button type="button" class="secondary" data-more hidden>Show more players</button>
      </section>
      <section><h2>Friends and requests</h2><div class="social-friends"></div></section>`;
    body.append(root);
    const status = root.querySelector('.social-status');
    const name = root.querySelector('[data-profile] input');
    const list = root.querySelector('.social-friends');
    const code = root.querySelector('[data-code] input');
    const directory = root.querySelector('.social-directory');
    const more = root.querySelector('[data-more]');
    code.value = userId;
    root.querySelector('[data-code]').append(button('Copy code', async () => {
      try {
        await navigator.clipboard.writeText(code.value);
        status.textContent = 'Friend code copied.';
      } catch {
        code.focus();
        code.select();
        status.textContent = 'Copy the selected code to share it.';
      }
    }));

    async function run(action, success = '') {
      status.textContent = '';
      try {
        await action();
        if (connected() && success) status.textContent = success;
      } catch (error) {
        if (connected()) status.textContent = error.message || 'Could not connect. Try again.';
      }
    }

    function formAction(selector, action, success) {
      root.querySelector(selector).addEventListener('submit', async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const submit = form.querySelector('[type=submit]');
        if (submit.disabled) return;
        submit.disabled = true;
        try { await run(() => action(form), success); }
        finally { submit.disabled = false; }
      });
    }

    formAction('[data-profile]', async form => {
      const displayName = form.elements.name.value.trim();
      if (!displayName) throw Error('Enter a display name.');
      await ensureProfile(userId, initialName);
      await result(client.from(profiles).update({ display_name: displayName }).eq('id', userId));
    }, 'Display name saved.');
    async function sendRequest(friendId) {
      await ensureProfile(userId, initialName);
      try {
        await result(client.from(friendships).insert({ sender_id: userId, recipient_id: friendId }));
      } catch (error) {
        if (error.code === '23503') throw Error('That friend code couldn’t be found.');
        if (error.code === '23505') throw Error('You already have a friendship or pending request with this player.');
        throw error;
      }
      await refreshFriends();
    }
    formAction('[data-invite]', async form => {
      const friendCode = form.elements.code.value.trim().toLowerCase();
      if (!codePattern.test(friendCode) || friendCode === userId) throw Error('Enter a friend’s valid code.');
      await sendRequest(friendCode);
      form.reset();
    }, 'Friend request sent.');

    let playerRows = [], directoryQuery = '', directoryRevision = 0;
    let contactsById = new Map();
    function drawDirectory() {
      const available = playerRows.filter(player => !contactsById.has(player.id));
      directory.replaceChildren(...available.map(player => {
        const row = element('div', 'social-contact');
        row.append(playerLabel(player.display_name, player.mascot_type), button('Send request', event => {
          const requestButton = event.currentTarget;
          requestButton.disabled = true;
          run(() => sendRequest(player.id), 'Friend request sent.').finally(() => { requestButton.disabled = false; });
        }));
        return row;
      }));
      if (!available.length) directory.append(element('p', 'form-note', 'No new players on this page.'));
    }
    async function loadDirectory(reset) {
      const revision = ++directoryRevision;
      const from = reset ? 0 : playerRows.length;
      let query = client.from(players).select('id,display_name,mascot_type').neq('id', userId);
      if (directoryQuery) {
        const term = directoryQuery.replaceAll('\\', '\\\\').replace(/[%_]/g, '\\$&');
        query = query.ilike('display_name', `%${term}%`);
      }
      const rows = await result(query.order('display_name').order('id').range(from, from + directoryPageSize));
      if (!connected() || revision !== directoryRevision) return;
      playerRows = [...(reset ? [] : playerRows), ...rows.slice(0, directoryPageSize)];
      more.hidden = rows.length <= directoryPageSize;
      drawDirectory();
    }
    formAction('[data-search]', async form => {
      directoryQuery = form.elements.query.value.trim();
      await loadDirectory(true);
    });
    more.addEventListener('click', async () => {
      more.disabled = true;
      try { await run(() => loadDirectory(false)); }
      finally { more.disabled = false; }
    });

    function renderContact(friendship, contact) {
      const row = element('div', 'social-contact');
      const label = contact?.display_name || 'Hanairo player';
      if (friendship.accepted) {
        row.append(playerLabel(label, contact?.mascot_type), element('small', '', `🌼 ${contact?.flower_count ?? 0} flowers`),
          button('Visit garden', () => run(async () => {
            const entries = [];
            for (let from = 0;; from += 250) {
              const rows = await result(client.from('hanairo_rewards').select('reward_date,reward_type')
                .eq('user_id', partnerId(friendship)).eq('reward_type', 'flower').order('reward_date').range(from, from + 249));
              entries.push(...rows.map(row => ({date: row.reward_date, type: row.reward_type})));
              if (rows.length < 250) break;
            }
            if (connected()) openCollection(label, entries);
          })));
      } else if (friendship.recipient_id === userId) {
        row.append(playerLabel(`Request from ${label}`, contact?.mascot_type),
          button('Accept', () => run(async () => {
            await result(client.from(friendships).update({ accepted: true }).eq('id', friendship.id));
            await refreshFriends();
            onRequestsChanged();
          })),
          button('Decline', () => run(async () => {
            await result(client.from(friendships).delete().eq('id', friendship.id));
            await refreshFriends();
            onRequestsChanged();
          })));
      } else {
        row.append(playerLabel(`Pending request to ${label}`, contact?.mascot_type),
          button('Cancel', () => run(async () => {
            await result(client.from(friendships).delete().eq('id', friendship.id));
            await refreshFriends();
          })));
      }
      return row;
    }

    const partnerId = friendship => friendship.sender_id === userId ? friendship.recipient_id : friendship.sender_id;
    async function refreshFriends() {
      const revision = ++current.revision;
      const entries = await result(client.from(friendships).select('id,sender_id,recipient_id,accepted')
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`).order('id'));
      const ids = entries.filter(entry => entry.accepted).map(partnerId);
      const contacts = ids.length ? await result(client.from(profiles).select('id,display_name,flower_count,mascot_type').in('id', ids)) : [];
      const pendingIds = entries.filter(entry => !entry.accepted).map(partnerId);
      const pending = pendingIds.length ? await result(client.from(players).select('id,display_name,mascot_type').in('id', pendingIds)) : [];
      if (!connected() || revision !== current.revision) return;
      const signature = JSON.stringify([entries, contacts, pending]);
      if (signature === current.friendsSignature) return;
      current.friendsSignature = signature;
      const byId = new Map([...contacts, ...pending].map(contact => [contact.id, contact]));
      contactsById = new Map(entries.map(entry => [partnerId(entry), entry]));
      const rows = entries.map(entry => renderContact(entry, byId.get(partnerId(entry))));
      list.replaceChildren(...(rows.length ? rows : [element('p', 'form-note', 'Find a player above or share your friend code.')]));
      drawDirectory();
    }

    run(async () => {
      await ensureProfile(userId, initialName);
      const profile = await result(client.from(profiles).select('display_name').eq('id', userId).single());
      if (!connected()) return;
      if (!name.value) name.value = profile.display_name;
      await refreshFriends();
      await loadDirectory(true);
      if (!connected()) return;
      current.poll = setInterval(() => {
        if (document.hidden) return;
        refreshFriends().catch(() => {});
      }, 4000);
    });
  }

  async function leaderboard(body, userId, initialName, openAccount, openFriends) {
    if (!userId) {
      body.append(element('p', 'form-note', 'Sign in to see how you and your friends rank.'),
        button('Log in / Sign up', openAccount));
      return;
    }
    const root = element('section', 'leaderboard');
    const status = element('p', 'form-note', 'Loading rankings…');
    status.setAttribute('role', 'status');
    root.append(status);
    body.append(root);
    try {
      await ensureProfile(userId, initialName);
      const entries = await result(client.from(profiles).select('id,display_name,flower_count,mascot_type'));
      if (!root.isConnected) return;
      const total = entry => entry.flower_count;
      entries.sort((left, right) => total(right) - total(left) || left.display_name.localeCompare(right.display_name));
      const list = element('ol', 'ranking-list');
      list.setAttribute('aria-label', 'Friends ranked by flowers collected');
      let rank = 0;
      entries.forEach((entry, index) => {
        if (!index || total(entry) !== total(entries[index - 1])) rank = index + 1;
        const row = element('li', entry.id === userId ? 'ranking-row ranking-self' : 'ranking-row');
        row.value = rank;
        row.append(element('span', 'ranking-place', `#${rank}`),
          playerLabel(entry.display_name + (entry.id === userId ? ' (you)' : ''), entry.mascot_type),
          element('span', 'ranking-total', `${total(entry)} ${total(entry) === 1 ? 'flower' : 'flowers'}`));
        list.append(row);
      });
      status.textContent='Ranked by flowers collected.';
      root.append(list);
      if (entries.length === 1) root.append(button('Find friends', openFriends));
    } catch {
      if (root.isConnected) status.textContent='Could not load the leaderboard. Try opening it again.';
    }
  }

  return { publish, getMascot, setMascot, open, close, incoming, leaderboard };
}
