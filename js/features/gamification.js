import { state, savePlayer } from '../core/state.js';
import { calculateStreak, getWeekDates, toLocalDateKey } from '../core/dates.js';
import { LEVEL_THRESHOLDS, MAX_LEVEL, calculateLevel } from '../core/levels.js';

export { LEVEL_THRESHOLDS, calculateLevel };

export const LEVEL_TITLES = {
    1: 'Novice', 2: 'Apprentice', 3: 'Warrior', 4: 'Elite', 5: 'Master',
    6: 'Grand Master', 7: 'Legend', 8: 'Mythic', 9: 'Divine', 10: 'Solo Leveling',
    11: 'Shadow Monarch', 12: 'Demon King', 13: 'God Slayer', 14: 'Immortal', 15: 'God'
};

export const LEVEL_ICONS = {
    1: '🟫', 2: '🟩', 3: '🟦', 4: '🟪', 5: '🟥',
    6: '👑', 7: '⚔️', 8: '🛡️', 9: '🐉', 10: '⭐',
    11: '🌑', 12: '👹', 13: '⚡', 14: '🔥', 15: '✨'
};

export const TIER_COLORS = {
    1: { border: '#B87333', bg: '#6B4423', name: 'Bronze' },
    2: { border: '#C0C0C0', bg: '#6B7280', name: 'Silver' },
    3: { border: '#FFD700', bg: '#8B6914', name: 'Gold' },
    4: { border: '#E6B800', bg: '#9A6F14', name: 'Amber' },
    5: { border: '#9370DB', bg: '#5A3A7A', name: 'Purple' },
    6: { border: '#8A5FBF', bg: '#4A2F5F', name: 'Deep Purple' },
    7: { border: '#4A4A4A', bg: '#2A2A2A', name: 'Dark Grey' },
    8: { border: '#1A1A1A', bg: '#0A0A0A', name: 'Black' }
};

export const ACHIEVEMENTS = {
    firstStep: { id: 'firstStep', name: 'First Step', desc: 'Complete your first habit', xpReward: 50, emoji: '👣' },
    weekWarrior: { id: 'weekWarrior', name: 'Week Warrior', desc: '7 day streak', xpReward: 200, emoji: '🔥' },
    monthlyMaster: { id: 'monthlyMaster', name: 'Monthly Master', desc: '30 day streak', xpReward: 500, emoji: '👑' },
    perfectWeek: { id: 'perfectWeek', name: 'Perfect Week', desc: 'Complete all habits for 7 days', xpReward: 300, emoji: '⭐' },
    habitHero: { id: 'habitHero', name: 'Habit Hero', desc: 'Complete 100 habits total', xpReward: 400, emoji: '🦸' },
    levelUp5: { id: 'levelUp5', name: 'Elite Warrior', desc: 'Reach Level 5', xpReward: 200, emoji: '⚔️' },
    levelUp10: { id: 'levelUp10', name: 'Grand Master', desc: 'Reach Level 10', xpReward: 500, emoji: '👑' },
    levelUp15: { id: 'levelUp15', name: 'Solo Leveling', desc: 'Reach Level 15', xpReward: 1000, emoji: '🐉' },
    perfectDay: { id: 'perfectDay', name: 'Perfect Day', desc: 'Complete all habits in one day', xpReward: 100, emoji: '🌟' },
    tripleThreat: { id: 'tripleThreat', name: 'Triple Threat', desc: 'Complete 3 habits in one day', xpReward: 50, emoji: '⚡' },
    veteran: { id: 'veteran', name: 'Veteran', desc: 'Complete 500 habits total', xpReward: 1000, emoji: '🎖️' },
    legendary: { id: 'legendary', name: 'Legendary', desc: 'Complete 1000 habits total', xpReward: 2000, emoji: '🏆' }
};

export function getTierForLevel(level) {
    let tierIndex = 1;
    if (level >= 13) tierIndex = 8;
    else if (level >= 10) tierIndex = 7;
    else if (level >= 7) tierIndex = 6;
    else if (level >= 5) tierIndex = 5;
    else if (level >= 4) tierIndex = 4;
    else if (level >= 3) tierIndex = 3;
    else if (level >= 2) tierIndex = 2;
    return TIER_COLORS[tierIndex];
}

/** XP bar data for a given XP/level. At the max level the bar is full and isMax is true. */
export function getXpProgress(xp, level) {
    if (level >= MAX_LEVEL) {
        return { percent: 100, xpNeeded: 0, isMax: true };
    }
    const currentLevelXP = LEVEL_THRESHOLDS[level] ?? 0;
    const nextLevelXP = LEVEL_THRESHOLDS[level + 1];
    const span = Math.max(1, nextLevelXP - currentLevelXP);
    return {
        percent: Math.max(0, Math.min(((xp - currentLevelXP) / span) * 100, 100)),
        xpNeeded: Math.max(0, nextLevelXP - xp),
        isMax: false
    };
}

export function createEventBatch() {
    return { xpEvents: [], levelUps: [], unlockedAchievements: [], confetti: 0 };
}

function mergeEvents(target, source) {
    target.xpEvents.push(...source.xpEvents);
    target.levelUps.push(...source.levelUps);
    target.unlockedAchievements.push(...source.unlockedAchievements);
    target.confetti = Math.max(target.confetti, source.confetti);
    return target;
}

/**
 * Award or deduct XP cleanly, clamping XP >= 0 and only counting actual
 * habit completions when countCompletionDelta is non-zero.
 */
export function awardXP(amount, reason, { countCompletionDelta = 0 } = {}) {
    const events = createEventBatch();

    state.player.xp = Math.max(0, state.player.xp + amount);
    if (countCompletionDelta !== 0) {
        state.player.totalCompletions = Math.max(
            0,
            state.player.totalCompletions + countCompletionDelta
        );
    }

    events.xpEvents.push({ amount, reason });

    const oldLevel = state.player.level;
    const newLevel = calculateLevel(state.player.xp);
    state.player.level = newLevel;

    if (newLevel > oldLevel) {
        events.levelUps.push({ oldLevel, newLevel });
        events.confetti = Math.max(events.confetti, 50);

        if (newLevel >= 5) mergeEvents(events, unlockAchievement('levelUp5'));
        if (newLevel >= 10) mergeEvents(events, unlockAchievement('levelUp10'));
        if (newLevel >= 15) mergeEvents(events, unlockAchievement('levelUp15'));
    }

    if (state.player.totalCompletions >= 100) mergeEvents(events, unlockAchievement('habitHero'));
    if (state.player.totalCompletions >= 500) mergeEvents(events, unlockAchievement('veteran'));
    if (state.player.totalCompletions >= 1000) mergeEvents(events, unlockAchievement('legendary'));

    savePlayer();
    return events;
}

export function unlockAchievement(achievementId) {
    const events = createEventBatch();
    const achievement = ACHIEVEMENTS[achievementId];
    if (!achievement || state.player.achievements.includes(achievementId)) {
        return events;
    }

    state.player.achievements.push(achievementId);
    events.unlockedAchievements.push(achievement);
    events.confetti = Math.max(events.confetti, 20);

    const rewardEvents = awardXP(achievement.xpReward, `Achievement: ${achievement.name}`);
    mergeEvents(events, rewardEvents);

    savePlayer();
    return events;
}

export function checkDailyReset() {
    const today = toLocalDateKey();
    if (state.player.lastDailyReset !== today) {
        state.player.dailyBonusClaimed = false;
        state.player.lastDailyReset = today;
        savePlayer();
    }
}

export function evaluatePostToggleAchievements(wasCompleted, toggledDate = toLocalDateKey()) {
    const events = createEventBatch();
    // The app can stay open across midnight, so make sure the daily flag is current.
    checkDailyReset();
    const today = toLocalDateKey();
    const toggledToday = toggledDate === today;

    if (!wasCompleted && state.player.totalCompletions === 1) {
        mergeEvents(events, unlockAchievement('firstStep'));
    }

    // Daily achievements only react to changes made to today's check-ins.
    if (toggledToday && !wasCompleted) {
        const completedTodayCount = state.habits
            .filter(h => (h.completedDates || []).includes(today)).length;

        if (completedTodayCount >= 3) {
            mergeEvents(events, unlockAchievement('tripleThreat'));
        }

        const allCompletedToday =
            state.habits.length > 0 && completedTodayCount === state.habits.length;

        if (allCompletedToday && !state.player.dailyBonusClaimed) {
            state.player.dailyBonusClaimed = true;
            savePlayer();
            mergeEvents(events, awardXP(50, 'Daily bonus (all habits)'));
            mergeEvents(events, unlockAchievement('perfectDay'));
        }
    }

    state.habits.forEach(habit => {
        const streak = calculateStreak(habit);
        if (streak >= 7) mergeEvents(events, unlockAchievement('weekWarrior'));
        if (streak >= 30) mergeEvents(events, unlockAchievement('monthlyMaster'));
    });

    const weekDates = getWeekDates(0);
    const allDaysPerfect =
        state.habits.length > 0 &&
        weekDates.every(date => state.habits.every(h => (h.completedDates || []).includes(date)));
    if (allDaysPerfect) {
        mergeEvents(events, unlockAchievement('perfectWeek'));
    }

    return events;
}
