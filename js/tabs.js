class TabsManager {
    constructor() {
        this.tabs = [];
        this.activeTabId = null;
        this.deletedTabs = [];
        this.listeners = [];
    }

    // Subscribe to state changes
    subscribe(listener) {
        this.listeners.push(listener);
    }

    // Notify all listeners
    notify() {
        this.listeners.forEach(listener => listener({
            tabs: this.tabs,
            activeTabId: this.activeTabId,
            deletedTabs: this.deletedTabs
        }));
    }

    load(initialData) {
        if (initialData) {
            this.tabs = initialData.tabs || [];
            this.activeTabId = initialData.activeTabId || null;
            
            // Handle deletedTabs retention policy (30 days)
            const loadedDeletedTabs = initialData.deletedTabs || [];
            const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
            const now = Date.now();
            
            // Filter out tabs deleted more than 30 days ago
            this.deletedTabs = loadedDeletedTabs.filter(tab => {
                const age = now - (tab.deletedAt || now);
                return age <= thirtyDaysMs;
            });
            
            // if activeTabId is invalid, reset it
            if (this.activeTabId && !this.tabs.find(t => t.id === this.activeTabId)) {
                this.activeTabId = this.tabs.length > 0 ? this.tabs[0].id : null;
            }
        }
        this.notify();
    }

    addTab(title) {
        const id = 'tab_' + Date.now().toString(36) + Math.random().toString(36).substr(2);
        const newTab = {
            id,
            title,
            content: ''
        };
        this.tabs.push(newTab);
        this.activeTabId = id;
        this.notify();
        return id;
    }

    removeTab(id) {
        const index = this.tabs.findIndex(t => t.id === id);
        if (index > -1) {
            const tabToRemove = this.tabs[index];
            
            // Move to deletedTabs instead of just losing it
            this.deletedTabs.push({
                ...tabToRemove,
                deletedAt: Date.now()
            });

            this.tabs.splice(index, 1);
            if (this.activeTabId === id) {
                // select the previous tab or next tab
                if (this.tabs.length > 0) {
                    this.activeTabId = this.tabs[Math.max(0, index - 1)].id;
                } else {
                    this.activeTabId = null;
                }
            }
            this.notify();
        }
    }
    
    restoreTab(id) {
        const index = this.deletedTabs.findIndex(t => t.id === id);
        if (index > -1) {
            const tabToRestore = this.deletedTabs[index];
            this.deletedTabs.splice(index, 1);
            
            delete tabToRestore.deletedAt;
            this.tabs.push(tabToRestore);
            this.activeTabId = tabToRestore.id;
            this.notify();
        }
    }

    permanentlyDeleteTab(id) {
        const index = this.deletedTabs.findIndex(t => t.id === id);
        if (index > -1) {
            this.deletedTabs.splice(index, 1);
            this.notify();
        }
    }

    setActive(id) {
        if (this.tabs.find(t => t.id === id)) {
            this.activeTabId = id;
            this.notify();
        }
    }
    
    updateActiveTabContent(content) {
        const tab = this.tabs.find(t => t.id === this.activeTabId);
        if (tab) {
            tab.content = content;
            this.notify();
        }
    }
    
    setReminder(tabId, reminder) {
        const tab = this.tabs.find(t => t.id === tabId);
        if (tab) {
            tab.reminder = reminder;
            this.notify();
        }
    }

    clearReminder(tabId) {
        const tab = this.tabs.find(t => t.id === tabId);
        if (tab) {
            delete tab.reminder;
            this.notify();
        }
    }

    markReminderFired(tabId) {
        const tab = this.tabs.find(t => t.id === tabId);
        if (tab && tab.reminder) {
            tab.reminder.fired = true;
            this.notify();
        }
    }
    
    getActiveTab() {
        return this.tabs.find(t => t.id === this.activeTabId) || null;
    }
    
    getState() {
        return {
            tabs: this.tabs,
            activeTabId: this.activeTabId,
            deletedTabs: this.deletedTabs
        };
    }
}
