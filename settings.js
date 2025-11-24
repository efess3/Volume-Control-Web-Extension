const DEFAULT_SETTINGS = {
  maxVolume: 200,
  autoShowPanel: true,
  panelMode: 'whitelist',
  whitelist: [
    'youtube.com',
    'kick.com',
    'twitch.tv',
    'netflix.com',
    'spotify.com',
    'music.youtube.com'
  ],
  blacklist: [
    'example.com',
    'blocked-site.com'
  ]
};

let currentSettings = {...DEFAULT_SETTINGS};


async function loadSettings() {
  try {
    const result = await chrome.storage.sync.get('volumeSettings');
    if (result.volumeSettings) {
      currentSettings = {...DEFAULT_SETTINGS, ...result.volumeSettings};
    }
    updateUI();
  } catch (error) {
    console.error('Error loading settings:', error);
    showStatus('Error loading settings', 'error');
  }
}


async function saveSettings() {
  try {
    await chrome.storage.sync.set({volumeSettings: currentSettings});
    showStatus('Settings saved!', 'success');
    
    
    const tabs = await chrome.tabs.query({});
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, {
        type: 'settings_updated',
        settings: currentSettings
      }).catch(() => {}); 
    });
  } catch (error) {
    console.error('Error saving settings:', error);
    showStatus('Error saving settings', 'error');
  }
}


function updateUI() {
  document.getElementById('max-volume').value = currentSettings.maxVolume;
  document.getElementById('auto-show-panel').checked = currentSettings.autoShowPanel;
  document.getElementById('panel-mode').value = currentSettings.panelMode;
  
  renderList('whitelist', currentSettings.whitelist);
  renderList('blacklist', currentSettings.blacklist);
}


function renderList(type, domains) {
  const list = document.getElementById(`${type}-list`);
  list.innerHTML = '';
  
  domains.forEach(domain => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span>${domain}</span>
      <button class="btn-remove" data-type="${type}" data-domain="${domain}">Remove</button>
    `;
    list.appendChild(li);
  });
}


function addDomain(type) {
  const input = document.getElementById(`${type}-input`);
  const domain = input.value.trim().toLowerCase();
  
  if (!domain) {
    showStatus('Enter domain name', 'error');
    return;
  }
  
  
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
    showStatus('Invalid domain format (e.g. youtube.com)', 'error');
    return;
  }
  
  const list = type === 'whitelist' ? currentSettings.whitelist : currentSettings.blacklist;
  
  if (list.includes(domain)) {
    showStatus('This domain already exists in the list', 'error');
    return;
  }
  
  list.push(domain);
  renderList(type, list);
  input.value = '';
  showStatus(`Added ${domain}`, 'success');
}


function removeDomain(type, domain) {
  const list = type === 'whitelist' ? currentSettings.whitelist : currentSettings.blacklist;
  const index = list.indexOf(domain);
  
  if (index > -1) {
    list.splice(index, 1);
    renderList(type, list);
    showStatus(`Removed ${domain}`, 'success');
  }
}


function restoreDefaults() {
  if (confirm('Are you sure you want to restore default settings? This will overwrite current lists.')) {
    currentSettings = {...DEFAULT_SETTINGS};
    updateUI();
    showStatus('Default settings restored', 'success');
  }
}


function showStatus(message, type) {
  const status = document.getElementById('status');
  status.textContent = message;
  status.className = `status show ${type}`;
  
  setTimeout(() => {
    status.classList.remove('show');
  }, 3000);
}


document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  
  
  document.getElementById('save-settings').addEventListener('click', () => {
    currentSettings.maxVolume = parseInt(document.getElementById('max-volume').value);
    currentSettings.autoShowPanel = document.getElementById('auto-show-panel').checked;
    currentSettings.panelMode = document.getElementById('panel-mode').value;
    saveSettings();
  });
  
  
  document.getElementById('add-whitelist').addEventListener('click', () => addDomain('whitelist'));
  document.getElementById('whitelist-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addDomain('whitelist');
  });
  
  
  document.getElementById('add-blacklist').addEventListener('click', () => addDomain('blacklist'));
  document.getElementById('blacklist-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addDomain('blacklist');
  });
  
  
  document.getElementById('whitelist-list').addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-remove')) {
      removeDomain(e.target.dataset.type, e.target.dataset.domain);
    }
  });
  
  document.getElementById('blacklist-list').addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-remove')) {
      removeDomain(e.target.dataset.type, e.target.dataset.domain);
    }
  });
  
  
  document.getElementById('restore-defaults').addEventListener('click', restoreDefaults);
  
  
  document.getElementById('back-to-popup').addEventListener('click', () => {
    window.close();
  });
});