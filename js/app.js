/**
 * Main application entry point
 */
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Lucide Icons
    if (window.lucide) {
        window.lucide.createIcons();
    }
    
    // Store instances
    const appStore = new Store('tadween_data');
    const settingsStore = new Store('tadween_settings');
    
    // Core Modules
    const tabsManager = new TabsManager();
    const ui = new UIManager(tabsManager, appStore);
    
    // Settings configuration
    const defaultSettings = { lang: 'ar', theme: 'dark' };
    let settings = settingsStore.get() || defaultSettings;
    
    // DOM Elements for Settings
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsModal = document.getElementById('settingsModal');
    const closeBtn = settingsModal.querySelector('.close-modal');
    const langSelect = document.getElementById('langSelect');
    const themeSelect = document.getElementById('themeSelect');

    // DOM Elements for Trash
    const trashBtn = document.getElementById('trashBtn');
    const trashModal = document.getElementById('trashModal');
    const closeTrashBtn = document.getElementById('closeTrashBtn');

    // DOM Elements for Reminders
    const toolbarReminderBtn = document.getElementById('toolbarReminderBtn');
    const reminderModal = document.getElementById('reminderModal');
    const closeReminderBtn = document.getElementById('closeReminderBtn');
    const prioritySelect = document.getElementById('prioritySelect');
    const reminderDate = document.getElementById('reminderDate');
    const reminderTime = document.getElementById('reminderTime');
    const saveReminderBtn = document.getElementById('saveReminderBtn');
    const clearReminderBtn = document.getElementById('clearReminderBtn');
    
    // Load Saved State
    ui.applyLanguage(settings.lang);
    ui.applyTheme(settings.theme);
    langSelect.value = settings.lang;
    themeSelect.value = settings.theme;
    
    const savedData = appStore.get();
    tabsManager.load(savedData);
    
    // Settings Events
    settingsBtn.addEventListener('click', () => {
        settingsModal.classList.remove('hidden');
    });
    
    // Trash Events
    trashBtn.addEventListener('click', () => {
        trashModal.classList.remove('hidden');
    });

    // Reminder Events
    if(toolbarReminderBtn) {
        toolbarReminderBtn.addEventListener('click', () => {
            const activeTabId = tabsManager.activeTabId;
            if (activeTabId) {
                const activeTab = tabsManager.tabs.find(t => t.id === activeTabId);
                if (activeTab && activeTab.reminder) {
                    prioritySelect.value = activeTab.reminder.priority;
                    reminderDate.value = activeTab.reminder.date;
                    reminderTime.value = activeTab.reminder.time;
                } else {
                    prioritySelect.value = 'medium';
                    const now = new Date();
                    reminderDate.value = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                    reminderTime.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                }
                reminderModal.classList.remove('hidden');
            }
        });
    }

    if(closeReminderBtn) closeReminderBtn.addEventListener('click', () => reminderModal.classList.add('hidden'));

    if(saveReminderBtn) {
        saveReminderBtn.addEventListener('click', () => {
            const activeTabId = tabsManager.activeTabId;
            if (activeTabId && reminderDate.value && reminderTime.value) {
                tabsManager.setReminder(activeTabId, {
                    priority: prioritySelect.value,
                    date: reminderDate.value,
                    time: reminderTime.value,
                    fired: false
                });
                reminderModal.classList.add('hidden');
            }
        });
    }

    if(clearReminderBtn) {
        clearReminderBtn.addEventListener('click', () => {
            const activeTabId = tabsManager.activeTabId;
            if (activeTabId) {
                tabsManager.clearReminder(activeTabId);
                reminderModal.classList.add('hidden');
            }
        });
    }
    
    const closeModal = () => {
        settingsModal.classList.add('hidden');
        trashModal.classList.add('hidden');
        if(reminderModal) reminderModal.classList.add('hidden');
    };
    
    closeBtn.addEventListener('click', closeModal);
    closeTrashBtn.addEventListener('click', closeModal);
    
    // Close modal when clicking outside
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            closeModal();
        }
    });

    trashModal.addEventListener('click', (e) => {
        if (e.target === trashModal) {
            closeModal();
        }
    });

    if(reminderModal) {
        reminderModal.addEventListener('click', (e) => {
            if (e.target === reminderModal) {
                closeModal();
            }
        });
    }
    
    // Close modal with Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal();
        }
    });
    
    langSelect.addEventListener('change', (e) => {
        settings.lang = e.target.value;
        settingsStore.set(settings);
        ui.applyLanguage(settings.lang);
    });
    
    themeSelect.addEventListener('change', (e) => {
        settings.theme = e.target.value;
        settingsStore.set(settings);
        ui.applyTheme(settings.theme);
    });
});
