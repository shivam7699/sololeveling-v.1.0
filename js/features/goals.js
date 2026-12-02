import { state, saveGoals, saveLinks, generateId } from '../core/state.js';
import { addDays, toLocalDateKey } from '../core/dates.js';
import { awardXP, createEventBatch } from './gamification.js';

const MILESTONES = [
    { threshold: 25, xp: 25, label: '25% goal progress' },
    { threshold: 50, xp: 50, label: '50% goal progress' },
    { threshold: 75, xp: 75, label: '75% goal progress' },
    { threshold: 100, xp: 150, label: '🎉 Goal completed!' }
];

const GOAL_CREATED_XP = 10;

const round2 = n => Math.round(n * 100) / 100;

/* ---------------------------------------------------------------- links */

export function getLinksForGoal(goalId) {
    return state.links.filter(l => l.goalId === goalId);
}

export function getLinksForHabit(habitId) {
    return state.links.filter(l => l.habitId === habitId);
}

/** Remove links that point at a goal or habit that no longer exists. */
export function removeLinksFor({ goalId, habitId }) {
    const before = state.links.length;
    state.links = state.links.filter(l =>
        !((goalId && l.goalId === goalId) || (habitId && l.habitId === habitId)));
    if (state.links.length !== before) saveLinks();
}

function normaliseAmount(value) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? round2(n) : 1;
}

/**
 * Replace the habit links of a goal.
 * entries: [{ habitId, amount }]. Existing links keep their startDate; new ones start today.
 */
export function setGoalLinks(goalId, entries) {
    if (!state.goals.some(g => g.id === goalId)) return false;
    const existing = new Map(getLinksForGoal(goalId).map(l => [l.habitId, l]));
    const habitIds = new Set(state.habits.map(h => h.id));
    const today = toLocalDateKey();
    const next = [];
    const seen = new Set();

    (entries || []).forEach(({ habitId, amount }) => {
        if (!habitIds.has(habitId) || seen.has(habitId)) return;
        seen.add(habitId);
        next.push({
            goalId,
            habitId,
            amountPerCompletion: normaliseAmount(amount),
            startDate: existing.get(habitId)?.startDate || today
        });
    });

    state.links = state.links.filter(l => l.goalId !== goalId).concat(next);
    saveLinks();
    return true;
}

/** Replace the goal links of a habit (amount 1 for new links, existing amounts are kept). */
export function setHabitLinks(habitId, goalIds) {
    if (!state.habits.some(h => h.id === habitId)) return false;
    const wanted = new Set(goalIds || []);
    const validGoals = new Set(state.goals.map(g => g.id));
    const today = toLocalDateKey();

    const kept = state.links.filter(l => l.habitId !== habitId || wanted.has(l.goalId));
    const have = new Set(kept.filter(l => l.habitId === habitId).map(l => l.goalId));
    wanted.forEach(goalId => {
        if (validGoals.has(goalId) && !have.has(goalId)) {
            kept.push({ goalId, habitId, amountPerCompletion: 1, startDate: today });
        }
    });

    state.links = kept;
    saveLinks();
    return true;
}

/* ------------------------------------------------------------- progress */

/** Sum of what one link contributed between two dates (inclusive). */
function linkContribution(link, from, to) {
    const habit = state.habits.find(h => h.id === link.habitId);
    if (!habit) return 0;
    const start = from > link.startDate ? from : link.startDate;
    const count = (habit.completedDates || []).filter(d => d >= start && d <= to).length;
    return count * link.amountPerCompletion;
}

/** Unclamped progress: manual adjustment + everything linked habits contributed. */
function getGoalRaw(goal) {
    const today = toLocalDateKey();
    const linked = getLinksForGoal(goal.id)
        .reduce((sum, link) => sum + linkContribution(link, link.startDate, today), 0);
    return round2((goal.manualAdjustment || 0) + linked);
}

/** Current progress, always derived (never stored) and clamped to 0..target. */
export function getGoalCurrent(goal) {
    return Math.max(0, Math.min(goal.targetValue, getGoalRaw(goal)));
}

export function getGoalPercent(goal) {
    return goal.targetValue > 0
        ? Math.min(100, Math.round((getGoalCurrent(goal) / goal.targetValue) * 100))
        : 0;
}

/**
 * Pace of a goal fed by habits: progress from the last 7 days projected to the deadline.
 * status: 'done' | 'on-track' | 'behind' | 'overdue' | null (no deadline / no links)
 */
export function getGoalPace(goal) {
    const links = getLinksForGoal(goal.id);
    const today = toLocalDateKey();
    const weekStart = addDays(today, -6);
    const last7 = round2(links.reduce((s, l) => s + linkContribution(l, weekStart, today), 0));
    const current = getGoalCurrent(goal);

    if (current >= goal.targetValue) return { status: 'done', last7 };
    if (!links.length || !goal.targetDate) return { status: null, last7 };

    const [y, m, d] = goal.targetDate.split('-').map(Number);
    const [ty, tm, td] = today.split('-').map(Number);
    const daysLeft = Math.round((new Date(y, m - 1, d) - new Date(ty, tm - 1, td)) / 86400000);
    if (daysLeft < 0) return { status: 'overdue', last7 };

    const projected = current + (last7 / 7) * daysLeft;
    return { status: projected >= goal.targetValue ? 'on-track' : 'behind', last7 };
}

/** Pay each milestone XP once per goal (never revoked, so unchecking can't be exploited). */
function claimMilestones(goal) {
    const events = createEventBatch();
    if (!Array.isArray(goal.milestonesClaimed)) goal.milestonesClaimed = [];
    const progress = goal.targetValue > 0 ? (getGoalCurrent(goal) / goal.targetValue) * 100 : 0;

    MILESTONES.forEach(milestone => {
        if (progress >= milestone.threshold && !goal.milestonesClaimed.includes(milestone.threshold)) {
            goal.milestonesClaimed.push(milestone.threshold);
            const xpResult = awardXP(milestone.xp, milestone.label);
            events.xpEvents.push(...xpResult.xpEvents);
            events.levelUps.push(...xpResult.levelUps);
            events.unlockedAchievements.push(...xpResult.unlockedAchievements);
            events.confetti = Math.max(
                events.confetti,
                milestone.threshold === 100 ? 100 : xpResult.confetti
            );
        }
    });
    return events;
}

/**
 * Called after a habit check-in is toggled. Returns which goals moved and any milestone events.
 * impacts: [{ goalId, goalName, amount, unit }] (amount is negative when un-checking).
 */
export function applyHabitToggleToGoals(habitId, dateStr, completed) {
    const today = toLocalDateKey();
    const events = createEventBatch();
    const impacts = [];

    getLinksForHabit(habitId).forEach(link => {
        if (dateStr < link.startDate || dateStr > today) return;
        const goal = state.goals.find(g => g.id === link.goalId);
        if (!goal) return;

        impacts.push({
            goalId: goal.id,
            goalName: goal.name,
            amount: completed ? link.amountPerCompletion : -link.amountPerCompletion,
            unit: goal.unit
        });

        if (completed) {
            const e = claimMilestones(goal);
            events.xpEvents.push(...e.xpEvents);
            events.levelUps.push(...e.levelUps);
            events.unlockedAchievements.push(...e.unlockedAchievements);
            events.confetti = Math.max(events.confetti, e.confetti);
        }
    });

    if (impacts.length) saveGoals();
    return { impacts, events };
}

/* ---------------------------------------------------------------- goals */

export function addGoal({ name, description, icon, category, priority, targetValue, unit, targetDate, habitLinks }) {
    const trimmed = (name || '').trim();
    if (!trimmed) return null;

    const parsedTarget = parseInt(targetValue, 10);
    const goal = {
        id: generateId(),
        name: trimmed,
        description: (description || '').trim(),
        icon: icon || 'book',
        category: category || 'personal',
        priority: priority || 'medium',
        targetValue: Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : 10,
        unit: (unit || 'units').trim() || 'units',
        manualAdjustment: 0,
        milestonesClaimed: [],
        targetDate: targetDate || null,
        createdAt: new Date().toISOString()
    };

    state.goals.push(goal);
    saveGoals();
    if (habitLinks?.length) setGoalLinks(goal.id, habitLinks);
    const events = awardXP(GOAL_CREATED_XP, 'Goal created');
    return { goal, events };
}

export function deleteGoal(goalId) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return false;

    const untouched = getGoalCurrent(goal) === 0 && !(goal.milestonesClaimed || []).length;

    state.goals = state.goals.filter(g => g.id !== goalId);
    saveGoals();
    removeLinksFor({ goalId });

    // Refund the creation XP if no progress was made, so create/delete cannot farm XP.
    if (untouched) awardXP(-GOAL_CREATED_XP, 'Goal removed');
    return true;
}

/** Manual +/- adjustment on top of whatever linked habits contributed. */
export function changeGoalValue(goalId, delta) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return null;

    const raw = getGoalRaw(goal);
    const wanted = Math.max(0, Math.min(goal.targetValue, Math.min(raw, goal.targetValue) + delta));
    const before = getGoalCurrent(goal);
    goal.manualAdjustment = round2((goal.manualAdjustment || 0) + (wanted - raw));

    const events = delta > 0 && getGoalCurrent(goal) > before
        ? claimMilestones(goal)
        : createEventBatch();

    saveGoals();
    return { goal, events };
}
