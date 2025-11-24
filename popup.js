document.addEventListener('DOMContentLoaded', async () => {
  const vol = document.getElementById('vol');
  const volOutput = document.getElementById('vol-output');
  const up = document.getElementById('up');
  const down = document.getElementById('down');
  const mute = document.getElementById('mute');
  const showPanel = document.getElementById('show-panel');
  const currentVol = document.getElementById('current-vol');
  const quickBtns = document.querySelectorAll('.quick');
  const openSettings = document.getElementById('open-settings');

  let maxVolume = 200;

  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  if (!tab) return;

  async function loadSettings() {
    try {
      const result = await chrome.storage.sync.get('volumeSettings');
      if (result.volumeSettings && result.volumeSettings.maxVolume) {
        maxVolume = result.volumeSettings.maxVolume;
        vol.max = maxVolume;
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  }

  await loadSettings();

  function sendMessageToContentScript(message) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tab.id, message, (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
        } else {
          resolve(response);
        }
      });
    });
  }

  function setValue(percent) {
    const v = Math.min(maxVolume / 100, Math.max(0, percent / 100));
    sendMessageToContentScript({type: 'set_volume', value: v});
    vol.value = Math.round(percent);
    volOutput.textContent = '' + Math.round(percent);
    currentVol.textContent = Math.round(percent) + '%';
  }

  function refresh() {
    sendMessageToContentScript({type: 'get_state'}).then(resp => {
      if (resp && typeof resp.value === 'number') {
        const percent = Math.round(resp.value * 100);
        vol.value = percent;
        volOutput.textContent = '' + percent;
        currentVol.textContent = percent + '%';
      }
    });
  }

  async function initializePopup() {
    try {
      console.log('Initializing popup...');
      const resp = await sendMessageToContentScript({type: 'get_state'});
      if (resp && typeof resp.value === 'number') {
        console.log('Current state:', resp);
        const percent = Math.round(resp.value * 100);
        vol.value = percent;
        volOutput.textContent = '' + percent;
        currentVol.textContent = percent + '%';
      } else {
        console.log('No response, setting default');
        setValue(100);
      }
    } catch (error) {
      console.log('Content script not ready, retrying...', error);
      setTimeout(initializePopup, 300);
    }
  }

  up.addEventListener('click', () => {
    sendMessageToContentScript({type: 'adjust', delta: 0.05}).then(refresh);
  });

  down.addEventListener('click', () => {
    sendMessageToContentScript({type: 'adjust', delta: -0.05}).then(refresh);
  });

  vol.addEventListener('input', () => setValue(vol.value));

  mute.addEventListener('click', () => {
    sendMessageToContentScript({type: 'toggle_mute'}).then(refresh);
  });

  quickBtns.forEach(btn => {
    btn.addEventListener('click', () => setValue(parseInt(btn.dataset.value)));
  });

  showPanel.addEventListener('click', () => {
    sendMessageToContentScript({type: 'toggle_panel'});
  });

  openSettings.addEventListener('click', () => {
    chrome.tabs.create({url: 'settings.html'});
  });

  initializePopup();
});