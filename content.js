(() => {
  let DOMAIN_CONFIG = {
    mode: 'whitelist',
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

  let maxVolumeMultiplier = 2; 

  
  async function loadSettings() {
    try {
      const result = await chrome.storage.sync.get('volumeSettings');
      if (result.volumeSettings) {
        const settings = result.volumeSettings;
        
        if (settings.maxVolume) {
          maxVolumeMultiplier = settings.maxVolume / 100;
        }
        
        if (settings.panelMode) {
          DOMAIN_CONFIG.mode = settings.panelMode;
        }
        
        if (settings.whitelist) {
          DOMAIN_CONFIG.whitelist = settings.whitelist;
        }
        
        if (settings.blacklist) {
          DOMAIN_CONFIG.blacklist = settings.blacklist;
        }
        
        console.log('Settings loaded:', {maxVolumeMultiplier, DOMAIN_CONFIG});
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  }

  function shouldShowPanel() {
    const hostname = window.location.hostname;
    console.log('Checking hostname:', hostname, 'Mode:', DOMAIN_CONFIG.mode);
    
    if (DOMAIN_CONFIG.mode === 'whitelist') {
      
      return DOMAIN_CONFIG.whitelist.some(domain => hostname.includes(domain));
    }
    
    if (DOMAIN_CONFIG.mode === 'blacklist') {
      
      return !DOMAIN_CONFIG.blacklist.some(domain => hostname.includes(domain));
    }
    
    
    return true;
  }

  const audioContext = new AudioContext();
  const elementGainMap = new WeakMap();
  let currentGain = 1;
  let isMuted = false;
  let panelVisible = true;
  let panelCollapsed = false;
  let savedGain = 1;

  function togglePanelVisibility() {
    panelVisible = !panelVisible;
    const panel = document.getElementById('volume-panel');
    if (panel) panel.style.display = panelVisible ? 'flex' : 'none';
  }

  function createPanel() {
    if (document.getElementById('volume-panel')) return;
    
    const panel = document.createElement('div');
    panel.id = 'volume-panel';
    panel.style.transition = 'all 0.2s ease';
    panel.innerHTML = `
      <button id="vol-down">−</button>
      <button id="toggle-mute">🔈</button>
      <button id="vol-up">+</button>
      <span id="vol-label">100%</span>
      <button id="toggle-panel" title="Hide/Show panel">👁️</button>
      <button id="collapse-panel" title="Collapse/Expand panel">➖</button>
    `;
    document.body.appendChild(panel);

    const volUp = document.getElementById('vol-up');
    const volDown = document.getElementById('vol-down');
    const toggleMuteBtn = document.getElementById('toggle-mute');
    const togglePanelBtn = document.getElementById('toggle-panel');
    const collapsePanelBtn = document.getElementById('collapse-panel');

    if (volUp) volUp.addEventListener('click', () => adjustVolume(0.05));
    if (volDown) volDown.addEventListener('click', () => adjustVolume(-0.05));
    if (toggleMuteBtn) toggleMuteBtn.addEventListener('click', toggleMute);
    if (togglePanelBtn) togglePanelBtn.addEventListener('click', togglePanelVisibility);
    if (collapsePanelBtn) collapsePanelBtn.addEventListener('click', toggleCollapsePanel);
    
    updateLabel();
  }

  function toggleCollapsePanel() {
    const panel = document.getElementById('volume-panel');
    if (!panel) return;

    panelCollapsed = !panelCollapsed;
    const collapseBtn = document.getElementById('collapse-panel');
    
    if (panelCollapsed) {
      panel.style.width = '40px';
      panel.style.height = '40px';
      if (collapseBtn) collapseBtn.textContent = '➕';
      
      Array.from(panel.children).forEach(el => {
        if (el.id !== 'collapse-panel') el.style.display = 'none';
      });
    } else {
      panel.style.width = '';
      panel.style.height = '';
      if (collapseBtn) collapseBtn.textContent = '➖';
      
      Array.from(panel.children).forEach(el => {
        if (el.id !== 'collapse-panel') el.style.display = 'inline-block';
      });
    }
  }

  function updateLabel() {
    const label = document.getElementById('vol-label');
    if (!label) return;
    label.textContent = isMuted ? 'MUTE' : Math.round(currentGain * 100) + '%';
    
    const btn = document.getElementById('toggle-mute');
    if (btn) btn.textContent = isMuted ? '🔇' : '🔈';
  }

  function attachToElement(el) {
    if (!el || elementGainMap.has(el)) return;
    try {
      const source = audioContext.createMediaElementSource(el);
      const gainNode = audioContext.createGain();
      gainNode.gain.value = currentGain;
      source.connect(gainNode).connect(audioContext.destination);
      elementGainMap.set(el, { gainNode });
      if (isMuted) gainNode.gain.value = 0;
    } catch {
      elementGainMap.set(el, { fallback: true });
      el.volume = isMuted ? 0 : Math.min(1, currentGain); 
    }
  }

  function applyVolume() {
    const medias = Array.from(document.querySelectorAll('audio,video'));
    medias.forEach(attachToElement);
    medias.forEach(el => {
      const entry = elementGainMap.get(el);
      if (!entry) return;
      if (entry.fallback) {
        
        el.volume = isMuted ? 0 : Math.min(1, currentGain);
      } else if (entry.gainNode) {
        
        entry.gainNode.gain.value = isMuted ? 0 : currentGain;
      }
    });
    updateLabel();
  }

  function adjustVolume(delta) {
    currentGain = Math.min(maxVolumeMultiplier, Math.max(0, currentGain + delta));
    isMuted = currentGain === 0;
    applyVolume();
  }

  function setVolume(value) {
    console.log('Setting volume:', value);
    currentGain = Math.min(maxVolumeMultiplier, Math.max(0, value));
    isMuted = currentGain === 0;
    applyVolume();
  }

  function toggleMute() {
    if (isMuted) {
      isMuted = false;
      currentGain = savedGain;
    } else {
      savedGain = currentGain;
      isMuted = true;
    }
    applyVolume();
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    try {
      if (msg.type === 'adjust') adjustVolume(msg.delta || 0);
      else if (msg.type === 'toggle_mute') toggleMute();
      else if (msg.type === 'set_volume') setVolume(msg.value);
      else if (msg.type === 'toggle_panel') togglePanelVisibility();
      else if (msg.type === 'get_state') sendResponse({value: currentGain, muted: isMuted});
      else if (msg.type === 'settings_updated') {
        
        loadSettings().then(() => {
          console.log('Settings reloaded');
        });
      }
      
      sendResponse({success: true});
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({success: false, error: error.message});
    }
    
    return true;
  });

  chrome.runtime.onMessage.addListener(msg => {
    if (msg.type === 'shortcut_toggle_panel') togglePanelVisibility();
  });

  const mo = new MutationObserver(muts => {
    muts.forEach(m => {
      m.addedNodes.forEach(n => {
        if (n.matches && (n.matches('audio') || n.matches('video'))) attachToElement(n);
        if (n.querySelectorAll) n.querySelectorAll('audio,video').forEach(attachToElement);
      });
    });
  });
  mo.observe(document.body, {childList: true, subtree: true});

  
  loadSettings().then(() => {
    if (shouldShowPanel()) {
      console.log('Creating panel');
      createPanel();
    }
    applyVolume();
  });

  function resumeAudioContext() {
    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }
  }
  
  window.addEventListener('click', resumeAudioContext, {once: true});
  window.addEventListener('keydown', resumeAudioContext, {once: true});
})();