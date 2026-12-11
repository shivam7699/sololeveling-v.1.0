import { toLocalDateKey } from './dates.js';
import { calculateLevel } from './levels.js';

const STORAGE_KEYS = {
    habits: 'habits',
    goals: 'goals',
    links: 'goalHabitLinks',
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
    links: [], // { goalId, habitId, amountPerCompletion, startDate }
    player: createDefaultPlayer(),
    selectedWeekOffset: 0,
    activeTab: 'goals'
};

/** Load persisted state safely from localStorage. */
export function loadState() {
    const rawHabits = readJSON(STORAGE_KEYS.habits, []);
    state.habits = Array.isArray(rawHabits) ? rawHabits : [];

    const rawGoals = readJSON(STORAGE_KEYS.goals, []);
    state.goals = (Array.isArray(rawGoals) ? rawGoals : []).filter(g => g && typeof g === 'object');
    state.goals.forEach(migrateGoal);

    const rawLinks = readJSON(STORAGE_KEYS.links, []);
    const goalIds = new Set(state.goals.map(g => g.id));
    const habitIds = new Set(state.habits.map(h => h.id));
    const seen = new Set();
    state.links = (Array.isArray(rawLinks) ? rawLinks : []).filter(l => {
        if (!l || !goalIds.has(l.goalId) || !habitIds.has(l.habitId)) return false;
        const key = `${l.goalId}|${l.habitId}`;
        if (seen.has(key)) return false;
        seen.add(key);
        if (!(Number(l.amountPerCompletion) > 0)) l.amountPerCompletion = 1;
        if (typeof l.startDate !== 'string') l.startDate = toLocalDateKey();
        return true;
    });

    const rawAchievements = readJSON(STORAGE_KEYS.achievements, []);
    const xp = Math.max(0, parseInt(localStorage.getItem(STORAGE_KEYS.xp), 10) || 0);
    const totalCompletions = Math.max(
        0,
        parseInt(localStorage.getItem(STORAGE_KEYS.totalCompletions), 10) || 0
    );

    state.player = {
        xp,
        // The level is always derived from XP so the two can never disagree.
        level: calculateLevel(xp),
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

export function saveLinks() {
    localStorage.setItem(STORAGE_KEYS.links, JSON.stringify(state.links));
}

/**
 * Goals used to store a manually edited currentValue. Progress is now derived from linked
 * habits plus a manual adjustment, so convert old goals once.
 */
function migrateGoal(goal) {
    if (typeof goal.manualAdjustment !== 'number' || !Number.isFinite(goal.manualAdjustment)) {
        goal.manualAdjustment = Number(goal.currentValue) || 0;
    }
    delete goal.currentValue;
    if (!Array.isArray(goal.milestonesClaimed)) goal.milestonesClaimed = [];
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

const VALID_TABS = ['goals', 'habits'];

/** Last selected tab. This is a UI preference, so "Clear all data" does not reset it. */
export function getSavedTab() {
    try {
        const tab = localStorage.getItem('activeTab');
        return VALID_TABS.includes(tab) ? tab : 'goals';
    } catch {
        return 'goals';
    }
}

export function saveTab(tab) {
    if (!VALID_TABS.includes(tab)) return;
    try {
        localStorage.setItem('activeTab', tab);
    } catch {
        /* storage unavailable: the tab just won't be remembered */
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
    state.links = [];
    state.player = createDefaultPlayer();
    state.selectedWeekOffset = 0;
}

export function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    // innerHTML does not escape quotes, which matters for attribute values.
    return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function generateId() {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
}

export function sanitizeId(id) {
    return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '') || generateId();
}
