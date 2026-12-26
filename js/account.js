import { createClient } from '@supabase/supabase-js';

export function accountClient() {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env;
  if (!url || !key?.startsWith('sb_publishable_')) return null;
  return createClient(url, key, { auth: { detectSessionInUrl: false } });
}

export function connectAccount(client, onSession) {
  client?.auth.onAuthStateChange((_event, session) => onSession(session?.user ?? null));
}

export function renderAccount(client, body, user) {
  if (!client) {
    const notice = document.createElement('p');
    notice.textContent = 'Online accounts are unavailable here. You can play as a guest.';
    body.append(notice);
    return;
  }
  const gate = document.createElement('div');
  gate.className = 'account-content';
  body.append(gate);
  if (user) {
    const identity = document.createElement('p');
    identity.textContent = user.email || user.phone || 'Signed in';
    const detail = document.createElement('p');
    detail.className = 'form-note';
    detail.textContent = 'Earned flowers and stars are saved to this account.';
    const logout = document.createElement('button');
    logout.type = 'button';
    logout.className = 'secondary';
    logout.textContent = 'Log out';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    logout.addEventListener('click', async () => {
      logout.disabled = true;
      try {
        const {error} = await client.auth.signOut({scope: 'local'});
        if (error) throw error;
      } catch (error) {
        status.textContent = error.message || 'Could not log out. Try again.';
        logout.disabled = false;
      }
    });
    gate.append(identity, detail, logout, status);
    return;
  }
  let method = 'email';
  let phoneSignup = false;
  let verification = null;

  function render() {
    const email = method === 'email';
    gate.innerHTML = `
      <section class="account-card">
        <p>Sign in or create an account to save your flowers and stars, and chat with friends.</p>
        <div class="account-methods" role="group" aria-label="Sign-in method">
          <button type="button" class="secondary" data-method="email" aria-pressed="${email}">Email code</button>
          <button type="button" class="secondary" data-method="phone" aria-pressed="${!email}">Phone</button>
        </div>
        <form class="account-fields">
          ${verification ? `
            <label>Confirmation code<input name="code" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}"></label>
            <button type="submit" class="primary">Verify code</button>
            <button type="button" class="secondary" data-restart>Change ${email ? 'email' : 'phone number'}</button>` : email ? `
            <label>Email address<input name="email" required type="email" autocomplete="email" placeholder="you@example.com"></label>
            <button type="submit" class="primary">Send email code</button>` : `
            <label>Phone number<input name="phone" required type="tel" autocomplete="tel" placeholder="+91 98765 43210"></label>
            <label>Password<input name="password" required type="password" autocomplete="${phoneSignup ? 'new-password' : 'current-password'}" ${phoneSignup ? 'minlength="8" aria-describedby="password-help"' : ''}></label>
            ${phoneSignup ? '<p id="password-help" class="form-note">At least 8 characters, including a number and a special character.</p>' : ''}
            <button type="submit" class="primary">${phoneSignup ? 'Create account' : 'Sign in'}</button>
            <button type="button" class="secondary" data-phone-mode>${phoneSignup ? 'I already have an account' : 'Create a phone account'}</button>`}
        </form>
        <p class="account-message" role="status"></p>
      </section>`;
    gate.querySelectorAll('[data-method]').forEach(option => option.addEventListener('click', () => {
      method = option.dataset.method;
      verification = null;
      phoneSignup = false;
      render();
      gate.querySelector('input').focus();
    }));
    gate.querySelector('[data-phone-mode]')?.addEventListener('click', () => {
      phoneSignup = !phoneSignup;
      render();
      gate.querySelector('input').focus();
    });
    gate.querySelector('[data-restart]')?.addEventListener('click', () => {
      verification = null;
      render();
      gate.querySelector('input').focus();
    });
    gate.querySelector('form').addEventListener('submit', submit);
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const message = gate.querySelector('.account-message');
    const fields = new FormData(form);
    const phone = fields.get('phone')?.replace(/[\s().-]/g, '');
    const email = fields.get('email')?.trim();
    const password = fields.get('password');
    const controls = [...gate.querySelectorAll('button, input')];
    const needsCode = !verification && (method === 'email' || phoneSignup);
    if (method === 'phone' && !verification && !/^\+[1-9]\d{7,14}$/.test(phone)) {
      message.textContent = 'Include the country code, such as +91.';
      return;
    }
    if (method === 'phone' && phoneSignup && !verification &&
        (password.length < 8 || !/\d/.test(password) || !/[\p{P}\p{S}]/u.test(password) || new TextEncoder().encode(password).length > 72)) {
      message.textContent = 'Use 8 or more characters with a number and a special character. Keep it under 72 bytes.';
      return;
    }
    controls.forEach(control => { control.disabled = true; });
    message.textContent = needsCode ? 'Sending confirmation code…' : 'Signing in…';
    try {
      const result = verification
        ? await client.auth.verifyOtp({ ...verification, token: fields.get('code').trim() })
        : method === 'email' ? await client.auth.signInWithOtp({ email })
        : phoneSignup ? await client.auth.signUp({ phone, password, options: { channel: 'sms' } })
        : await client.auth.signInWithPassword({ phone, password });
      if (result.error) throw result.error;
      if (needsCode && !result.data.session) {
        verification = method === 'email' ? { email, type: 'email' } : { phone, type: 'sms' };
        if (!gate.isConnected) return;
        render();
        gate.querySelector('.account-message').textContent = method === 'email'
          ? 'Check your email for the confirmation code.' : 'Check your texts for the confirmation code.';
        gate.querySelector('input').focus();
      }
    } catch (error) {
      message.textContent = error.message || 'Could not sign in. Try again.';
    } finally {
      controls.forEach(control => { control.disabled = false; });
    }
  }

  render();
}
