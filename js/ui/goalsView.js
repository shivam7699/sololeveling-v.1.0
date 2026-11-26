import { state, escapeHtml } from '../core/state.js';
import { parseLocalDate } from '../core/dates.js';
import { GOAL_ICONS } from '../features/icons.js';
import { addGoal, changeGoalValue, deleteGoal } from '../features/goals.js';
import { processGamificationEvents } from './playerView.js';

let selectedGoalIcon = 'book';

const PRIORITY_BADGE = {
    low: { color: '#6b7d8f', emoji: '🟢', label: 'Low' },
    medium: { color: '#ffd93d', emoji: '🟡', label: 'Medium' },
    high: { color: '#ff6b6b', emoji: '🔴', label: 'High' }
};

const CATEGORY_BADGE = {
    personal: '👤 Personal',
    career: '💼 Career',
    health: '💪 Health',
    learning: '📚 Learning',
    financial: '💰 Financial',
    other: '⭐ Other'
};

function formatDaysLeftLabel(targetDate) {
    if (!targetDate) return '';
    const due = parseLocalDate(targetDate);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));

    if (diffDays > 1) return `📅 ${diffDays} days left`;
    if (diffDays === 1) return '📅 Tomorrow';
    if (diffDays === 0) return '📅 Due today';
    return `📅 Overdue (${Math.abs(diffDays)}d)`;
}

export function renderGoals() {
    const container = document.getElementById('goals-container');
    const emptyState = document.getElementById('empty-goals-state');
    if (!container || !emptyState) return;

    if (!state.goals.length) {
        container.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';

    container.innerHTML = state.goals.map((goal, index) => {
        const progress = goal.targetValue > 0
            ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100))
            : 0;
        const priority = PRIORITY_BADGE[goal.priority] || PRIORITY_BADGE.medium;
        const categoryLabel = CATEGORY_BADGE[goal.category] || CATEGORY_BADGE.personal;
        const dueLabel = formatDaysLeftLabel(goal.targetDate);

        return `
            <div class="habit-card p-5 slide-up" style="opacity: 0; animation-delay: ${0.1 * (index + 1)}s;">
                <div class="flex items-start justify-between mb-4">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-xl flex items-center justify-center" style="background: var(--accent-dim); color: var(--accent);">
                            ${GOAL_ICONS[goal.icon] || GOAL_ICONS.target}
                        </div>
                        <div class="flex-1">
                            <h3 class="font-semibold text-lg">${escapeHtml(goal.name)}</h3>
                            <p class="text-xs mt-1" style="color: var(--muted);">${escapeHtml(goal.description) || 'No description'}</p>
                            <div class="flex flex-wrap items-center gap-2 mt-2">
                                <span class="streak-badge" style="background: ${priority.color}20; color: ${priority.color};">${priority.emoji} ${priority.label}</span>
                                <span class="streak-badge">${categoryLabel}</span>
                                ${dueLabel ? `<span class="text-xs" style="color: var(--muted);">${dueLabel}</span>` : ''}
                            </div>
                        </div>
                    </div>
                    <button type="button" class="delete-btn" data-action="delete-goal" data-goal-id="${escapeHtml(goal.id)}" aria-label="Delete goal">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>

                <div class="mb-4">
                    <div class="flex justify-between mb-2">
                        <span class="text-sm" style="color: var(--muted);">Progress</span>
                        <span class="text-sm font-bold" style="color: var(--accent);">${goal.currentValue}/${goal.targetValue} ${escapeHtml(goal.unit)}</span>
                    </div>
                    <div class="progress-bar-container">
                        <div class="progress-bar-fill" style="width: ${progress}%; background: ${progress >= 100 ? '#22c55e' : 'linear-gradient(90deg, var(--accent), #00ffcc)'}; transition: width 0.3s ease;"></div>
                    </div>
                    <p class="text-xs mt-1" style="color: var(--muted);">${progress}% complete</p>
                </div>

                <div class="flex gap-2">
                    <button type="button" class="flex-1 py-2 rounded-lg text-sm transition-all flex items-center justify-center" style="background: var(--bg-secondary); color: var(--muted);" data-action="decrease-goal" data-goal-id="${escapeHtml(goal.id)}" aria-label="Decrease progress">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                    </button>
                    <button type="button" class="flex-1 py-2 rounded-lg text-sm transition-all flex items-center justify-center" style="background: var(--accent); color: var(--bg); font-weight: 600;" data-action="increase-goal" data-goal-id="${escapeHtml(goal.id)}" aria-label="Increase progress">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="12" y1="5" x2="12" y2="19"></line>
                            <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function selectGoalIconButton(btn) {
    document.querySelectorAll('#goal-icon-picker .icon-btn').forEach(b => {
        b.style.borderColor = 'var(--border)';
        b.style.background = 'transparent';
    });
    btn.style.borderColor = 'var(--accent)';
    btn.style.background = 'var(--accent-dim)';
    selectedGoalIcon = btn.dataset.icon || 'book';
}

export function openGoalModal() {
    const modal = document.getElementById('goal-modal');
    if (!modal) return;
    modal.classList.add('active');
    document.getElementById('goal-name')?.focus();

    const targetInput = document.getElementById('goal-target-value');
    const unitInput = document.getElementById('goal-unit');
    if (targetInput) targetInput.value = '10';
    if (unitInput) unitInput.value = 'books';

    const defaultBtn = document.querySelector('#goal-icon-picker .icon-btn[data-icon="book"]');
    if (defaultBtn) selectGoalIconButton(defaultBtn);
}

export function closeGoalModal() {
    document.getElementById('goal-modal')?.classList.remove('active');
    const nameInput = document.getElementById('goal-name');
    const descInput = document.getElementById('goal-description');
    if (nameInput) nameInput.value = '';
    if (descInput) descInput.value = '';
}

export function initGoalsUI() {
    document.getElementById('goals-container')?.addEventListener('click', e => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;

        const action = btn.dataset.action;
        const goalId = btn.dataset.goalId;

        if (action === 'delete-goal') {
            if (!confirm('Delete this goal?')) return;
            if (deleteGoal(goalId)) renderGoals();
        } else if (action === 'increase-goal') {
            const result = changeGoalValue(goalId, 1);
            if (result) {
                renderGoals();
                processGamificationEvents(result.events);
            }
        } else if (action === 'decrease-goal') {
            const result = changeGoalValue(goalId, -1);
            if (result) renderGoals();
        }
    });

    document.getElementById('goal-icon-picker')?.addEventListener('click', e => {
        const btn = e.target.closest('.icon-btn');
        if (btn) selectGoalIconButton(btn);
    });

    document.getElementById('goal-modal-cancel')?.addEventListener('click', closeGoalModal);
    document.getElementById('goal-modal')?.addEventListener('click', e => {
        if (e.target.id === 'goal-modal') closeGoalModal();
    });

    document.getElementById('add-goal-form')?.addEventListener('submit', e => {
        e.preventDefault();
        const result = addGoal({
            name: document.getElementById('goal-name')?.value,
            description: document.getElementById('goal-description')?.value,
            icon: selectedGoalIcon,
            category: document.getElementById('goal-category')?.value,
            priority: document.getElementById('goal-priority')?.value,
            targetValue: document.getElementById('goal-target-value')?.value,
            unit: document.getElementById('goal-unit')?.value,
            targetDate: document.getElementById('goal-target-date')?.value
        });
        if (!result) return;

        closeGoalModal();
        renderGoals();
        processGamificationEvents(result.events);
    });
}
