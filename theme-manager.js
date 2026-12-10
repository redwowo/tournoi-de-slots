// Correctif sécurité/nettoyage : escapeHtml et debugLog partagés (shared/escape-html.js, shared/logger.js).
// Repli local si les scripts partagés n'ont pas été chargés avant ce fichier.
if (typeof escapeHtml === 'undefined') { var escapeHtml = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }; }
if (typeof debugLog === 'undefined') { var debugLog = function () { if (typeof window !== 'undefined' && window.__DEBUG__) { console.log.apply(console, arguments); } }; }
// Centralized Theme Manager - Fixed to permanent Dark Mode
class ThemeManager {
    constructor() {
        this.storageKey = 'theme';
        this.defaultTheme = 'dark';
        this.init();
    }

    init() {
        document.documentElement.className = 'dark';
        try {
            localStorage.setItem(this.storageKey, 'dark');
        } catch (e) {}
    }
}

window.themeManager = new ThemeManager();
