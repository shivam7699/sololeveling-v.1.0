import { state, saveHabits, generateId } from '../core/state.js';
import { calculateStreak, getWeekDates, toLocalDateKey } from '../core/dates.js';
import { awardXP, createEventBatch, evaluatePostToggleAchievements } from './gamification.js';
import { applyHabitToggleToGoals, removeLinksFor, setHabitLinks } from './goals.js';

export function calculateTodaysGoal(habit) {
    if (!habit.progressive) return null;
    // Today's target depends on completions BEFORE today, so it stays the same
    // whether or not today has been checked off.
    const today = toLocalDateKey();
    const completionCount = (habit.completedDates || []).filter(d => d !== today).length;
    const rawGoal = habit.startValue + habit.increment * completionCount;
    return Math.min(rawGoal, habit.maxValue);
}

export function hasReachedMax(habit) {
    if (!habit.progressive) return false;
    const todayGoal = calculateTodaysGoal(habit);
    return todayGoal !== null && todayGoal >= habit.maxValue;
}

export function addHabit({ name, icon, progressive, startValue, increment, maxValue, unit, goalIds }) {
    const trimmed = (name || '').trim();
    if (!trimmed) return null;

    const habit = {
        id: generateId(),
        name: trimmed,
        icon: icon || 'fitness',
        completedDates: [],
        createdAt: new Date().toISOString(),
        progressive: Boolean(progressive)
    };

    if (habit.progressive) {
        const parsedStart = Number.isFinite(startValue) && startValue >= 0 ? startValue : 1.0;
        const parsedInc = Number.isFinite(increment) && increment > 0 ? increment : 0.5;
        const parsedMax = Number.isFinite(maxValue) && maxValue >= parsedStart ? maxValue : parsedStart;

        habit.startValue = parsedStart;
        habit.increment = parsedInc;
        habit.maxValue = parsedMax;
        habit.unit = (unit || 'Liters').trim() || 'Liters';
    }

    state.habits.push(habit);
    saveHabits();
    if (goalIds?.length) setHabitLinks(habit.id, goalIds);
    return habit;
}

/** Rename a habit and/or change its icon. Returns the habit, or null if invalid. */
export function updateHabit(habitId, { name, icon }) {
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return null;
    const trimmed = (name ?? habit.name).trim();
    if (!trimmed) return null;
    habit.name = trimmed;
    if (icon) habit.icon = icon;
    saveHabits();
    return habit;
}

export function deleteHabit(habitId) {
    const before = state.habits.length;
    state.habits = state.habits.filter(h => h.id !== habitId);
    if (state.habits.length !== before) {
        saveHabits();
        removeLinksFor({ habitId });
        return true;
    }
    return false;
}

export function toggleHabitDay(habitId, dateStr) {
    const habit = state.habits.find(h => h.id === habitId);
    if (!habit) return null;

    const todayStr = toLocalDateKey();
    if (dateStr > todayStr) return null;

    if (!Array.isArray(habit.completedDates)) {
        habit.completedDates = [];
    }

    const idx = habit.completedDates.indexOf(dateStr);
    const wasCompleted = idx > -1;
    const events = createEventBatch();

    let xpResult;
    if (wasCompleted) {
        habit.completedDates.splice(idx, 1);
        xpResult = awardXP(-10, 'Uncompleted', { countCompletionDelta: -1 });
    } else {
        habit.completedDates.push(dateStr);
        xpResult = awardXP(10, 'Habit completed', { countCompletionDelta: 1 });
    }

    events.xpEvents.push(...xpResult.xpEvents);
    events.levelUps.push(...xpResult.levelUps);
    events.unlockedAchievements.push(...xpResult.unlockedAchievements);
    events.confetti = Math.max(events.confetti, xpResult.confetti);

    saveHabits();

    const postEvents = evaluatePostToggleAchievements(wasCompleted, dateStr);
    events.xpEvents.push(...postEvents.xpEvents);
    events.levelUps.push(...postEvents.levelUps);
    events.unlockedAchievements.push(...postEvents.unlockedAchievements);
    events.confetti = Math.max(events.confetti, postEvents.confetti);

    // Feed linked goals (progress is derived; this reports the change and pays milestones).
    const goalResult = applyHabitToggleToGoals(habitId, dateStr, !wasCompleted);
    events.xpEvents.push(...goalResult.events.xpEvents);
    events.levelUps.push(...goalResult.events.levelUps);
    events.unlockedAchievements.push(...goalResult.events.unlockedAchievements);
    events.confetti = Math.max(events.confetti, goalResult.events.confetti);

    return { completed: !wasCompleted, events, goalImpacts: goalResult.impacts };
}

export function getWeeklyStats(weekOffset = state.selectedWeekOffset) {
    const dates = getWeekDates(weekOffset);
    const todayStr = toLocalDateKey();
    const totalHabits = state.habits.length;

    let todayCompleted = 0;
    let bestStreak = 0;
    let weekCompleted = 0;

    state.habits.forEach(habit => {
        const completed = habit.completedDates || [];
        if (completed.includes(todayStr)) todayCompleted++;
        bestStreak = Math.max(bestStreak, calculateStreak(habit));
        dates.forEach(date => {
            if (completed.includes(date)) weekCompleted++;
        });
    });

    // Future days can't be completed, so they don't count against the percentage.
    const elapsedDays = dates.filter(d => d <= todayStr).length;
    const totalPossible = totalHabits * elapsedDays;
    const weekPercent = totalPossible ? Math.round((weekCompleted / totalPossible) * 100) : 0;
    const todayPercent = totalHabits ? (todayCompleted / totalHabits) * 100 : 0;

    return {
        totalHabits,
        todayCompleted,
        todayPercent,
        bestStreak,
        weekPercent
    };
}
