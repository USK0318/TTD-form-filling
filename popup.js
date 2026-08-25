document.addEventListener('DOMContentLoaded', () => {
  // --- State Variables ---
  let pilgrims = [];
  let generalDetails = {};
  let currentEditingId = null;

  // --- DOM Elements ---
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  const pilgrimsList = document.getElementById('pilgrims-list');
  const pilgrimsEmpty = document.getElementById('pilgrims-empty');
  const btnAddPilgrim = document.getElementById('btn-add-pilgrim');
  const btnEmptyAdd = document.getElementById('btn-empty-add');
  const btnCloseDrawer = document.getElementById('btn-close-drawer');
  const btnCancelDrawer = document.getElementById('btn-cancel-drawer');
  const drawerContainer = document.getElementById('drawer-container');
  const drawerTitle = document.getElementById('drawer-title');
  const formPilgrim = document.getElementById('form-pilgrim');
  const formGeneral = document.getElementById('form-general');
  const btnAutofill = document.getElementById('btn-autofill');
  const selectedCountBadge = document.getElementById('selected-count-badge');
  const toast = document.getElementById('toast');

  // --- Initial Load ---
  loadData();

  // --- Tab Navigation ---
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      const activeContent = document.getElementById(tabId);
      activeContent.classList.add('active');
    });
  });

  // --- Data Loading and Storage Operations ---
  function loadData() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['pilgrims', 'generalDetails'], (result) => {
        pilgrims = result.pilgrims || [];
        generalDetails = result.generalDetails || {};
        
        renderPilgrims();
        populateGeneralForm();
        updateSelectedBadge();
      });
    } else {
      // Mock data for development and preview outside extension environment
      console.warn("Chrome storage not available, running in mock mode.");
      pilgrims = JSON.parse(localStorage.getItem('mock-pilgrims')) || [];
      generalDetails = JSON.parse(localStorage.getItem('mock-general')) || {};
      renderPilgrims();
      populateGeneralForm();
      updateSelectedBadge();
    }
  }

  function savePilgrims() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ pilgrims }, () => {
        updateSelectedBadge();
      });
    } else {
      localStorage.setItem('mock-pilgrims', JSON.stringify(pilgrims));
      updateSelectedBadge();
    }
  }

  // --- Pilgrim List Rendering ---
  function renderPilgrims() {
    pilgrimsList.innerHTML = '';
    
    if (pilgrims.length === 0) {
      pilgrimsEmpty.style.display = 'flex';
      pilgrimsList.style.display = 'none';
      return;
    }

    pilgrimsEmpty.style.display = 'none';
    pilgrimsList.style.display = 'block';

    // Count selected to calculate current dynamic order index
    let fillOrder = 1;

    pilgrims.forEach((pilgrim, index) => {
      const card = document.createElement('div');
      card.className = `pilgrim-card ${pilgrim.selected ? 'selected' : ''}`;
      card.dataset.id = pilgrim.id;

      // Calculate order suffix (1st, 2nd, 3rd, 4th...)
      let orderLabel = '';
      if (pilgrim.selected) {
        orderLabel = getOrdinalSuffix(fillOrder++);
      }

      card.innerHTML = `
        <label class="checkbox-container">
          <input type="checkbox" class="pilgrim-checkbox" ${pilgrim.selected ? 'checked' : ''}>
          <span class="checkmark"></span>
        </label>
        <div class="pilgrim-info">
          <div class="pilgrim-main">
            ${pilgrim.selected ? `<span class="pilgrim-order">${orderLabel}</span>` : ''}
            <span class="pilgrim-name">${escapeHTML(pilgrim.name)}</span>
          </div>
          <div class="pilgrim-meta">
            <span>Age: ${pilgrim.age}</span>
            <span class="pilgrim-divider"></span>
            <span>${pilgrim.gender}</span>
          </div>
   
        </div>
        <div class="pilgrim-actions">
          <button class="action-btn move-up-btn" title="Move Up" ${index === 0 ? 'disabled' : ''}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 15.75l7.5-7.5 7.5 7.5" />
            </svg>
          </button>
          <button class="action-btn move-down-btn" title="Move Down" ${index === pilgrims.length - 1 ? 'disabled' : ''}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
          <button class="action-btn edit-btn" title="Edit">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
            </svg>
          </button>
          <button class="action-btn delete-btn" title="Delete">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
          </button>
        </div>
      `;

      // --- Attach Card Event Listeners ---
      
      // Toggle selection checkbox
      const checkbox = card.querySelector('.pilgrim-checkbox');
      checkbox.addEventListener('change', (e) => {
        pilgrim.selected = e.target.checked;
        savePilgrims();
        renderPilgrims(); // Re-render to update the 1st/2nd order labels
      });

      // Move Up
      card.querySelector('.move-up-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (index > 0) {
          const temp = pilgrims[index];
          pilgrims[index] = pilgrims[index - 1];
          pilgrims[index - 1] = temp;
          savePilgrims();
          renderPilgrims();
        }
      });

      // Move Down
      card.querySelector('.move-down-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (index < pilgrims.length - 1) {
          const temp = pilgrims[index];
          pilgrims[index] = pilgrims[index + 1];
          pilgrims[index + 1] = temp;
          savePilgrims();
          renderPilgrims();
        }
      });

      // Edit Pilgrim
      card.querySelector('.edit-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        openDrawer(pilgrim);
      });

      // Delete Pilgrim
      card.querySelector('.delete-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Are you sure you want to delete ${pilgrim.name}?`)) {
          pilgrims.splice(index, 1);
          savePilgrims();
          renderPilgrims();
          showToast("Profile deleted.");
        }
      });

      pilgrimsList.appendChild(card);
    });
  }

  // --- Helper: Get Ordinal Suffix ---
  function getOrdinalSuffix(i) {
    const j = i % 10, k = i % 100;
    if (j === 1 && k !== 11) {
      return i + "st";
    }
    if (j === 2 && k !== 12) {
      return i + "nd";
    }
    if (j === 3 && k !== 13) {
      return i + "rd";
    }
    return i + "th";
  }

  function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
      tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag)
    );
  }

  function maskSensitiveId(value) {
    const id = String(value || '');
    if (id.length <= 4) return '****';
    return `${'*'.repeat(id.length - 4)}${id.slice(-4)}`;
  }

  // --- Drawer Control Actions ---
  function openDrawer(pilgrimToEdit = null) {
    currentEditingId = pilgrimToEdit ? pilgrimToEdit.id : null;
    
    if (pilgrimToEdit) {
      drawerTitle.textContent = "Edit Pilgrim";
      document.getElementById('pilgrim-id').value = pilgrimToEdit.id;
      document.getElementById('pilgrim-name').value = pilgrimToEdit.name;
      document.getElementById('pilgrim-age').value = pilgrimToEdit.age;
      document.getElementById('pilgrim-gender').value = pilgrimToEdit.gender;
      document.getElementById('pilgrim-id-type').value = pilgrimToEdit.idType;
      document.getElementById('pilgrim-id-num').value = pilgrimToEdit.idNum;
    } else {
      drawerTitle.textContent = "Add Pilgrim";
      formPilgrim.reset();
      document.getElementById('pilgrim-id').value = '';
    }
    
    drawerContainer.classList.add('active');
  }

  function closeDrawer() {
    drawerContainer.classList.remove('active');
    currentEditingId = null;
  }

  btnAddPilgrim.addEventListener('click', () => openDrawer());
  btnEmptyAdd.addEventListener('click', () => openDrawer());
  btnCloseDrawer.addEventListener('click', closeDrawer);
  btnCancelDrawer.addEventListener('click', closeDrawer);
  
  // Close drawer if clicking outside content
  drawerContainer.addEventListener('click', (e) => {
    if (e.target === drawerContainer) {
      closeDrawer();
    }
  });

  // --- Drawer Form Submit ---
  formPilgrim.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const id = document.getElementById('pilgrim-id').value;
    const pilgrimData = {
      id: id || Date.now().toString(),
      name: document.getElementById('pilgrim-name').value.trim(),
      age: parseInt(document.getElementById('pilgrim-age').value, 10),
      gender: document.getElementById('pilgrim-gender').value,
      idType: document.getElementById('pilgrim-id-type').value,
      idNum: document.getElementById('pilgrim-id-num').value.trim(),
      selected: id ? (pilgrims.find(p => p.id === id)?.selected ?? true) : true
    };

    if (id) {
      // Edit mode
      const idx = pilgrims.findIndex(p => p.id === id);
      if (idx !== -1) {
        pilgrims[idx] = pilgrimData;
        showToast("Pilgrim updated successfully!");
      }
    } else {
      // Add mode
      pilgrims.push(pilgrimData);
      showToast("Pilgrim added successfully!");
    }

    savePilgrims();
    renderPilgrims();
    closeDrawer();
  });

  // --- General Form Control ---
  function populateGeneralForm() {
    document.getElementById('gen-email').value = generalDetails.email || '';
    document.getElementById('gen-city').value = generalDetails.city || '';
    document.getElementById('gen-state').value = generalDetails.state || '';
    document.getElementById('gen-country').value = generalDetails.country || '';
    document.getElementById('gen-pincode').value = generalDetails.pincode || '';
  }

  formGeneral.addEventListener('submit', (e) => {
    e.preventDefault();
    
    generalDetails = {
      email: document.getElementById('gen-email').value.trim(),
      city: document.getElementById('gen-city').value.trim(),
      state: document.getElementById('gen-state').value.trim(),
      country: document.getElementById('gen-country').value.trim(),
      pincode: document.getElementById('gen-pincode').value.trim()
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ generalDetails }, () => {
        showToast("General details saved!");
      });
    } else {
      localStorage.setItem('mock-general', JSON.stringify(generalDetails));
      showToast("General details saved!");
    }
  });

  // --- Selection Badge Control ---
  function updateSelectedBadge() {
    const selectedCount = pilgrims.filter(p => p.selected).length;
    selectedCountBadge.textContent = `${selectedCount} selected`;
  }

  // --- Toast Notification Helper ---
  function showToast(message, isError = false) {
    toast.textContent = message;
    toast.className = 'toast'; // Reset
    if (isError) {
      toast.classList.add('error');
    }
    toast.classList.add('show');
    
    setTimeout(() => {
      toast.classList.remove('show');
    }, 2500);
  }

  // --- Autofill Action ---
  btnAutofill.addEventListener('click', () => {
    const selectedPilgrims = pilgrims.filter(p => p.selected);
    
    if (selectedPilgrims.length === 0) {
      showToast("Please select at least 1 pilgrim!", true);
      return;
    }

    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs || tabs.length === 0) {
          showToast("No active tab found.", true);
          return;
        }

        const activeTab = tabs[0];
        // Send a message to the content script of the active tab
        chrome.tabs.sendMessage(activeTab.id, {
          action: "autofill",
          pilgrims: selectedPilgrims,
          general: generalDetails
        }, (response) => {
          if (chrome.runtime.lastError) {
            showToast("Open TTD booking page first!", true);
          } else if (response && response.success) {
            showToast("Autofill initiated!");
          } else {
            showToast(response ? response.message : "Failed to communicate.", true);
          }
        });
      });
    } else {
      showToast("Autofill simulated! (Outside Chrome)", false);
      console.log("Autofill Data Sent:", { selectedPilgrims, generalDetails });
    }
  });
});
