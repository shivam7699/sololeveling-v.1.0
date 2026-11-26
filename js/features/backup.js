import {
    state,
    saveHabits,
    saveGoals,
    savePlayer,
    getProfilePhoto,
    setProfilePhoto,
    resetAllState,
    sanitizeId
} from '../core/state.js';
import { MONTH_NAMES, toLocalDateKey } from '../core/dates.js';
import { calculateLevel } from './gamification.js';

export function downloadJSON(filename, payload) {
    const data = JSON.stringify(payload, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

export function buildTodayBackup(statsSummary) {
    const today = toLocalDateKey();
    const nowTime = new Date().toTimeString().slice(0, 8).replace(/:/g, '-');

    const payload = {
        date: today,
        time: new Date().toLocaleTimeString(),
        totalHabits: state.habits.length,
        completedToday: state.habits.filter(h => (h.completedDates || []).includes(today)).length,
        habits: state.habits,
        goals: state.goals,
        player: state.player,
        stats: statsSummary
    };

    return { filename: `myhabbit_${today}_${nowTime}.json`, payload };
}

export function buildFullExport() {
    const dataByMonth = {};
    state.habits.forEach(habit => {
        (habit.completedDates || []).forEach(date => {
            const month = date.slice(0, 7);
            if (!dataByMonth[month]) {
                dataByMonth[month] = { month, habits: {} };
            }
            if (!dataByMonth[month].habits[habit.name]) {
                dataByMonth[month].habits[habit.name] = [];
            }
            dataByMonth[month].habits[habit.name].push(date);
        });
    });

    const payload = {
        exportDate: new Date().toISOString(),
        totalHabits: state.habits.length,
        totalGoals: state.goals.length,
        player: state.player,
        profilePhoto: getProfilePhoto() || null,
        monthsOfData: Object.keys(dataByMonth),
        monthlyData: dataByMonth,
        rawHabits: state.habits,
        rawGoals: state.goals
    };

    return {
        filename: `myhabbit_full_export_${toLocalDateKey()}.json`,
        payload
    };
}

export function buildMonthExport(month, statsSummary) {
    const [year, monthNum] = month.split('-');
    const payload = {
        monthLabel: `${MONTH_NAMES[parseInt(monthNum, 10) - 1]} ${year}`,
        year,
        month: monthNum,
        habits: state.habits.map(habit => ({
            name: habit.name,
            icon: habit.icon,
            progressive: Boolean(habit.progressive),
            completedDates: (habit.completedDates || []).filter(date => date.startsWith(month))
        })),
        stats: statsSummary
    };

    return { filename: `myhabbit_${month}_summary.json`, payload };
}

function sanitizeHabit(raw) {
    const completedDates = Array.isArray(raw.completedDates)
        ? raw.completedDates.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
        : [];

    const habit = {
        id: sanitizeId(raw.id),
        name: String(raw.name || 'Habit').slice(0, 100),
        icon: String(raw.icon || 'fitness'),
        completedDates: Array.from(new Set(completedDates)),
        createdAt: raw.createdAt || new Date().toISOString(),
        progressive: Boolean(raw.progressive)
    };

    if (habit.progressive) {
        habit.startValue = Number.isFinite(Number(raw.startValue)) ? Number(raw.startValue) : 1.0;
        habit.increment = Number.isFinite(Number(raw.increment)) && Number(raw.increment) > 0 ? Number(raw.increment) : 0.5;
        habit.maxValue = Number.isFinite(Number(raw.maxValue)) ? Number(raw.maxValue) : habit.startValue;
        habit.unit = String(raw.unit || 'units').slice(0, 30);
    }

    return habit;
}

function sanitizeGoal(raw) {
    const targetValue = Math.max(1, parseInt(raw.targetValue, 10) || 10);
    const currentValue = Math.max(0, Math.min(targetValue, parseInt(raw.currentValue, 10) || 0));
    return {
        id: sanitizeId(raw.id),
        name: String(raw.name || 'Goal').slice(0, 100),
        description: String(raw.description || '').slice(0, 500),
        icon: String(raw.icon || 'book'),
        category: String(raw.category || 'personal'),
        priority: ['low', 'medium', 'high'].includes(raw.priority) ? raw.priority : 'medium',
        targetValue,
        unit: String(raw.unit || 'units').slice(0, 30),
        currentValue,
        milestonesClaimed: Array.isArray(raw.milestonesClaimed) ? raw.milestonesClaimed : [],
        targetDate: typeof raw.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.targetDate)
            ? raw.targetDate
            : null,
        createdAt: raw.createdAt || new Date().toISOString()
    };
}

export function validateImportPayload(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || !Array.isArray(parsed.rawHabits)) {
        throw new Error('Invalid file format. Missing rawHabits array.');
    }
    return parsed;
}

export function applyImportData(importedData) {
    const existingHabitMap = new Map(state.habits.map(h => [h.id, h]));

    importedData.rawHabits.forEach(rawHabit => {
        const clean = sanitizeHabit(rawHabit);
        const existing = existingHabitMap.get(clean.id);
        if (existing) {
            const merged = new Set([...(existing.completedDates || []), ...clean.completedDates]);
            existing.completedDates = Array.from(merged);
        } else {
            state.habits.push(clean);
            existingHabitMap.set(clean.id, clean);
        }
    });

    if (Array.isArray(importedData.rawGoals)) {
        const existingGoalIds = new Set(state.goals.map(g => g.id));
        importedData.rawGoals.forEach(rawGoal => {
            const clean = sanitizeGoal(rawGoal);
            if (!existingGoalIds.has(clean.id)) {
                state.goals.push(clean);
                existingGoalIds.add(clean.id);
            }
        });
    }

    if (importedData.player) {
        const incomingXP = Math.max(0, parseInt(importedData.player.xp, 10) || 0);
        if (incomingXP > state.player.xp) {
            state.player.xp = incomingXP;
            state.player.level = calculateLevel(state.player.xp);
        }
        if (Array.isArray(importedData.player.achievements)) {
            importedData.player.achievements.forEach(ach => {
                if (typeof ach === 'string' && !state.player.achievements.includes(ach)) {
                    state.player.achievements.push(ach);
                }
            });
        }
        const incomingTotal = Math.max(0, parseInt(importedData.player.totalCompletions, 10) || 0);
        if (incomingTotal > state.player.totalCompletions) {
            state.player.totalCompletions = incomingTotal;
        }
    }

    if (typeof importedData.profilePhoto === 'string' && importedData.profilePhoto.startsWith('data:image/')) {
        if (!getProfilePhoto()) {
            setProfilePhoto(importedData.profilePhoto);
        }
    }

    saveHabits();
    saveGoals();
    savePlayer();

    return {
        habitsCount: state.habits.length,
        goalsCount: state.goals.length,
        level: state.player.level,
        xp: state.player.xp
    };
}

export function clearAllDataStorage() {
    resetAllState();
}
