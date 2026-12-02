import { state, escapeHtml } from '../core/state.js';

/**
 * Habit checklist used when creating a goal or editing its links.
 * selected: Map<habitId, amountPerCompletion>
 */
export function renderHabitPicker(container, selected = new Map(), unit = 'units') {
    if (!container) return;
    if (!state.habits.length) {
        container.innerHTML = '<p class="link-picker-empty">No habits yet. Create a habit first, then link it here.</p>';
        return;
    }
    container.innerHTML = state.habits.map(habit => {
        const checked = selected.has(habit.id);
        const amount = selected.get(habit.id) ?? 1;
        return `
            <div class="link-row">
                <label>
                    <input type="checkbox" data-habit-id="${escapeHtml(habit.id)}" ${checked ? 'checked' : ''}>
                    <span class="link-name">${escapeHtml(habit.name)}</span>
                </label>
                <span class="text-xs" style="color: var(--muted);">counts as</span>
                <input type="number" min="0.01" step="any" value="${amount}" data-amount-for="${escapeHtml(habit.id)}" aria-label="Amount per completion">
                <span class="text-xs" style="color: var(--muted);">${escapeHtml(unit)}</span>
            </div>`;
    }).join('');
}

/** Returns [{ habitId, amount }] for the checked rows. */
export function readHabitPicker(container) {
    if (!container) return [];
    return [...container.querySelectorAll('input[type="checkbox"][data-habit-id]:checked')].map(box => {
        const habitId = box.dataset.habitId;
        const amountInput = [...container.querySelectorAll('input[data-amount-for]')]
            .find(i => i.dataset.amountFor === habitId);
        return { habitId, amount: parseFloat(amountInput?.value) };
    });
}

/** Goal checklist used in the habit modal. selected: Set<goalId> */
export function renderGoalPicker(container, selected = new Set()) {
    if (!container) return;
    if (!state.goals.length) {
        container.innerHTML = '<p class="link-picker-empty">No goals yet. Create a goal to link this habit to it.</p>';
        return;
    }
    container.innerHTML = state.goals.map(goal => `
        <div class="link-row">
            <label>
                <input type="checkbox" data-goal-id="${escapeHtml(goal.id)}" ${selected.has(goal.id) ? 'checked' : ''}>
                <span class="link-name">${escapeHtml(goal.name)}</span>
            </label>
        </div>`).join('');
}

export function readGoalPicker(container) {
    if (!container) return [];
    return [...container.querySelectorAll('input[type="checkbox"][data-goal-id]:checked')]
        .map(box => box.dataset.goalId);
}
