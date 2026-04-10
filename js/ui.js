class UIManager {
    constructor(tabsManager, store) {
        this.tabsManager = tabsManager;
        this.store = store;
        
        // DOM Elements
        this.tabsList = document.getElementById('tabsList');
        this.newTabBtn = document.getElementById('newTabBtn');
        this.editor = document.getElementById('editor');
        this.emptyState = document.getElementById('emptyState');
        this.emptyStateBtn = document.getElementById('emptyStateBtn');
        
        // Reminder/Mention DOM
        this.mentionPopup = document.getElementById('mentionPopup');
        this.mentionList = document.getElementById('mentionList');
        this.editorToolbar = document.getElementById('editorToolbar');
        this.mentionsChipsContainer = document.getElementById('mentionsChipsContainer');
        this.toolbarReminderIcon = document.getElementById('toolbarReminderIcon');
        this.reminderSummaryText = document.getElementById('reminderSummaryText');
        this.toastContainer = document.getElementById('toastContainer');
        
        this.currentMentionContext = null;
        
        setInterval(() => this.checkReminders(), 30000);
        
        // I18n Data
        this.i18n = {
            ar: {
                empty_state: "لا توجد تدوينات مفتوحة. أضف تدوينة جديدة للبدء.",
                new_tadweena: "تدوينة جديدة",
                settings: "الإعدادات",
                language: "اللغة (Language)",
                theme: "المظهر (Theme)",
                prompt_title: "أدخل عنوان التدوينة:",
                default_title: "بدون عنوان",
                editor_placeholder: "اكتب تدوينتك هنا...",
                trash: "المحذوفات",
                trash_info: "يتم الاحتفاظ بالتدوينات المحذوفة هنا لمدة 30 يوم قبل مسحها نهائياً.",
                restore: "استعادة",
                delete_forever: "حذف نهائي",
                empty_trash: "سلة المحذوفات فارغة",
                priority_high: "مهم 🔴",
                priority_medium: "نص ونص 🟡",
                priority_low: "غير مهم 🟢",
                save: "حفظ",
                clear: "مسح",
                mention_header: "اربط بتدوينة:",
                add_reminder: "⏰ إضافة تنبيه / تاريخ"
            },
            en: {
                empty_state: "No open tadweenas. Add a new one to start.",
                new_tadweena: "New Tadweena",
                settings: "Settings",
                language: "Language",
                theme: "Theme",
                prompt_title: "Enter the tadweena title:",
                default_title: "Untitled",
                editor_placeholder: "Write your tadweena here...",
                trash: "Trash",
                trash_info: "Deleted tadweenas are kept here for 30 days before being permanently deleted.",
                restore: "Restore",
                delete_forever: "Delete Forever",
                empty_trash: "Trash is empty",
                priority_high: "High 🔴",
                priority_medium: "Medium 🟡",
                priority_low: "Low 🟢",
                save: "Save",
                clear: "Clear",
                mention_header: "Link to:",
                add_reminder: "⏰ Add Reminder / Date"
            }
        };

        this.currentLang = 'ar';
        
        this.initEvents();
        
        // Subscribe to Tab Changes
        this.tabsManager.subscribe((state) => {
            this.renderTabs(state.tabs, state.activeTabId);
            this.renderEditor(state.tabs, state.activeTabId);
            this.renderTrashList(state.deletedTabs || []);
            // Save to store automatically on state change
            this.store.set(state);
        });
    }
    
    initEvents() {
        const handleNewTab = () => {
            const title = prompt(this.i18n[this.currentLang].prompt_title);
            if (title !== null) {
                this.tabsManager.addTab(title.trim() || this.i18n[this.currentLang].default_title);
            }
        };

        this.newTabBtn.addEventListener('click', handleNewTab);
        this.emptyStateBtn.addEventListener('click', handleNewTab);
        
        this.tabsList.addEventListener('click', (e) => {
            const tabEl = e.target.closest('.tab');
            if (!tabEl) return;
            
            const tabId = tabEl.dataset.id;
            
            // Check if clicking close btn
            if (e.target.closest('.tab-close')) {
                e.preventDefault();
                e.stopPropagation();
                
                // Add fade out animation class then remove
                tabEl.style.opacity = '0';
                tabEl.style.transform = 'translateY(-10px)';
                setTimeout(() => {
                    this.tabsManager.removeTab(tabId);
                }, 200);
                
                return;
            }
            
            // Set active tab
            if (tabId !== this.tabsManager.activeTabId) {
                this.tabsManager.setActive(tabId);
            }
        });
        
        // Editor input event
        this.editor.addEventListener('input', (e) => {
            const val = this.editor.innerHTML;
            this.tabsManager.updateActiveTabContent(val);

            // Mention popup detection
            const sel = window.getSelection();
            if (!sel.rangeCount) return;
            const range = sel.getRangeAt(0);
            
            let node = sel.focusNode;
            let offset = sel.focusOffset;
            
            if (node.nodeType === Node.ELEMENT_NODE && node.childNodes.length > 0) {
                const prevNode = node.childNodes[offset > 0 ? offset - 1 : 0];
                if (prevNode && prevNode.nodeType === Node.TEXT_NODE) {
                    node = prevNode;
                    offset = node.textContent.length;
                }
            }

            if (node && node.nodeType === Node.TEXT_NODE) {
                const textBeforeCursor = node.textContent.substring(0, offset);
                // Look for @ followed by non-space characters at the end of the text.
                // Allow spaces, newlines, and invisible RTL marks right before the @.
                const match = textBeforeCursor.match(/(?:^|\s|\n|\xA0|[\u200B-\u200F\u202A-\u202E])(@([^\s\xA0]*))$/);
                
                if (match) {
                    const exactWordInDom = match[1]; // includes the @ and any Arabic chars precisely
                    const rawQuery = match[2];
                    this.showMentionSuggestions(rawQuery, range, exactWordInDom);
                    return;
                }
            }
            this.hideMentionSuggestions();
        });
        
        // Handle mention selection
        if(this.mentionList) {
            this.mentionList.addEventListener('mousedown', (e) => {
                e.preventDefault(); // Keep editor focused!
            });
            this.mentionList.addEventListener('click', (e) => {
                const item = e.target.closest('.mention-item');
                if (item && this.currentMentionContext) {
                    const { range, currentWord } = this.currentMentionContext;
                    const node = range.startContainer;
                    
                    if (item.dataset.id === 'reminder_trigger') {
                        document.getElementById('toolbarReminderBtn').click();
                        range.setStart(node, range.endOffset - currentWord.length);
                        range.deleteContents();
                        
                        const chip = document.createElement('span');
                        chip.className = 'inline-mention inline-reminder';
                        chip.contentEditable = 'false';
                        chip.dataset.target = 'reminder';
                        chip.style.backgroundColor = 'var(--text-muted)';
                        chip.style.color = '#fff';
                        chip.innerHTML = this.i18n[this.currentLang].add_reminder;
                        range.insertNode(chip);
                        
                        const space = document.createTextNode('\u00A0');
                        range.collapse(false);
                        range.insertNode(space);
                        range.setStartAfter(space);
                        range.collapse(true);
                        
                        const sel = window.getSelection();
                        sel.removeAllRanges();
                        sel.addRange(range);
                        
                        this.tabsManager.updateActiveTabContent(this.editor.innerHTML);
                        this.hideMentionSuggestions();
                        return;
                    }

                    const tabId = item.dataset.id;
                    const tabTitle = item.dataset.title;
                    
                    range.setStart(node, range.endOffset - currentWord.length);
                    range.deleteContents();
                    
                    const chip = document.createElement('span');
                    chip.className = 'inline-mention';
                    chip.contentEditable = 'false';
                    chip.dataset.target = tabId;
                    chip.textContent = `@${tabTitle}`;
                    range.insertNode(chip);
                    
                    const space = document.createTextNode('\u00A0');
                    range.collapse(false);
                    range.insertNode(space);
                    range.setStartAfter(space);
                    range.collapse(true);
                    
                    const sel = window.getSelection();
                    sel.removeAllRanges();
                    sel.addRange(range);
                    
                    this.tabsManager.updateActiveTabContent(this.editor.innerHTML);
                    this.hideMentionSuggestions();
                }
            });
        }
        
        // Handle clicking on inline mentions in editor
        this.editor.addEventListener('click', (e) => {
            const chip = e.target.closest('.inline-mention');
            if (chip && chip.dataset.target) {
                if (chip.dataset.target === 'reminder') {
                    document.getElementById('toolbarReminderBtn').click();
                } else {
                    this.tabsManager.setActive(chip.dataset.target);
                }
            }
        });
        // Trash events
        const trashListEl = document.getElementById('trashList');
        if (trashListEl) {
            trashListEl.addEventListener('click', (e) => {
                const restoreBtn = e.target.closest('.restore-btn');
                const deleteBtn = e.target.closest('.delete-btn');
                
                if (restoreBtn) {
                    this.tabsManager.restoreTab(restoreBtn.dataset.id);
                } else if (deleteBtn) {
                    if(confirm(this.currentLang === 'ar' ? 'هل أنت متأكد من الحذف النهائي؟' : 'Are you sure you want to permanently delete?')) {
                        this.tabsManager.permanentlyDeleteTab(deleteBtn.dataset.id);
                    }
                }
            });
        }
    }

    renderTabs(tabs, activeTabId) {
        const existingTabs = new Map();
        this.tabsList.querySelectorAll('.tab').forEach(el => {
            existingTabs.set(el.dataset.id, el);
        });

        this.tabsList.innerHTML = '';
        
        tabs.forEach((tab) => {
            const isActive = tab.id === activeTabId;
            const tabEl = document.createElement('div');
            tabEl.className = `tab ${isActive ? 'active' : ''}`;
            tabEl.dataset.id = tab.id;
            
            if(!existingTabs.has(tab.id)) {
                tabEl.classList.add('animate-enter');
            }
            
            tabEl.innerHTML = `
                <span class="tab-title">${this.escapeHTML(tab.title)}</span>
                <button class="tab-close" aria-label="Close" title="Close">
                    <i data-lucide="x"></i>
                </button>
            `;
            
            this.tabsList.appendChild(tabEl);
        });

        if (window.lucide) {
            window.lucide.createIcons({ root: this.tabsList });
        }
        
        // Scroll active tab into view if needed
        setTimeout(() => {
            const activeTab = this.tabsList.querySelector('.tab.active');
            if (activeTab) {
                // Ensure the tab is fully visible
                const listRect = this.tabsList.getBoundingClientRect();
                const tabRect = activeTab.getBoundingClientRect();
                
                if (tabRect.left < listRect.left || tabRect.right > listRect.right) {
                    activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
                }
            }
        }, 50);
    }
    
    renderTrashList(deletedTabs) {
        const trashList = document.getElementById('trashList');
        if (!trashList) return;
        
        trashList.innerHTML = '';
        
        if (deletedTabs.length === 0) {
            trashList.innerHTML = `<p style="text-align: center; color: var(--text-muted); padding: 1rem;">${this.i18n[this.currentLang].empty_trash}</p>`;
            return;
        }

        deletedTabs.forEach(tab => {
            const item = document.createElement('div');
            item.style.cssText = "display: flex; justify-content: space-between; align-items: center; padding: 1rem; background: var(--glass-border); border-radius: 10px; margin-bottom: 0.5rem;";
            
            const remainingDays = Math.ceil((30 * 24 * 60 * 60 * 1000 - (Date.now() - tab.deletedAt)) / (1000 * 60 * 60 * 24));
            
            item.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 0.25rem; overflow: hidden;">
                    <span style="font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${this.escapeHTML(tab.title)}</span>
                    <span style="font-size: 0.8rem; color: var(--text-muted);">${this.currentLang === 'ar' ? `متبقي ${remainingDays} يوم` : `${remainingDays} days left`}</span>
                </div>
                <div style="display: flex; gap: 0.5rem;">
                    <button class="icon-btn restore-btn" data-id="${tab.id}" title="${this.i18n[this.currentLang].restore}" style="background: var(--glass-bg); padding: 0.5rem;">
                        <i data-lucide="refresh-cw" style="width:16px; height:16px;"></i>
                    </button>
                    <button class="icon-btn delete-btn" data-id="${tab.id}" title="${this.i18n[this.currentLang].delete_forever}" style="background: rgba(239, 68, 68, 0.1); color: #ef4444; padding: 0.5rem;">
                        <i data-lucide="trash" style="width:16px; height:16px;"></i>
                    </button>
                </div>
            `;
            trashList.appendChild(item);
        });

        if (window.lucide) {
            window.lucide.createIcons({ root: trashList });
        }
    }
    
    renderEditor(tabs, activeTabId) {
        const activeTab = tabs.find(t => t.id === activeTabId);
        
        if (activeTab) {
            this.editor.style.display = 'block';
            if(this.editorToolbar) this.editorToolbar.classList.remove('hidden');
            this.emptyState.classList.add('hidden');
            
            if (this.editor.innerHTML !== activeTab.content) {
                this.editor.innerHTML = activeTab.content;
            }
            
            // Render reminder state
            const reminderChips = this.editor.querySelectorAll('.inline-mention[data-target="reminder"]');
            
            if (activeTab.reminder && this.toolbarReminderIcon) {
                this.toolbarReminderIcon.style.color = 'var(--primary)';
                const dateParts = activeTab.reminder.date.split('-');
                if(dateParts.length === 3) {
                    this.reminderSummaryText.textContent = `${activeTab.reminder.time} | ${dateParts[1]}/${dateParts[2]}`;
                    
                    reminderChips.forEach(chip => {
                        chip.style.backgroundColor = 'var(--primary)';
                        chip.style.color = 'var(--primary-text)';
                        chip.innerHTML = `⏰ ${activeTab.reminder.time} | ${dateParts[1]}/${dateParts[2]}`;
                    });
                }
            } else if (this.toolbarReminderIcon) {
                this.toolbarReminderIcon.style.color = 'var(--text-main)';
                this.reminderSummaryText.textContent = '';
                
                reminderChips.forEach(chip => {
                    chip.style.backgroundColor = 'var(--text-muted)';
                    chip.style.color = '#ffffff';
                    chip.innerHTML = this.i18n[this.currentLang].add_reminder;
                });
            }
            
            if (reminderChips.length > 0) {
                activeTab.content = this.editor.innerHTML;
            }
            
        } else {
            this.editor.style.display = 'none';
            if(this.editorToolbar) this.editorToolbar.classList.add('hidden');
            this.editor.innerHTML = '';
            this.emptyState.classList.remove('hidden');
        }
    }
    
    showMentionSuggestions(rawQuery, range, currentWord) {
        if (!this.tabsManager.activeTabId || !this.mentionList) return;
        
        // Strip out invisible control/RTL characters before comparing text
        const query = (rawQuery || '').replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '').toLowerCase();
        
        const availableTabs = this.tabsManager.tabs.filter(t => t.id !== this.tabsManager.activeTabId && t.title.toLowerCase().includes(query));
        
        this.currentMentionContext = { range, currentWord };
        this.mentionList.innerHTML = '';
        
        if ("تاريخ".includes(query) || "تنبيه".includes(query) || "وقت".includes(query) || "date".includes(query) || "time".includes(query) || "alert".includes(query) || query === "") {
            const reminderEl = document.createElement('div');
            reminderEl.className = 'mention-item';
            reminderEl.style.color = 'var(--primary)';
            reminderEl.dataset.id = 'reminder_trigger';
            reminderEl.innerHTML = `<i data-lucide="calendar" style="width:14px; height:14px; display:inline-block; vertical-align:middle; margin-left:4px;"></i> ${this.i18n[this.currentLang].add_reminder}`;
            this.mentionList.appendChild(reminderEl);
        }

        availableTabs.forEach(tab => {
            const el = document.createElement('div');
            el.className = 'mention-item';
            el.dataset.id = tab.id;
            el.dataset.title = tab.title;
            el.textContent = tab.title;
            this.mentionList.appendChild(el);
        });
        
        if (this.mentionList.children.length === 0) {
            this.hideMentionSuggestions();
            return;
        }

        const rect = range.getBoundingClientRect();
        let top = rect.bottom + 5;
        let left = rect.left;
        
        // Prevent off-screen rendering
        const estimatedWidth = 300;
        const estimatedHeight = 200;
        
        if (left + estimatedWidth > window.innerWidth) {
            left = window.innerWidth - estimatedWidth - 20;
        }
        
        if (top + estimatedHeight > window.innerHeight) {
            top = rect.top - estimatedHeight - 5;
        }
        
        // Fallback if coordinates are weird (like empty editor sometimes)
        if (rect.left === 0 && rect.top === 0) {
            top = window.innerHeight / 2;
            left = window.innerWidth / 2 - (estimatedWidth / 2);
        }

        this.mentionPopup.style.position = 'fixed';
        this.mentionPopup.style.top = `${top}px`;
        this.mentionPopup.style.left = `${left > 0 ? left : 10}px`;
        this.mentionPopup.style.transform = 'none';
        this.mentionPopup.style.margin = '0';

        this.mentionPopup.classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons({ root: this.mentionList });
    }
    
    hideMentionSuggestions() {
        if(this.mentionPopup) this.mentionPopup.classList.add('hidden');
        this.currentMentionContext = null;
    }
    


    checkReminders() {
        if(!this.toastContainer) return;
        const now = new Date();
        const currentDate = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        
        this.tabsManager.tabs.forEach(tab => {
            if (tab.reminder && !tab.reminder.fired) {
                if (tab.reminder.date <= currentDate && tab.reminder.time <= currentTime) {
                    this.showToast(tab);
                    this.tabsManager.markReminderFired(tab.id);
                }
            }
        });
    }

    showToast(tab) {
        const toast = document.createElement('div');
        toast.className = `toast priority-${tab.reminder.priority}`;
        
        const priorityIcon = tab.reminder.priority === 'high' ? '🔴' : tab.reminder.priority === 'medium' ? '🟡' : '🟢';
        
        toast.innerHTML = `
            <div class="toast-content">
                <span class="toast-title">${priorityIcon} ${this.currentLang === 'ar' ? 'تنبيه: ' : 'Reminder: '}${this.escapeHTML(tab.title)}</span>
                <span class="toast-time">${tab.reminder.date} - ${tab.reminder.time}</span>
            </div>
            <button class="icon-btn" style="padding: 0.2rem;" onclick="this.parentElement.remove()">
                <i data-lucide="x" style="width: 16px; height: 16px;"></i>
            </button>
        `;
        
        this.toastContainer.appendChild(toast);
        if (window.lucide) window.lucide.createIcons({ root: toast });
        
        setTimeout(() => {
            if (toast.parentElement) toast.remove();
        }, 10000);
    }
    
    escapeHTML(str) {
        const p = document.createElement('p');
        p.textContent = str;
        return p.innerHTML;
    }
    
    applyLanguage(lang) {
        this.currentLang = lang;
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (this.i18n[lang] && this.i18n[lang][key]) {
                el.textContent = this.i18n[lang][key];
            }
        });
        
        this.editor.placeholder = this.i18n[lang].editor_placeholder;
    }
    
    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
    }
}
