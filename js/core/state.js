import { toLocalDateKey } from './dates.js';

const STORAGE_KEYS = {
    habits: 'habits',
    goals: 'goals',
    xp: 'playerXP',
    level: 'playerLevel',
    achievements: 'achievements',
    totalCompletions: 'totalCompletions',
    dailyBonusClaimed: 'dailyBonusClaimed',
    lastDailyReset: 'lastDailyReset',
    profilePhoto: 'playerProfilePhoto',
    lastBackupDate: 'lastBackupDate'
};

function readJSON(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return parsed ?? fallback;
    } catch {
        return fallback;
    }
}

function createDefaultPlayer() {
    return {
        xp: 0,
        level: 1,
        achievements: [],
        totalCompletions: 0,
        dailyBonusClaimed: false,
        lastDailyReset: toLocalDateKey()
    };
}

export const state = {
    habits: [],
    goals: [],
    player: createDefaultPlayer(),
    selectedWeekOffset: 0,
    activeTab: 'goals'
};

/** Load persisted state safely from localStorage. */
export function loadState() {
    const rawHabits = readJSON(STORAGE_KEYS.habits, []);
    state.habits = Array.isArray(rawHabits) ? rawHabits : [];

    const rawGoals = readJSON(STORAGE_KEYS.goals, []);
    state.goals = Array.isArray(rawGoals) ? rawGoals : [];

    const rawAchievements = readJSON(STORAGE_KEYS.achievements, []);
    const xp = Math.max(0, parseInt(localStorage.getItem(STORAGE_KEYS.xp), 10) || 0);
    const level = Math.max(1, parseInt(localStorage.getItem(STORAGE_KEYS.level), 10) || 1);
    const totalCompletions = Math.max(
        0,
        parseInt(localStorage.getItem(STORAGE_KEYS.totalCompletions), 10) || 0
    );

    state.player = {
        xp,
        level,
        achievements: Array.isArray(rawAchievements) ? rawAchievements : [],
        totalCompletions,
        dailyBonusClaimed: localStorage.getItem(STORAGE_KEYS.dailyBonusClaimed) === 'true',
        lastDailyReset: localStorage.getItem(STORAGE_KEYS.lastDailyReset) || toLocalDateKey()
    };
}

export function saveHabits() {
    localStorage.setItem(STORAGE_KEYS.habits, JSON.stringify(state.habits));
}

export function saveGoals() {
    localStorage.setItem(STORAGE_KEYS.goals, JSON.stringify(state.goals));
}

export function savePlayer() {
    localStorage.setItem(STORAGE_KEYS.xp, String(state.player.xp));
    localStorage.setItem(STORAGE_KEYS.level, String(state.player.level));
    localStorage.setItem(STORAGE_KEYS.achievements, JSON.stringify(state.player.achievements));
    localStorage.setItem(STORAGE_KEYS.totalCompletions, String(state.player.totalCompletions));
    localStorage.setItem(STORAGE_KEYS.dailyBonusClaimed, String(state.player.dailyBonusClaimed));
    localStorage.setItem(STORAGE_KEYS.lastDailyReset, state.player.lastDailyReset);
}

export function getProfilePhoto() {
    return localStorage.getItem(STORAGE_KEYS.profilePhoto);
}

export function setProfilePhoto(dataUrl) {
    if (dataUrl) {
        localStorage.setItem(STORAGE_KEYS.profilePhoto, dataUrl);
    } else {
        localStorage.removeItem(STORAGE_KEYS.profilePhoto);
    }
}

export function getLastBackupDate() {
    return localStorage.getItem(STORAGE_KEYS.lastBackupDate);
}

export function setLastBackupDate(dateStr) {
    localStorage.setItem(STORAGE_KEYS.lastBackupDate, dateStr);
}

export function resetAllState() {
    Object.values(STORAGE_KEYS).forEach(key => localStorage.removeItem(key));
    state.habits = [];
    state.goals = [];
    state.player = createDefaultPlayer();
    state.selectedWeekOffset = 0;
}

export function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
}

export function generateId() {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
}

export function sanitizeId(id) {
    return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '') || generateId();
}
