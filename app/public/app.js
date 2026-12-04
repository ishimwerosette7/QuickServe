const loginScreen = document.querySelector('#login-screen');
const application = document.querySelector('#application');
const loginForm = document.querySelector('#login-form');
const loginMessage = document.querySelector('#login-message');
const accountName = document.querySelector('#account-name');
const logoutButton = document.querySelector('#logout-button');
const authModeButton = document.querySelector('#auth-mode-button');
const authSubmit = document.querySelector('#auth-submit');
const fullNameLabel = document.querySelector('#full-name-label');
const accountRoleLabel = document.querySelector('#account-role-label');

const form = document.querySelector('#request-form');
const message = document.querySelector('#form-message');
const list = document.querySelector('#request-list');

const statusOptions = ['Pending', 'In Progress', 'Completed'];
let authMode = 'login';

function getSession() {
  try {
    return JSON.parse(localStorage.getItem('quickserve-session'));
  } catch (_error) {
    return null;
  }
}

function showApplication(session) {
  loginScreen.hidden = true;
  application.hidden = false;
  accountName.textContent = `${session.user.role} • ${session.user.email}`;
  loadRequests();
}

function showLogin() {
  application.hidden = true;
  loginScreen.hidden = false;
  loginForm.reset();
  authMode = 'login';
  fullNameLabel.hidden = true;
  accountRoleLabel.hidden = true;
  authSubmit.textContent = 'Sign in';
  authModeButton.textContent = 'Create a new account';
  loginMessage.textContent = '';
}

authModeButton.addEventListener('click', () => {
  if (authMode === 'login') {
    authMode = 'register';
    fullNameLabel.hidden = false;
    accountRoleLabel.hidden = false;
    authSubmit.textContent = 'Create account';
    authModeButton.textContent = 'Back to sign in';
    loginMessage.textContent = '';
  } else {
    showLogin();
  }
});

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(loginForm).entries());

  if (!data.email || !data.password) {
    loginMessage.textContent = 'Enter your email and password.';
    return;
  }

  try {
    if (authMode === 'register') {
      if (!data.full_name) {
        loginMessage.textContent = 'Enter your full name.';
        return;
      }

      loginMessage.textContent = 'Creating account...';
      const registerResponse = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: data.full_name,
          email: data.email,
          password: data.password,
          role: data.role
        })
      });
      const registerResult = await registerResponse.json();
      if (!registerResponse.ok) throw new Error(registerResult.error || 'Registration failed');
    }

    loginMessage.textContent = 'Signing in...';
    const loginResponse = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: data.email, password: data.password })
    });
    const loginResult = await loginResponse.json();
    if (!loginResponse.ok) throw new Error(loginResult.error || 'Login failed');

    localStorage.setItem('quickserve-session', JSON.stringify(loginResult));
    showApplication(loginResult);
  } catch (error) {
    loginMessage.textContent = error.message;
  }
});

logoutButton.addEventListener('click', () => {
  localStorage.removeItem('quickserve-session');
  showLogin();
});

function authHeaders(extra = {}) {
  const session = getSession();
  return session?.token
    ? { ...extra, Authorization: `Bearer ${session.token}` }
    : extra;
}

async function updateStatus(requestId, status, selectElement) {
  try {
    selectElement.disabled = true;
    const response = await fetch(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Status update failed');
    await loadRequests();
  } catch (error) {
    selectElement.disabled = false;
    alert(error.message);
  }
}

async function loadRequests() {
  const session = getSession();

  try {
    const response = await fetch('/api/requests', { headers: authHeaders() });
    if (response.status === 401) {
      localStorage.removeItem('quickserve-session');
      showLogin();
      return;
    }
    if (!response.ok) throw new Error('Request list could not be loaded');
    const requests = await response.json();

    if (requests.length === 0) {
      list.innerHTML = '<tr><td colspan="5">No requests have been submitted yet.</td></tr>';
      return;
    }

    list.replaceChildren();

    for (const request of requests) {
      const row = document.createElement('tr');

      for (const value of [request.id, request.requester_name, request.category, request.description]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      }

      const statusCell = document.createElement('td');

      if (session?.user?.role === 'IT Administrator') {
        const select = document.createElement('select');
        select.className = 'status-select';
        select.setAttribute('aria-label', `Status for request ${request.id}`);

        for (const status of statusOptions) {
          const option = document.createElement('option');
          option.value = status;
          option.textContent = status;
          option.selected = request.status === status;
          select.appendChild(option);
        }

        select.addEventListener('change', () => updateStatus(request.id, select.value, select));
        statusCell.appendChild(select);
      } else {
        const status = document.createElement('span');
        status.className = `status-badge status-${request.status.toLowerCase().replaceAll(' ', '-')}`;
        status.textContent = request.status;
        statusCell.appendChild(status);
      }

      row.appendChild(statusCell);
      list.appendChild(row);
    }
  } catch (_error) {
    list.innerHTML = '<tr><td colspan="5">Unable to load requests. Check the server.</td></tr>';
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  message.textContent = 'Sending...';

  try {
    const response = await fetch('/api/requests', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Submission failed');

    form.reset();
    message.textContent = `Request #${result.id} submitted successfully.`;
    await loadRequests();
  } catch (error) {
    message.textContent = error.message;
  }
});

document.querySelector('#refresh-button').addEventListener('click', loadRequests);

const session = getSession();
if (session?.token) showApplication(session);
else showLogin();
