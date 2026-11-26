import { state, saveGoals, generateId } from '../core/state.js';
import { awardXP, createEventBatch } from './gamification.js';

const MILESTONES = [
    { threshold: 25, xp: 25, label: '25% goal progress' },
    { threshold: 50, xp: 50, label: '50% goal progress' },
    { threshold: 75, xp: 75, label: '75% goal progress' },
    { threshold: 100, xp: 150, label: '🎉 Goal completed!' }
];

export function addGoal({ name, description, icon, category, priority, targetValue, unit, targetDate }) {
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
        currentValue: 0,
        milestonesClaimed: [],
        targetDate: targetDate || null,
        createdAt: new Date().toISOString()
    };

    state.goals.push(goal);
    saveGoals();
    const events = awardXP(10, 'Goal created');
    return { goal, events };
}

export function deleteGoal(goalId) {
    const before = state.goals.length;
    state.goals = state.goals.filter(g => g.id !== goalId);
    if (state.goals.length !== before) {
        saveGoals();
        return true;
    }
    return false;
}

export function changeGoalValue(goalId, delta) {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return null;

    if (!Array.isArray(goal.milestonesClaimed)) {
        goal.milestonesClaimed = [];
    }

    const oldValue = goal.currentValue;
    goal.currentValue = Math.max(0, Math.min(goal.targetValue, oldValue + delta));
    const events = createEventBatch();

    if (delta > 0 && goal.currentValue > oldValue && goal.targetValue > 0) {
        const progress = (goal.currentValue / goal.targetValue) * 100;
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
    }

    saveGoals();
    return { goal, events };
}
