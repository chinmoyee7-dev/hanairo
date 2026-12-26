const profiles = 'pailo_profiles';
const friendships = 'pailo_friends';
const messages = 'pailo_messages';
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
      profileReady = result(client.from(profiles).upsert({ id: userId, display_name: initialName || 'Pailo player' },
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
    await result(client.from(profiles).update({ flower_count: counts.flower, star_count: counts.star }).eq('id', userId));
  }

  function close() {
    if (!view) return;
    clearInterval(view.poll);
    view = null;
  }

  function open(body, userId, initialName) {
    close();
    if (!client || !userId) {
      body.append(element('p', 'form-note', 'Friends and chat will be available when Pailo connects to its online account service.'));
      return;
    }
    const current = view = { active: null, revision: 0, threadRevision: 0 };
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
      <div class="social-layout">
        <div><h2>Friends and requests</h2><div class="social-friends"></div></div>
        <section class="social-thread" aria-labelledby="social-thread-title" hidden>
          <h2 id="social-thread-title"></h2>
          <button type="button" class="secondary social-earlier" hidden>Earlier messages</button>
          <div class="social-messages" role="log" aria-label="Conversation"></div>
          <form class="social-inline" data-chat>
            <label>Message<input name="message" autocomplete="off" required maxlength="1200"></label>
            <button type="submit" class="primary">Send</button>
          </form>
        </section>
      </div>`;
    body.append(root);
    const status = root.querySelector('.social-status');
    const name = root.querySelector('[data-profile] input');
    const list = root.querySelector('.social-friends');
    const thread = root.querySelector('.social-thread');
    const log = root.querySelector('.social-messages');
    const earlier = root.querySelector('.social-earlier');
    const code = root.querySelector('[data-code] input');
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
    root.append(button('Sign out', () => run(() => result(client.auth.signOut({ scope: 'local' })))));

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
    formAction('[data-invite]', async form => {
      const friendCode = form.elements.code.value.trim().toLowerCase();
      if (!codePattern.test(friendCode) || friendCode === userId) throw Error('Enter a friend’s valid code.');
      await ensureProfile(userId, initialName);
      try {
        await result(client.from(friendships).insert({ sender_id: userId, recipient_id: friendCode }));
      } catch (error) {
        if (error.code === '23503') throw Error('That friend code couldn’t be found.');
        if (error.code === '23505') throw Error('You already have a friendship or pending request with this player.');
        throw error;
      }
      form.reset();
      await refreshFriends();
    }, 'Friend request sent.');

    function renderContact(friendship, contact) {
      const row = element('div', 'social-contact');
      if (friendship.accepted) {
        const label = contact?.display_name || 'Pailo player';
        const openChat = button(label, () => selectThread(friendship, label));
        openChat.setAttribute('aria-pressed', String(friendship.id === current.active));
        row.append(openChat, element('small', '', `🌼 ${contact?.flower_count ?? 0} flowers · ✦ ${contact?.star_count ?? 0} stars`));
      } else if (friendship.recipient_id === userId) {
        row.append(element('small', '', `Request from …${friendship.sender_id.slice(-8)}`),
          button('Accept', () => run(async () => {
            await result(client.from(friendships).update({ accepted: true }).eq('id', friendship.id));
            await refreshFriends();
          })),
          button('Decline', () => run(async () => {
            await result(client.from(friendships).delete().eq('id', friendship.id));
            await refreshFriends();
          })));
      } else {
        row.append(element('small', '', `Pending request to …${friendship.recipient_id.slice(-8)}`),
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
      const contacts = ids.length ? await result(client.from(profiles).select('id,display_name,flower_count,star_count').in('id', ids)) : [];
      if (!connected() || revision !== current.revision) return;
      const signature = JSON.stringify([entries, contacts, current.active]);
      if (signature === current.friendsSignature) return;
      current.friendsSignature = signature;
      const byId = new Map(contacts.map(contact => [contact.id, contact]));
      const rows = entries.map(entry => renderContact(entry, byId.get(partnerId(entry))));
      list.replaceChildren(...(rows.length ? rows : [element('p', 'form-note', 'Share your code to add a friend.')]));
    }

    function selectThread(friendship, label) {
      if (current.active === friendship.id) return;
      current.active = friendship.id;
      current.history = [];
      current.latest = [];
      current.latestSignature = '';
      earlier.hidden = true;
      root.querySelector('#social-thread-title').textContent = label;
      thread.hidden = false;
      log.replaceChildren();
      root.querySelector('[data-chat] input').value = '';
      root.querySelector('[data-chat] input').focus();
      run(async () => { await Promise.all([refreshFriends(), refreshThread()]); });
    }

    function drawMessages(entries, scroll) {
      const oldHeight = log.scrollHeight;
      const stickToBottom = log.scrollTop+log.clientHeight >= oldHeight-32;
      const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });
      log.replaceChildren(...entries.map(entry => {
        const bubble = element('div', entry.sender_id === userId ? 'message mine' : 'message');
        const stamp = new Date(entry.created_at);
        const date = element('time', '', time.format(stamp));
        date.dateTime = entry.created_at;
        bubble.append(element('span', '', entry.body), date);
        return bubble;
      }));
      if (scroll === 'earlier') log.scrollTop += log.scrollHeight-oldHeight;
      else if (stickToBottom) log.scrollTop = log.scrollHeight;
    }

    async function refreshThread() {
      if (!current.active) return;
      const id = current.active;
      const revision = ++current.threadRevision;
      const entries = await result(client.from(messages).select('id,sender_id,body,created_at')
        .eq('friendship_id', id).order('id', { ascending: false }).limit(41));
      if (!connected() || id !== current.active || revision !== current.threadRevision) return;
      const latest = entries.slice(0, 40).reverse();
      const signature = JSON.stringify(latest);
      if (signature === current.latestSignature) return;
      if (!current.history.length) earlier.hidden = entries.length < 41;
      current.latestSignature = signature;
      if (current.latest) {
        const oldest = latest[0]?.id;
        current.history.push(...current.latest.filter(entry => oldest && entry.id < oldest));
      }
      current.latest = latest;
      drawMessages([...current.history, ...latest]);
    }

    earlier.addEventListener('click', async () => {
      const id = current.active;
      const oldest = current.history[0]?.id || current.latest[0]?.id;
      if (!id || !oldest || earlier.disabled) return;
      earlier.disabled = true;
      try {
        await run(async () => {
          const entries = await result(client.from(messages).select('id,sender_id,body,created_at')
            .eq('friendship_id', id).lt('id', oldest).order('id', { ascending: false }).limit(41));
          if (!connected() || id !== current.active) return;
          earlier.hidden = entries.length < 41;
          current.history.unshift(...entries.slice(0, 40).reverse());
          drawMessages([...current.history, ...current.latest], 'earlier');
        });
      } finally { earlier.disabled = false; }
    });

    formAction('[data-chat]', async form => {
      const id = current.active;
      const message = form.elements.message.value.trim();
      if (!id || !message) return;
      await result(client.from(messages).insert({ friendship_id: id, sender_id: userId, body: message }));
      if (!connected() || id !== current.active) return;
      form.reset();
      await refreshThread();
    });

    run(async () => {
      await ensureProfile(userId, initialName);
      const profile = await result(client.from(profiles).select('display_name').eq('id', userId).single());
      if (!connected()) return;
      if (!name.value) name.value = profile.display_name;
      await refreshFriends();
      if (!connected()) return;
      current.poll = setInterval(() => {
        if (document.hidden) return;
        Promise.all([refreshFriends(), refreshThread()]).catch(() => {});
      }, 4000);
    });
  }

  return { publish, open, close };
}
