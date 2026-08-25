let storedPilgrims = [];
let storedGeneralDetails = {};
let widgetElement = null;
let isExecuting = false;

init();

function init() {
  loadStorageAndRenderWidget();

  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local') loadStorageAndRenderWidget();
      });

      chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'autofill') {
          const pilgrims = request.pilgrims || [];
          const general = request.general || {};
          runAutofill(pilgrims, general).then(result => sendResponse(result)).catch(err => sendResponse({ success: false, message: err.message }));
          return true;
        }
      });
    }
  } catch (e) { /* extension context invalidated */ }
}

function loadStorageAndRenderWidget() {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['pilgrims', 'generalDetails', 'widgetCollapsed'], (result) => {
        if (chrome.runtime.lastError) return;
        storedPilgrims = result.pilgrims || [];
        storedGeneralDetails = result.generalDetails || {};
        const isCollapsed = result.widgetCollapsed === true;
        const activePilgrims = storedPilgrims.filter(p => p.selected);
        if (activePilgrims.length > 0 || Object.keys(storedGeneralDetails).length > 0) {
          renderFloatingWidget(activePilgrims, isCollapsed);
        } else {
          removeFloatingWidget();
        }
      });
    }
  } catch (e) { /* extension context invalidated */ }
}

function renderFloatingWidget(pilgrims, isCollapsed) {
  if (widgetElement) {
    updateWidgetContents(pilgrims);
    toggleWidgetCollapseState(isCollapsed);
    return;
  }

  const brandLogo = `<img class="ttd-autofill-logo-icon" src="${chrome.runtime.getURL('logo.svg')}" alt="">`;

  widgetElement = document.createElement('div');
  widgetElement.className = `ttd-autofill-widget ${isCollapsed ? 'ttd-collapsed' : ''}`;
  widgetElement.id = 'ttd-autofill-floating-widget';

  widgetElement.innerHTML = `
    <div class="ttd-autofill-header">
      <div class="ttd-autofill-logo-group">
        ${brandLogo}
        <span class="ttd-autofill-title">TTD Autofill</span>
      </div>
      <button class="ttd-autofill-toggle-btn" id="ttd-widget-minimize" title="Minimize">
        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>
    </div>
    <div class="ttd-autofill-body">
      <div class="ttd-autofill-pilgrims-section">
        <div class="ttd-autofill-section-title">Pilgrims to fill:</div>
        <div class="ttd-autofill-list" id="ttd-widget-list"></div>
      </div>
      <button class="ttd-autofill-execute-btn" id="ttd-widget-btn-fill">
        <svg class="ttd-autofill-btn-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="m5 12 4 4L19 6" />
        </svg>
        Autofill Form
      </button>
      <div class="ttd-autofill-status" id="ttd-widget-status">Ready</div>
    </div>
    <div class="ttd-autofill-collapsed-trigger" id="ttd-widget-collapsed-trigger" title="Expand TTD Autofill Assistant">
      ${brandLogo}
    </div>
  `;

  document.body.appendChild(widgetElement);
  updateWidgetContents(pilgrims);

  widgetElement.querySelector('#ttd-widget-minimize').addEventListener('click', (e) => {
    e.stopPropagation();
    saveWidgetCollapseState(true);
  });

  widgetElement.querySelector('#ttd-widget-collapsed-trigger').addEventListener('click', () => {
    saveWidgetCollapseState(false);
  });

  widgetElement.querySelector('#ttd-widget-btn-fill').addEventListener('click', () => {
    if (isExecuting) return;
    const activePilgrims = storedPilgrims.filter(p => p.selected);
    const statusEl = widgetElement.querySelector('#ttd-widget-status');
    const fillBtn = widgetElement.querySelector('#ttd-widget-btn-fill');
    statusEl.textContent = 'Filling...';
    statusEl.className = 'ttd-autofill-status';
    fillBtn.disabled = true;
    runAutofill(activePilgrims, storedGeneralDetails).then(res => {
      fillBtn.disabled = false;
      statusEl.textContent = res.success ? 'Autofill Complete!' : res.message;
      statusEl.classList.add(res.success ? 'ttd-success' : 'ttd-error');
    }).catch(err => {
      fillBtn.disabled = false;
      statusEl.textContent = err.message;
      statusEl.classList.add('ttd-error');
    });
  });
}

function removeFloatingWidget() {
  if (widgetElement) { widgetElement.remove(); widgetElement = null; }
}

function updateWidgetContents(pilgrims) {
  if (!widgetElement) return;
  const listEl = widgetElement.querySelector('#ttd-widget-list');
  listEl.innerHTML = '';
  if (pilgrims.length === 0) {
    listEl.innerHTML = '<div style="font-size:11px;color:#666;font-style:italic;">No pilgrims selected.</div>';
    return;
  }
  pilgrims.forEach((pilgrim, idx) => {
    const row = document.createElement('div');
    row.className = 'ttd-autofill-row';
    row.innerHTML = `<span class="ttd-autofill-row-order">${idx + 1}</span><span class="ttd-autofill-row-name">${escapeHTML(pilgrim.name)}</span><span class="ttd-autofill-row-meta">${pilgrim.age} \u2022 ${pilgrim.gender[0]}</span>`;
    listEl.appendChild(row);
  });
}

function toggleWidgetCollapseState(isCollapsed) {
  if (!widgetElement) return;
  widgetElement.classList.toggle('ttd-collapsed', isCollapsed);
}

function saveWidgetCollapseState(isCollapsed) {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ widgetCollapsed: isCollapsed }, () => {
        if (chrome.runtime.lastError) { toggleWidgetCollapseState(isCollapsed); return; }
        toggleWidgetCollapseState(isCollapsed);
      });
    } else {
      toggleWidgetCollapseState(isCollapsed);
    }
  } catch (e) {
    toggleWidgetCollapseState(isCollapsed);
  }
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, t => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[t] || t));
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runAutofill(pilgrims, general) {
  if (isExecuting) return { success: false, message: "Already running." };
  isExecuting = true;

  try {
    let scan = findFormElements();

    if (scan.names.length === 0 && !scan.general.email && !scan.general.city && !scan.general.state && !scan.general.pincode) {
      await sleep(800);
      scan = findFormElements();
    }

    if (scan.names.length === 0 && !scan.general.email && !scan.general.city && !scan.general.state && !scan.general.pincode) {
      isExecuting = false;
      return { success: false, message: "No form fields found on this page." };
    }

    if (scan.names.length > 0 && pilgrims.length > 0) {
      const fillCount = Math.min(pilgrims.length, scan.names.length, scan.ages.length);
      for (let i = 0; i < fillCount; i++) {
        const p = pilgrims[i];
        if (scan.names[i]) fillInputValue(scan.names[i], p.name);
        if (scan.ages[i]) fillInputValue(scan.ages[i], p.age.toString());
        if (scan.genders[i]) await setDropdownValue(scan.genders[i], p.gender);
        if (scan.proofs[i]) await setDropdownValue(scan.proofs[i], p.idType);
        if (scan.cardNos[i]) fillInputValue(scan.cardNos[i], p.idNum);
      }
    }

    if (general) {
      if (scan.general.email && general.email) fillInputValue(scan.general.email, general.email);
      if (scan.general.city && general.city) fillInputValue(scan.general.city, general.city);
      if (scan.general.state && general.state) fillInputValue(scan.general.state, general.state);
      if (scan.general.country && general.country) fillInputValue(scan.general.country, general.country);
      if (scan.general.pincode && general.pincode) fillInputValue(scan.general.pincode, general.pincode);
    }

    isExecuting = false;
    return { success: true, message: "Autofill completed successfully." };
  } catch (err) {
    isExecuting = false;
    return { success: false, message: `Autofill error: ${err.message}` };
  }
}

function findFormElements() {
  const allInputs = Array.from(document.querySelectorAll('input, select, mat-select, textarea'));

  const names = [], ages = [], genders = [], proofs = [], cardNos = [];
  let email = null, city = null, state = null, country = null, pincode = null;

  for (let i = 0; i < allInputs.length; i++) {
    const el = allInputs[i];
    if (el.closest('#ttd-autofill-floating-widget')) continue;

    const n = (el.getAttribute('name') || '').toLowerCase();
    const fc = (el.getAttribute('formcontrolname') || '').toLowerCase();
    const ph = (el.getAttribute('placeholder') || '').toLowerCase();

    if (n === 'fname' || n === 'name' || n === 'fullname' || n === 'pilgrimname' || n === 'p_name' || n === 'devotee' || n === 'devoteename') { names.push(el); continue; }
    if (n === 'age' || n === 'dob') { ages.push(el); continue; }
    if (n === 'gender' || n === 'sex' || n === 'pilgrimgender' || n === 'gendercode' || fc === 'gender' || fc === 'sex') { genders.push(el); continue; }
    if (n === 'photoidtype' || n === 'idtype' || n === 'idprooftype' || n === 'prooftype' || n === 'documenttype' || n === 'doctype' || fc === 'photoidtype' || fc === 'idtype' || fc === 'idprooftype') { proofs.push(el); continue; }
    if (n === 'idproofnumber' || n === 'proofnumber' || n === 'proofno' || n === 'cardno' || n === 'cardnumber' || n === 'idno' || n === 'idnumber' || fc === 'idproofnumber' || fc === 'proofnumber' || fc === 'cardno') { cardNos.push(el); continue; }
    if (n === 'email' || fc === 'email' || ph.includes('email')) { if (!email) email = el; continue; }
    if (n === 'city' || fc === 'city' || ph.includes('city')) { if (!city) city = el; continue; }
    if (n === 'state' || fc === 'state' || ph.includes('state')) { if (!state) state = el; continue; }
    if (n === 'country' || fc === 'country' || ph.includes('country')) { if (!country) country = el; continue; }
    if (n === 'pincode' || n === 'pin_code' || fc === 'pincode' || ph.includes('pincode')) { if (!pincode) pincode = el; continue; }
  }

  return { names, ages, genders, proofs, cardNos, general: { email, city, state, country, pincode } };
}

function fillInputValue(inputEl, value) {
  if (!inputEl) return;
  inputEl.focus();

  const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value') ||
                        Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value');
  if (nativeSetter && nativeSetter.set) {
    nativeSetter.set.call(inputEl, value);
  } else {
    inputEl.value = value;
  }

  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
  inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  inputEl.dispatchEvent(new Event('blur', { bubbles: true }));

  inputEl.classList.add('ttd-field-flash');
  setTimeout(() => inputEl.classList.remove('ttd-field-flash'), 500);
}

async function setDropdownValue(el, value) {
  if (!el) return;

  if (el.tagName === 'SELECT') {
    fillSelectValue(el, value);
    return;
  }

  el.scrollIntoView({ block: 'center', behavior: 'instant' });

  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  el.click();
  el.focus();

  await sleep(200);

  const val = value.toLowerCase().trim();
  const valClean = val.replace(/[^a-z0-9]/g, '');

  const listItems = document.querySelectorAll('li[class*="listItem"], li[class*="floatingDropdown"], ul li');
  for (let i = 0; i < listItems.length; i++) {
    const li = listItems[i];
    const text = li.textContent.trim().toLowerCase();
    const textClean = text.replace(/[^a-z0-9]/g, '');
    if (text === val || textClean === valClean) {
      li.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      li.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      li.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      li.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      li.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      li.click();
      await sleep(30);
      return;
    }
  }

  const fallback = document.querySelectorAll('[role="option"], mat-option, .option, .dropdown-item');
  for (let i = 0; i < fallback.length; i++) {
    const item = fallback[i];
    const text = item.textContent.trim().toLowerCase();
    const textClean = text.replace(/[^a-z0-9]/g, '');
    if (text === val || textClean === valClean || (text.includes(val) && val.length > 2) || (val.includes(text) && text.length > 2)) {
      item.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      item.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      item.click();
      await sleep(30);
      return;
    }
  }

  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new Event('blur', { bubbles: true }));
}

function fillSelectValue(selectEl, value) {
  const options = Array.from(selectEl.options);
  const val = value.toLowerCase().trim();

  let matched = options.find(opt => opt.value.toLowerCase() === val || opt.text.toLowerCase().trim() === val);
  if (!matched) matched = options.find(opt => opt.text.toLowerCase().includes(val));
  if (!matched) matched = options.find(opt => {
    const t = opt.text.toLowerCase().replace(/[^a-z0-9]/g, '');
    const v = val.replace(/[^a-z0-9]/g, '');
    return t.includes(v) || v.includes(t);
  });

  if (matched) selectEl.value = matched.value;
  selectEl.dispatchEvent(new Event('change', { bubbles: true }));
  selectEl.dispatchEvent(new Event('blur', { bubbles: true }));
  selectEl.classList.add('ttd-field-flash');
  setTimeout(() => selectEl.classList.remove('ttd-field-flash'), 500);
}
