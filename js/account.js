import { createClient } from '@supabase/supabase-js';
import { accountConfig } from './account-config.js';
import { mascotAvatar } from './world.js';

export function accountClient() {
  const url = import.meta.env.VITE_SUPABASE_URL || accountConfig.url;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || accountConfig.publishableKey;
  if (!url || !key?.startsWith('sb_publishable_')) return null;
  return createClient(url, key);
}

const emailRedirectTo = 'https://hanairo.pages.dev/';

export function takeAuthError() {
  const url = new URL(location.href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const params = hash.has('error_code') ? hash : url.searchParams;
  if (!params.has('error_code')) return '';
  const expired = params.get('error_code') === 'otp_expired';
  if (params === hash) url.hash = '';
  else for (const key of ['error', 'error_code', 'error_description']) url.searchParams.delete(key);
  history.replaceState(history.state, '', url);
  return expired ? 'That link expired. Use Forgot password to request a new one.' : 'That link could not be verified. Use Forgot password to request a new one.';
}

export function connectAccount(client, onSession, onRecovery) {
  let revision = 0;
  client?.auth.onAuthStateChange((event, session) => {
    const observed = ++revision;
    if (event === 'INITIAL_SESSION' && session?.access_token) {
      // Perform the server check after Supabase releases its auth callback lock.
      setTimeout(async () => {
        const {data, error} = await client.auth.getUser(session.access_token);
        if (observed !== revision) return;
        if (error?.code === 'user_not_found' || error?.code === 'session_not_found') {
          onSession(null);
          await client.auth.signOut({scope: 'local'});
          return;
        }
        onSession(data?.user ?? session.user);
      }, 0);
      return;
    }
    onSession(session?.user ?? null);
    if (event === 'PASSWORD_RECOVERY' && session) onRecovery();
  });
}

function passwordIsValid(password) {
  return password.length >= 8 && /\d/.test(password) && /[\p{P}\p{S}]/u.test(password) &&
    new TextEncoder().encode(password).length <= 72;
}

const passwordHelp = 'Use at least 8 characters, including a number and a special character.';

export function renderAccount(client, body, user, authError = '', recovering = false, onPasswordSet, mascotType) {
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
    identity.className = 'profile-identity';
    const identifier = document.createElement('span');
    identifier.textContent = user.email || user.phone || 'Signed in';
    identity.append(mascotAvatar(mascotType), identifier);
    const detail = document.createElement('p');
    detail.className = 'form-note';
    detail.textContent = 'Earned flowers are saved to this account.';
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
    gate.append(identity);
    if (user.email) {
      const passwordForm = document.createElement('form');
      passwordForm.className = 'account-fields';
      passwordForm.innerHTML = `
        <label>New password<input name="password" type="password" required minlength="8" autocomplete="new-password" aria-describedby="new-password-help"></label>
        <p class="form-note" id="new-password-help">${passwordHelp}</p>
        <button class="primary" type="submit">Set password</button>
        <p class="form-note" role="status"></p>`;
      const updateStatus = passwordForm.querySelector('[role=status]');
      const submitButton = passwordForm.querySelector('button');
      passwordForm.addEventListener('submit', async event => {
        event.preventDefault();
        const password = new FormData(passwordForm).get('password');
        if (!passwordIsValid(password)) {
          updateStatus.textContent = passwordHelp;
          return;
        }
        submitButton.disabled = true;
        try {
          const {error} = await client.auth.updateUser({password});
          if (error) throw error;
          passwordForm.reset();
          updateStatus.textContent = 'Password saved.';
          onPasswordSet?.();
        } catch (error) {
          updateStatus.textContent = error.message || 'Could not save the password. Try again.';
        } finally {
          submitButton.disabled = false;
        }
      });
      if (recovering) gate.append(passwordForm);
      else {
        const settings = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'Set or change password';
        settings.append(summary, passwordForm);
        gate.append(settings);
      }
    }
    gate.append(detail, logout, status);
    return;
  }
  let method = 'email';
  let mode = 'login';
  let verification = null;
  const identifiers = {email: '', phone: ''};

  function render() {
    const email = method === 'email';
    const signup = mode === 'signup';
    const recovery = mode === 'recovery';
    gate.innerHTML = `
      <section class="account-card">
        ${recovery ? '<p>Enter your account email to get a password reset link.</p>' : `
          <div class="account-modes" role="group" aria-label="Account action">
            <button type="button" class="secondary" data-mode="login" aria-pressed="${!signup}">Log in</button>
            <button type="button" class="secondary" data-mode="signup" aria-pressed="${signup}">Sign up</button>
          </div>
          <p>${signup ? 'Create an account to save flowers to your garden.' : 'Log in to open your garden and saved progress.'}</p>`}
        ${recovery || verification ? '' : `
        <div class="account-methods" role="group" aria-label="Sign-in method">
          <button type="button" class="secondary" data-method="email" aria-pressed="${email}">Email</button>
          <button type="button" class="secondary" data-method="phone" aria-pressed="${!email}">Phone</button>
        </div>`}
        <form class="account-fields">
          ${verification ? `
            <p class="form-note" data-code-destination></p>
            <label>Six-digit confirmation code<input class="account-code" name="code" required inputmode="numeric" autocomplete="one-time-code" minlength="6" maxlength="6" pattern="[0-9]{6}" placeholder="000000"></label>
            <button type="submit" class="primary">Verify code</button>
            <button type="button" class="secondary" data-restart>Request a new SMS code</button>` : `
            ${email ? '<label>Email address<input name="email" required type="email" autocomplete="email" placeholder="you@example.com"></label>' : '<label>Phone number<input name="phone" required type="tel" autocomplete="tel" placeholder="+91 98765 43210"></label>'}
            ${recovery ? '' : `<label>${signup ? 'Create password' : 'Password'}<input name="password" required type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" ${signup ? 'minlength="8" aria-describedby="password-help"' : ''}></label>`}
            ${signup ? `<p id="password-help" class="form-note">${passwordHelp}</p>
              <label>Confirm password<input name="confirmPassword" required type="password" autocomplete="new-password"></label>` : ''}
            ${recovery ? '' : '<label class="account-show-password"><input type="checkbox" data-show-password> Show password</label>'}
            <button type="submit" class="primary">${recovery ? 'Send reset link' : signup ? 'Create account' : 'Log in'}</button>
            <div class="account-links">
              ${recovery ? '<button type="button" class="secondary" data-mode="login">Back to login</button>' : ''}
              ${email && mode === 'login' ? '<button type="button" class="secondary" data-mode="recovery">Forgot password?</button>' : ''}
            </div>`}
        </form>
        <p class="account-message" role="status"></p>
      </section>`;
    const destination=gate.querySelector('[data-code-destination]');
    if(destination)destination.textContent=`Enter the code sent to ${verification.phone}.`;
    const identifier=gate.querySelector(`[name="${method}"]`);
    if(identifier)identifier.value=identifiers[method];
    const rememberIdentifier=()=>{if(identifier)identifiers[method]=identifier.value;};
    gate.querySelectorAll('[data-method]').forEach(option => option.addEventListener('click', () => {
      if(method===option.dataset.method)return;
      rememberIdentifier();
      method = option.dataset.method;
      verification = null;
      render();
      gate.querySelector('input').focus();
    }));
    gate.querySelectorAll('[data-mode]').forEach(option => option.addEventListener('click', () => {
      if(mode===option.dataset.mode)return;
      rememberIdentifier();
      mode = option.dataset.mode;
      verification = null;
      render();
      gate.querySelector('input').focus();
    }));
    gate.querySelector('[data-restart]')?.addEventListener('click', () => {
      verification = null;
      render();
      gate.querySelector('input').focus();
    });
    gate.querySelector('[data-show-password]')?.addEventListener('change',event=>{
      for(const field of gate.querySelectorAll('[name=password], [name=confirmPassword]')){
        field.type=event.target.checked?'text':'password';
      }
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
    const needsCode = !verification && method === 'phone' && mode === 'signup';
    const credentials = method === 'email' ? {email, password} : {phone, password};
    if(!verification)identifiers[method]=fields.get(method);
    if (method === 'phone' && !verification && !/^\+[1-9]\d{7,14}$/.test(phone)) {
      message.textContent = 'Include the country code, such as +91.';
      return;
    }
    if (mode === 'signup' && !verification && !passwordIsValid(password)) {
      message.textContent = passwordHelp + ' Keep it within 72 bytes.';
      return;
    }
    if(mode==='signup'&&!verification&&password!==fields.get('confirmPassword')){
      message.textContent='The passwords do not match.';
      form.elements.confirmPassword.focus();
      return;
    }
    controls.forEach(control => { control.disabled = true; });
    message.textContent = mode === 'recovery' ? 'Sending reset link…' :
      needsCode ? 'Sending SMS code…' : mode === 'signup' ? 'Creating account…' : 'Signing in…';
    try {
      const result = verification
        ? await client.auth.verifyOtp({ ...verification, token: fields.get('code').trim() })
        : mode === 'recovery' ? await client.auth.resetPasswordForEmail(email, {redirectTo: emailRedirectTo})
        : mode === 'signup' ? await client.auth.signUp({
          ...credentials,
          options: method === 'email' ? {emailRedirectTo} : {channel: 'sms'}
        })
        : await client.auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (mode === 'recovery') {
        message.textContent = 'If this email has an account, a password reset link is on its way.';
      } else if (needsCode && !result.data.session) {
        verification = { phone, type: 'sms' };
        if (!gate.isConnected) return;
        render();
        gate.querySelector('.account-message').textContent = 'Check your texts for the six-digit code.';
        gate.querySelector('input').focus();
      } else if (method === 'email' && mode === 'signup' && !result.data.session) {
        message.textContent = 'Check your email to confirm your account.';
      }
    } catch (error) {
      const friendlyErrors = {
        otp_expired: 'That code expired or was already used. Request a new code.',
        invalid_credentials: 'Check your email or phone number and password. Choose Sign up if you need a new account.',
        user_already_exists: 'That address already has an account. Log in or reset your password.',
        email_exists: 'That email already has an account. Log in or reset your password.',
        over_email_send_rate_limit: 'Please wait a minute before requesting another email.',
        email_address_not_authorized: 'Public email sign-up is waiting for an email sender to be configured.',
        phone_provider_disabled: 'SMS sign-up is waiting for a messaging provider.'
      };
      message.textContent = friendlyErrors[error.code] || error.message || 'Could not sign in. Try again.';
    } finally {
      controls.forEach(control => { control.disabled = false; });
    }
  }

  render();
  if (authError) gate.querySelector('.account-message').textContent = authError;
}
