// ---- Page configuration: one entry per tab -------------------------------
// type 'select' fields get a drop-down filled from /api/options (source = key in that response)
const PAGES = {
  students: {
    title: 'Students',
    api: '/api/students',
    columns: [
      ['fullName', 'Name'], ['gender', 'Gender'], ['email', 'Email'], ['dob', 'Date of birth'], ['className', 'Class'],
    ],
    fields: [
      { key: 'fullName', label: 'Full name', type: 'text', required: true },
      { key: 'gender', label: 'Gender', type: 'select', source: 'genders', required: true },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'dob', label: 'Date of birth', type: 'date' },
      { key: 'classId', label: 'Class', type: 'select', source: 'classes' },
    ],
  },
  teachers: {
    title: 'Teachers',
    api: '/api/teachers',
    columns: [['fullName', 'Name'], ['email', 'Email'], ['phone', 'Phone']],
    fields: [
      { key: 'fullName', label: 'Full name', type: 'text', required: true },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone', type: 'text' },
    ],
  },
  classes: {
    title: 'Classes',
    api: '/api/classes',
    columns: [['name', 'Class'], ['room', 'Room'], ['teacherName', 'Teacher']],
    fields: [
      { key: 'name', label: 'Class name', type: 'text', required: true },
      { key: 'room', label: 'Room', type: 'text' },
      { key: 'teacherId', label: 'Teacher', type: 'select', source: 'teachers' },
    ],
  },
  attendance: {
    title: 'Attendance',
    api: '/api/attendance',
    columns: [['date', 'Date'], ['studentName', 'Student'], ['className', 'Class'], ['status', 'Status', 'badge']],
    fields: [
      { key: 'date', label: 'Date', type: 'date', required: true, today: true },
      { key: 'studentId', label: 'Student', type: 'select', source: 'students', required: true },
      { key: 'classId', label: 'Class', type: 'select', source: 'classes', required: true },
      { key: 'status', label: 'Status', type: 'select', source: 'statuses', required: true },
    ],
  },
  accounts: {
    title: 'Accounts',
    api: '/api/users',
    adminOnly: true,
    accounts: true,
    columns: [
      ['fullName', 'Name'], ['email', 'Email'], ['signIn', 'Sign-in'], ['role', 'Role'],
    ],
    fields: [
      { key: 'fullName', label: 'Full name', type: 'text', required: true },
      { key: 'email', label: 'Email', type: 'email', required: true },
      { key: 'role', label: 'Role', type: 'select', source: 'roles', required: true },
      { key: 'password', label: 'Password', type: 'password', required: true, optionalOnEdit: true },
    ],
  },
};

// ---- State & helpers -----------------------------------------------------
const $ = (id) => document.getElementById(id);
let current = 'students';
let rows = [];
let options = {};
let editingId = null;
let currentUser = null;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const c of children) node.append(c);
  return node;
}

async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !String(url).startsWith('/api/auth/')) {
    currentUser = null;
    showAuth('Your session ended. Please sign in again.');
    throw new Error('Please sign in');
  }
  if (!res.ok) throw new Error((data.errors || ['Request failed']).join('\n'));
  return data;
}

function showMessage(text, isError = false) {
  const box = $('message');
  box.textContent = text;
  box.className = 'message' + (isError ? ' error' : '');
  box.hidden = false;
  setTimeout(() => (box.hidden = true), 3500);
}

function showAuth(message) {
  $('app').classList.remove('open');
  $('authScreen').classList.add('open');
  const box = $('authError');
  if (message) {
    box.textContent = message;
    box.hidden = false;
  } else {
    box.textContent = '';
    box.hidden = true;
  }
}

function requestedView() {
  const view = new URLSearchParams(location.search).get('view');
  if (view && PAGES[view] && (!PAGES[view].adminOnly || currentUser.role === 'admin')) return view;
  return 'students';
}

function enterApp() {
  $('inPassword').value = '';
  $('upPassword').value = '';
  $('upConfirm').value = '';
  $('authScreen').classList.remove('open');
  $('app').classList.add('open');
  current = requestedView();
  history.replaceState({}, '', '/?view=' + current);
  renderAccount();
  buildNav();
  load();
}

function renderAccount() {
  $('account').replaceChildren(
    el('span', { className: 'who', textContent: currentUser.fullName }),
    el('span', { className: 'role ' + currentUser.role, textContent: currentUser.role === 'admin' ? 'Admin' : 'Operation' }),
    el('button', { type: 'button', className: 'signout', textContent: 'Sign out', onclick: logout })
  );
}

async function logout() {
  try { await api('/api/auth/logout', 'POST'); } catch (err) { /* leave the app either way */ }
  currentUser = null;
  showAuth('');
}

function setAuthMode(mode) {
  $('signInForm').hidden = mode !== 'in';
  $('signUpForm').hidden = mode !== 'up';
  $('showSignIn').classList.toggle('active', mode === 'in');
  $('showSignUp').classList.toggle('active', mode === 'up');
  $('authError').hidden = true;
}

function optionList(source) {
  if (source === 'roles') return [{ value: 'admin', label: 'Admin' }, { value: 'operation', label: 'Operation' }];
  return (options[source] || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : { value: o.id, label: o.label }));
}

function canWriteRecords() {
  return currentUser.role === 'admin' || currentUser.role === 'operation';
}

function pageKeys() {
  const keys = ['students', 'teachers', 'classes', 'attendance', 'approvals'];
  if (currentUser.role === 'admin') keys.push('history', 'accounts');
  return keys;
}

function signInMethod(user) {
  if (user.google && user.hasPassword) return 'Google and password';
  if (user.google) return 'Google';
  return 'Password';
}

// ---- Navigation ----------------------------------------------------------
function buildNav() {
  const nav = $('nav');
  nav.replaceChildren();
  for (const key of pageKeys()) {
    if (key === 'history') {
      nav.append(el('a', { href: '/history', textContent: 'History' }));
      continue;
    }
    if (key === 'approvals') {
      nav.append(el('a', { href: '/approvals', textContent: currentUser.role === 'admin' ? 'Approvals' : 'Pending' }));
      continue;
    }
    const b = el('button', { type: 'button', textContent: PAGES[key].title });
    if (key === current) b.classList.add('active');
    b.onclick = () => {
      current = key;
      $('search').value = '';
      history.replaceState({}, '', '/?view=' + key);
      buildNav();
      load();
    };
    nav.append(b);
  }
}

// ---- Loading & rendering -------------------------------------------------
async function load() {
  const page = PAGES[current];
  $('title').textContent = page.title;
  const canWrite = page.accounts ? currentUser.role === 'admin' : canWriteRecords();
  $('addBtn').hidden = !canWrite;
  $('accessNote').hidden = currentUser.role !== 'operation' || page.accounts;
  try {
    const me = await api('/api/auth/me');
    if (!me.user) { showAuth('Please sign in'); return; }
    const roleChanged = currentUser.role !== me.user.role;
    currentUser = me.user;
    if (roleChanged) {
      if (page.adminOnly && currentUser.role !== 'admin') current = 'students';
      renderAccount();
      buildNav();
      return load();
    }
    if (!page.accounts) options = await api('/api/options');
    rows = await api(page.api);
    draw();
  } catch (err) {
    if (!$('app').classList.contains('open')) return;
    showMessage(err.message, true);
  }
}

function draw() {
  render();
}

function render() {
  const page = PAGES[current];
  const q = $('search').value.toLowerCase();
  const data = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  const wrap = $('tableWrap');
  const canWrite = PAGES[current].accounts ? currentUser.role === 'admin' : canWriteRecords();

  if (!data.length) { wrap.replaceChildren(el('div', { className: 'empty', textContent: 'No records found.' })); return; }

  const table = el('table');
  const head = el('tr');
  const tbody = el('tbody');

  page.columns.forEach(([, label]) => head.append(el('th', { textContent: label })));
    if (canWrite) head.append(el('th', { textContent: 'Actions' }));
    for (const r of data) {
      const tr = el('tr');
      for (const [key, label, kind] of page.columns) {
        const td = el('td');
        td.dataset.label = label;
        let text = r[key] ?? '';
        if (key === 'role') text = r.role === 'admin' ? 'Admin' : 'Operation';
        if (key === 'signIn') text = signInMethod(r);
        if (kind === 'badge') td.append(el('span', { className: 'badge ' + text, textContent: text }));
        else td.textContent = text;
        tr.append(td);
      }
      if (canWrite) {
        const actions = el('td', { className: 'actions' });
        actions.dataset.label = 'Actions';
        actions.append(
          el('button', { type: 'button', className: 'small', textContent: 'Edit', onclick: () => openForm(r) })
        );
        if (!(page.accounts && r.id === currentUser.id)) {
          actions.append(
            el('button', { type: 'button', className: 'small danger', textContent: 'Delete', onclick: () => remove(r) })
          );
        }
        tr.append(actions);
      }
      tbody.append(tr);
    }

  table.append(el('thead', {}, head), tbody);
  wrap.replaceChildren(table);
}

// ---- Create / edit form --------------------------------------------------
function openForm(record) {
  const page = PAGES[current];
  editingId = record ? record.id : null;
  $('formTitle').textContent = (record ? 'Edit ' : 'Add ') + page.title.replace(/s$/, '');
  $('formErrors').hidden = true;

  const box = $('fields');
  box.replaceChildren();
  for (const f of page.fields) {
    const optional = record && f.optionalOnEdit;
    box.append(el('label', {
      textContent: (optional ? f.label + ' (leave blank to keep)' : f.label + (f.required ? ' *' : '')),
      htmlFor: 'f_' + f.key,
    }));
    let input;
    if (f.type === 'select') {
      input = el('select', { id: 'f_' + f.key });
      input.append(el('option', { value: '', textContent: '-- Select --' }));
      for (const o of optionList(f.source)) input.append(el('option', { value: o.value, textContent: o.label }));
    } else {
      input = el('input', { id: 'f_' + f.key, type: f.type });
      if (f.type === 'password') {
        input.autocomplete = 'new-password';
        if (!optional) input.minLength = 8;
      }
    }
    if (optional) input.required = false;
    else if (f.required) input.required = true;
    let value = record ? record[f.key] : '';
    if (f.type === 'password') value = '';
    if (!record && f.today) value = new Date().toISOString().slice(0, 10);
    input.value = value ?? '';
    box.append(input);
  }
  $('dialog').showModal();
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const page = PAGES[current];
  const body = {};
  for (const f of page.fields) {
    const val = $('f_' + f.key).value;
    if (f.optionalOnEdit && editingId && !val) continue;
    body[f.key] = val;
  }
  try {
    const result = editingId
      ? await api(`${page.api}/${editingId}`, 'PUT', body)
      : await api(page.api, 'POST', body);
    $('dialog').close();
    if (result.pending) showMessage('Submitted for admin approval');
    else showMessage(editingId ? 'Updated successfully' : 'Created successfully');
    load();
  } catch (err) {
    $('formErrors').textContent = err.message;
    $('formErrors').hidden = false;
  }
});

async function remove(record) {
  if (!confirm('Delete this record?')) return;
  try {
    const result = await api(`${PAGES[current].api}/${record.id}`, 'DELETE');
    showMessage(result.pending ? 'Delete submitted for admin approval' : 'Deleted');
    load();
  } catch (err) {
    showMessage(err.message, true);
  }
}

$('addBtn').onclick = () => openForm(null);
$('cancelBtn').onclick = () => $('dialog').close();
$('search').oninput = draw;

$('showSignIn').onclick = () => setAuthMode('in');
$('showSignUp').onclick = () => setAuthMode('up');
$('googleBtn').onclick = () => { location.href = '/auth/google'; };

$('signInForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { user } = await api('/api/auth/login', 'POST', {
      email: $('inEmail').value,
      password: $('inPassword').value,
    });
    currentUser = user;
    enterApp();
  } catch (err) {
    showAuth(err.message);
  }
});

$('signUpForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if ($('upPassword').value !== $('upConfirm').value) {
    showAuth('Passwords do not match');
    return;
  }
  try {
    const { user } = await api('/api/auth/register', 'POST', {
      fullName: $('upName').value,
      email: $('upEmail').value,
      password: $('upPassword').value,
    });
    currentUser = user;
    enterApp();
  } catch (err) {
    showAuth(err.message);
  }
});

async function boot() {
  const params = new URLSearchParams(location.search);
  const authError = params.get('authError');
  if (authError) history.replaceState({}, '', location.pathname);
  try {
    const cfg = await api('/api/auth/config');
    $('googleBtn').hidden = !cfg.google;
    $('emailDivider').hidden = !cfg.google;
    const { user } = await api('/api/auth/me');
    if (user) {
      currentUser = user;
      enterApp();
      return;
    }
  } catch (err) {
    showAuth(err.message);
    return;
  }
  showAuth(authError || '');
}

boot();
