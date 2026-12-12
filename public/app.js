const $ = selector => document.querySelector(selector);

let view = 'dashboard';
let data = { courses: [], students: [], assessments: [] };
let dataQuality = null;
let editing = null;

const titles = {
  dashboard: ['Dashboard', 'Track learning activity and assessment performance.'],
  courses: ['Courses', 'Create and manage your learning catalog.'],
  students: ['Students', 'Manage learner records and enrollment.'],
  assessments: ['Assessments', 'Create assessments and monitor results.']
};

const config = {
  courses: {
    fields: [
      ['title', 'Course title', 'text'],
      ['category', 'Category', 'text'],
      ['instructor', 'Instructor', 'text'],
      ['level', 'Level', 'select', ['Beginner', 'Intermediate', 'Advanced']],
      ['status', 'Status', 'select', ['Active', 'Draft']]
    ],
    columns: ['title', 'category', 'instructor', 'level', 'status']
  },
  students: {
    fields: [
      ['name', 'Student name', 'text'],
      ['email', 'Email', 'email'],
      ['course', 'Enrolled course', 'text'],
      ['status', 'Status', 'select', ['Active', 'Inactive']]
    ],
    columns: ['name', 'email', 'course', 'status']
  },
  assessments: {
    fields: [
      ['title', 'Assessment title', 'text'],
      ['course', 'Course', 'text'],
      ['dueDate', 'Due date', 'date'],
      ['totalMarks', 'Total marks', 'number']
    ],
    columns: ['title', 'course', 'dueDate', 'totalMarks']
  }
};

async function api(route, options = {}) {
  const response = await fetch('/api' + route, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = Array.isArray(payload.details)
      ? ': ' + payload.details.join(', ')
      : '';
    throw new Error((payload.error || 'Request failed') + details);
  }
  return payload;
}

async function load() {
  data = await api('/data');
  try {
    dataQuality = await api('/data-quality');
  } catch {
    dataQuality = null;
  }
  render();
}

function toast(message, duration = 2800) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('show');
  window.setTimeout(() => element.classList.remove('show'), duration);
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function render() {
  const [title, subtitle] = titles[view];
  $('#page-title').textContent = title;
  $('#page-subtitle').textContent = subtitle;
  $('#primary-action').style.display = view === 'dashboard' ? 'none' : 'inline-block';
  $('#primary-action').textContent = '＋ Add ' + view.slice(0, -1);
  document.querySelectorAll('.nav').forEach(button => {
    button.classList.toggle('active', button.dataset.view === view);
  });
  if (view === 'dashboard') dashboard();
  else tableView();
}

function dashboard() {
  const courseCount = data.courses.length;
  const studentCount = data.students.length;
  const assessmentCount = data.assessments.length;
  $('#content').innerHTML = `
    <div class="stats">
      <div class="stat"><span>Active courses</span><strong>${courseCount}</strong><em>Learning catalog</em></div>
      <div class="stat"><span>Total students</span><strong>${studentCount}</strong><em>Registered learners</em></div>
      <div class="stat"><span>Assessments</span><strong>${assessmentCount}</strong><em>Created assessments</em></div>
      <div class="stat"><span>Completion target</span><strong>85%</strong><em>Sample platform goal</em></div>
    </div>
    <div class="grid-two">
      <div class="panel">
        <h2>Recent courses</h2><p class="muted">Your current learning catalog</p>
        <div class="course-list">
          ${data.courses.slice(0, 5).map(course => `
            <div class="course-row"><b>${escapeHtml(course.title)}</b><span class="pill">${escapeHtml(course.level)}</span></div>
          `).join('') || '<div class="empty">No courses yet. Add your first course.</div>'}
        </div>
      </div>
      <div class="panel">
        <h2>Platform overview</h2><p class="muted">Current workspace records</p>
        <div class="course-row"><span>Courses created</span><b>${courseCount}</b></div>
        <div class="course-row"><span>Students enrolled</span><b>${studentCount}</b></div>
        <div class="course-row"><span>Assessments published</span><b>${assessmentCount}</b></div>
        <div class="progress" style="margin-top:18px"><span style="width:${Math.min(100, courseCount * 12)}%"></span></div>
      </div>
    </div>
    <div class="panel quality-panel">
      <div class="quality-heading">
        <div><h2>Data quality</h2><p class="muted">Validation and relationship checks across stored records</p></div>
        <strong class="quality-score">${dataQuality && dataQuality.overallScore !== null ? dataQuality.overallScore + '%' : '—'}</strong>
      </div>
      <div class="quality-metrics">
        <div><span>Records checked</span><b>${dataQuality ? dataQuality.totalRecords : 'Unavailable'}</b></div>
        <div><span>Valid records</span><b>${dataQuality ? dataQuality.validRecords : '—'}</b></div>
        <div><span>Issues found</span><b>${dataQuality ? dataQuality.issueCount : '—'}</b></div>
      </div>
      <p class="quality-note">${dataQuality && dataQuality.recommendations.length
        ? escapeHtml(dataQuality.recommendations[0])
        : dataQuality ? 'No data quality issues were detected.' : 'This report is unavailable for the current account.'}</p>
    </div>`;
}

function tableView() {
  const settings = config[view];
  const records = data[view];
  $('#content').innerHTML = `
    <div class="panel">
      <div class="table-toolbar">
        <h2>${titles[view][0]} <span class="record-count">· ${records.length} records</span></h2>
        <div class="data-actions">
          <button class="secondary" id="export-csv" type="button">↓ Export CSV</button>
          <label class="sr-only" for="duplicate-strategy">Duplicate import behavior</label>
          <select id="duplicate-strategy" class="toolbar-select" aria-label="Duplicate import behavior">
            <option value="skip">Skip duplicates</option>
            <option value="replace">Update duplicates</option>
            <option value="reject">Reject duplicates</option>
          </select>
          <button class="secondary" id="import-csv" type="button">↑ Import CSV</button>
          <input id="csv-file" class="visually-hidden" type="file" accept=".csv,text/csv">
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            ${settings.columns.map(column => `<th>${column.replace(/[A-Z]/g, match => ' ' + match).toUpperCase()}</th>`).join('')}
            <th>ACTIONS</th>
          </tr></thead>
          <tbody>
            ${records.map(record => `
              <tr>
                ${settings.columns.map(column => `<td>${escapeHtml(record[column] ?? '')}</td>`).join('')}
                <td><div class="actions">
                  <button data-edit="${escapeHtml(record.id)}">Edit</button>
                  <button data-delete="${escapeHtml(record.id)}">Delete</button>
                </div></td>
              </tr>
            `).join('') || `<tr><td colspan="${settings.columns.length + 1}" class="empty">No records yet. Use Add to create one.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;

  $('#content').querySelectorAll('[data-edit]').forEach(button => {
    button.onclick = () => openModal(records.find(record => record.id === button.dataset.edit));
  });
  $('#content').querySelectorAll('[data-delete]').forEach(button => {
    button.onclick = () => removeRecord(button.dataset.delete);
  });
  $('#export-csv').onclick = () => {
    window.location.assign('/api/export/' + encodeURIComponent(view));
  };
  $('#import-csv').onclick = () => $('#csv-file').click();
  $('#csv-file').onchange = event => {
    const file = event.target.files && event.target.files[0];
    if (file) importCsv(file, $('#duplicate-strategy').value);
    event.target.value = '';
  };
}

function openModal(record = null) {
  editing = record;
  const settings = config[view];
  $('#modal-title').textContent = (record ? 'Edit ' : 'Add ') + view.slice(0, -1);
  $('#form-fields').innerHTML = settings.fields.map(([name, label, type, options]) => `
    <div class="field">
      <label for="field-${name}">${label}</label>
      ${type === 'select'
        ? `<select id="field-${name}" name="${name}">${options.map(option =>
            `<option value="${option}" ${record?.[name] === option ? 'selected' : ''}>${option}</option>`
          ).join('')}</select>`
        : `<input id="field-${name}" name="${name}" type="${type}" value="${escapeHtml(record?.[name] ?? '')}" ${name === 'totalMarks' ? 'min="1"' : ''} required>`}
    </div>`
  ).join('');
  $('#modal-backdrop').classList.remove('hidden');
}

async function removeRecord(id) {
  if (!window.confirm('Delete this record?')) return;
  try {
    await api('/' + view + '/' + encodeURIComponent(id), { method: 'DELETE' });
    await load();
    toast('Record deleted');
  } catch (error) {
    toast(error.message);
  }
}

async function importCsv(file, duplicateStrategy) {
  if (file.size > 1024 * 1024) {
    toast('CSV file is larger than the 1 MiB upload limit');
    return;
  }
  try {
    const csv = await file.text();
    const preview = await api('/import/' + encodeURIComponent(view), {
      method: 'POST',
      body: JSON.stringify({ csv, duplicateStrategy })
    });
    if (preview.invalidRows > 0) {
      const examples = (preview.errors || []).slice(0, 3)
        .map(error => 'Row ' + error.line + ': ' + error.fields.join('; ')).join('\n');
      window.alert(
        'Import preview found ' + preview.invalidRows + ' invalid row(s).\n' +
        'No records were changed.\n\n' + examples
      );
      return;
    }
    const confirmed = window.confirm(
      'Import preview for ' + view + ':\n' +
      'New records: ' + preview.createdCount + '\n' +
      'Updates: ' + preview.updatedCount + '\n' +
      'Skipped duplicates: ' + preview.skippedCount + '\n\n' +
      'Apply these changes?'
    );
    if (!confirmed) return;
    const result = await api('/import/' + encodeURIComponent(view) + '?dryRun=false', {
      method: 'POST',
      body: JSON.stringify({ csv, duplicateStrategy })
    });
    await load();
    toast('Import complete: ' + result.createdCount + ' created, ' +
      result.updatedCount + ' updated, ' + result.skippedCount + ' skipped');
  } catch (error) {
    toast(error.message, 5000);
  }
}

$('#primary-action').onclick = () => openModal();
$('#close-modal').onclick = $('#cancel-modal').onclick = () => {
  $('#modal-backdrop').classList.add('hidden');
};
$('#entity-form').onsubmit = async event => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.target));
  if (view === 'assessments') body.totalMarks = Number(body.totalMarks);
  try {
    await api('/' + view + (editing ? '/' + encodeURIComponent(editing.id) : ''), {
      method: editing ? 'PUT' : 'POST',
      body: JSON.stringify(body)
    });
    $('#modal-backdrop').classList.add('hidden');
    await load();
    toast('Saved successfully');
  } catch (error) {
    toast(error.message, 5000);
  }
};

document.querySelectorAll('.nav').forEach(button => {
  button.onclick = () => {
    view = button.dataset.view;
    render();
  };
});
$('#logout').onclick = () => toast('Demo workspace signed out locally');
load().catch(error => toast(error.message, 5000));
