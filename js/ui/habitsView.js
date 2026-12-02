import { state, escapeHtml } from '../core/state.js';
import { WEEK_DAYS, calculateStreak, getWeekDates, parseLocalDate, toLocalDateKey } from '../core/dates.js';
import { HABIT_ICONS } from '../features/icons.js';
import {
    addHabit,
    calculateTodaysGoal,
    deleteHabit,
    getWeeklyStats,
    hasReachedMax,
    toggleHabitDay,
    updateHabit
} from '../features/habits.js';
import { getLinksForHabit, setHabitLinks } from '../features/goals.js';
import { processGamificationEvents, showGoalProgress } from './playerView.js';
import { renderGoals } from './goalsView.js';
import { readGoalPicker, renderGoalPicker } from './linkPicker.js';

let selectedIcon = 'fitness';
let editingHabitId = null;

export function renderWeekDays() {
    const container = document.getElementById('week-days');
    if (!container) return;

    const dates = getWeekDates(state.selectedWeekOffset);
    const todayStr = toLocalDateKey();

    container.innerHTML = dates.map((date, i) => {
        const dayNum = parseLocalDate(date).getDate();
        const isToday = date === todayStr;
        return `
            <div class="flex flex-col items-center text-center sm:w-9">
                <p class="text-xs mb-1" style="color: var(--muted);">${WEEK_DAYS[i]}</p>
                <div class="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-medium ${isToday ? 'text-black' : ''}"
                     style="${isToday ? 'background: var(--accent);' : ''}">${dayNum}</div>
            </div>
        `;
    }).join('');
}

export function updateWeekLabel() {
    const labelEl = document.getElementById('week-label');
    if (!labelEl) return;

    const offset = state.selectedWeekOffset;
    if (offset === 0) {
        labelEl.textContent = 'This Week';
    } else if (offset === -1) {
        labelEl.textContent = 'Last Week';
    } else if (offset === 1) {
        labelEl.textContent = 'Next Week';
    } else {
        const dates = getWeekDates(offset);
        const startDate = parseLocalDate(dates[0]);
        const endDate = parseLocalDate(dates[6]);
        labelEl.textContent = `${startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    }
}

export function renderHabits() {
    const container = document.getElementById('habits-container');
    const emptyState = document.getElementById('empty-state');
    if (!container || !emptyState) return;

    const dates = getWeekDates(state.selectedWeekOffset);
    const todayStr = toLocalDateKey();

    if (!state.habits.length) {
        container.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';

    container.innerHTML = state.habits.map((habit, index) => {
        const streak = calculateStreak(habit);
        const streakClass = streak >= 30 ? 'streak-30' : streak >= 7 ? 'streak-7' : '';
        const isProgressive = Boolean(habit.progressive);
        const todayGoal = isProgressive ? calculateTodaysGoal(habit) : null;
        const reachedMax = isProgressive ? hasReachedMax(habit) : false;
        const goalBadges = getLinksForHabit(habit.id)
            .map(l => state.goals.find(g => g.id === l.goalId))
            .filter(Boolean)
            .map(g => `<span class="link-chip" title="Counts toward this goal"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="5"/></svg> ${escapeHtml(g.name)}</span>`)
            .join('');
        const progressRatio = isProgressive && habit.maxValue > 0
            ? Math.min(100, (todayGoal / habit.maxValue) * 100)
            : 100;

        return `
            <div class="habit-card p-5 slide-up ${streakClass} ${isProgressive ? 'progressive' : ''}" style="opacity: 0; animation-delay: ${0.1 * (index + 1)}s;">
                <div class="flex items-start justify-between mb-4">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-xl flex items-center justify-center" style="background: var(--accent-dim); color: var(--accent);">
                            ${HABIT_ICONS[habit.icon] || HABIT_ICONS.fitness}
                        </div>
                        <div>
                            <h3 class="font-semibold text-lg">${escapeHtml(habit.name)}</h3>
                            <div class="flex items-center gap-2 mt-1">
                                ${streak > 0 ? `<span class="streak-badge">${streak} day streak</span>` : ''}
                                ${reachedMax ? '<span class="max-badge">MAX</span>' : ''}
                            </div>
                            ${goalBadges ? `<div class="flex flex-wrap gap-1 mt-1">${goalBadges}</div>` : ''}
                        </div>
                    </div>
                    <div class="flex items-center gap-1">
                    <button type="button" class="delete-btn" data-action="edit-habit" data-habit-id="${escapeHtml(habit.id)}" aria-label="Edit habit">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>
                        </svg>
                    </button>
                    <button type="button" class="delete-btn" data-action="delete-habit" data-habit-id="${escapeHtml(habit.id)}" aria-label="Delete habit">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                    </div>
                </div>

                ${isProgressive ? `
                    <div class="progress-goal mb-2">
                        <span style="color: var(--muted);">Today's goal</span>
                        <span class="font-bold">${todayGoal.toFixed(1)} ${escapeHtml(habit.unit || 'units')}</span>
                        <span class="text-xs" style="color: var(--muted);">(Day ${(habit.completedDates || []).filter(d => d !== todayStr).length + 1})</span>
                    </div>
                    <div class="progress-bar-container mb-3">
                        <div class="progress-bar-fill" style="width: ${progressRatio}%"></div>
                    </div>
                ` : ''}

                <div class="grid grid-cols-7 gap-1.5 sm:flex sm:gap-2">
                    ${dates.map(date => {
                        const isCompleted = (habit.completedDates || []).includes(date);
                        const isToday = date === todayStr;
                        const isFuture = date > todayStr;
                        const dayNum = parseLocalDate(date).getDate();
                        return `
                            <button
                                type="button"
                                class="day-btn ${isCompleted ? 'completed' : ''} ${isToday ? 'today' : ''} ${isFuture ? 'future-date' : ''}"
                                ${isFuture ? 'disabled title="Cannot mark future dates"' : `data-action="toggle-day" data-habit-id="${escapeHtml(habit.id)}" data-date="${date}"`}
                                aria-label="${isFuture ? 'Future date (locked)' : isCompleted ? 'Mark incomplete' : 'Mark complete'}"
                            >
                                ${isCompleted
                                    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>'
                                    : isFuture
                                        ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
                                        : dayNum}
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }).join('');
}

export function updateStats() {
    const stats = getWeeklyStats(state.selectedWeekOffset);

    const todayEl = document.getElementById('today-completed');
    const progressEl = document.getElementById('today-progress');
    const streakEl = document.getElementById('best-streak');
    const weekEl = document.getElementById('week-completion');
    const totalEl = document.getElementById('total-habits');

    if (todayEl) todayEl.textContent = `${stats.todayCompleted}/${stats.totalHabits}`;
    if (progressEl) progressEl.style.width = `${stats.todayPercent}%`;
    if (streakEl) streakEl.textContent = String(stats.bestStreak);
    if (weekEl) weekEl.textContent = `${stats.weekPercent}%`;
    if (totalEl) totalEl.textContent = String(stats.totalHabits);
}

function selectHabitIconButton(btn) {
    document.querySelectorAll('#icon-picker .icon-btn').forEach(b => {
        b.style.borderColor = 'var(--border)';
        b.style.background = 'transparent';
    });
    btn.style.borderColor = 'var(--accent)';
    btn.style.background = 'var(--accent-dim)';
    selectedIcon = btn.dataset.icon || 'fitness';
}

function updateExampleProgression() {
    const startRaw = parseFloat(document.getElementById('start-value')?.value);
    const incRaw = parseFloat(document.getElementById('increment')?.value);
    const start = Number.isFinite(startRaw) ? startRaw : 1.0;
    const increment = Number.isFinite(incRaw) ? incRaw : 0.5;
    const unit = document.getElementById('unit')?.value || 'Liters';
    const exampleDiv = document.getElementById('example-progression');
    if (exampleDiv) {
        exampleDiv.textContent = `Day 1: ${start} ${unit} → Day 2: ${(start + increment).toFixed(1)} ${unit} → Day 3: ${(start + increment * 2).toFixed(1)} ${unit}`;
    }
}

function toggleProgressiveFields() {
    const toggle = document.getElementById('progressive-toggle');
    const fields = document.getElementById('progressive-fields');
    if (!toggle || !fields) return;

    if (toggle.checked) {
        fields.classList.remove('hidden');
        fields.classList.add('visible');
        updateExampleProgression();
    } else {
        fields.classList.remove('visible');
        fields.classList.add('hidden');
    }
}

function setHabitModalMode(editing) {
    const title = document.getElementById('habit-modal-title');
    const submit = document.getElementById('habit-modal-submit');
    if (title) title.textContent = editing ? 'Edit Habit' : 'New Habit';
    if (submit) submit.textContent = editing ? 'Save' : 'Add Habit';
    // Progressive settings are only chosen when creating a habit.
    const row = document.getElementById('progressive-toggle-row');
    if (row) row.style.display = editing ? 'none' : '';
}

export function openHabitModal() {
    const modal = document.getElementById('modal');
    if (!modal) return;
    editingHabitId = null;
    setHabitModalMode(false);
    renderGoalPicker(document.getElementById('habit-goal-picker'), new Set());
    modal.classList.add('active');
    document.getElementById('habit-name')?.focus();

    const toggle = document.getElementById('progressive-toggle');
    if (toggle) {
        toggle.checked = false;
        toggleProgressiveFields();
    }

    const defaultBtn = document.querySelector('#icon-picker .icon-btn[data-icon="fitness"]');
    if (defaultBtn) selectHabitIconButton(defaultBtn);
}

function openEditHabitModal(habitId) {
    const habit = state.habits.find(h => h.id === habitId);
    const modal = document.getElementById('modal');
    if (!habit || !modal) return;
    editingHabitId = habit.id;
    setHabitModalMode(true);
    document.getElementById('progressive-fields')?.classList.replace('visible', 'hidden');
    const nameInput = document.getElementById('habit-name');
    if (nameInput) nameInput.value = habit.name;
    renderGoalPicker(
        document.getElementById('habit-goal-picker'),
        new Set(getLinksForHabit(habit.id).map(l => l.goalId))
    );
    const iconButtons = [...document.querySelectorAll('#icon-picker .icon-btn')];
    const iconBtn = iconButtons.find(b => b.dataset.icon === habit.icon)
        || iconButtons.find(b => b.dataset.icon === 'fitness');
    if (iconBtn) selectHabitIconButton(iconBtn);
    modal.classList.add('active');
    nameInput?.focus();
}

export function closeHabitModal() {
    document.getElementById('modal')?.classList.remove('active');
    editingHabitId = null;
    const nameInput = document.getElementById('habit-name');
    if (nameInput) nameInput.value = '';
}

export function initHabitsUI(onHabitsMutated) {
    const container = document.getElementById('habits-container');
    container?.addEventListener('click', e => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;

        const action = btn.dataset.action;
        const habitId = btn.dataset.habitId;

        if (action === 'toggle-day') {
            const result = toggleHabitDay(habitId, btn.dataset.date);
            if (!result) return;
            renderHabits();
            updateStats();
            renderGoals();
            result.goalImpacts?.forEach((impact, i) => showGoalProgress(impact, i));
            processGamificationEvents(result.events);
            onHabitsMutated?.();
            setTimeout(() => {
                document.querySelectorAll('.day-btn.completed').forEach(el => el.classList.add('check-animation'));
            }, 10);
        } else if (action === 'edit-habit') {
            openEditHabitModal(habitId);
        } else if (action === 'delete-habit') {
            const linkedCount = getLinksForHabit(habitId).length;
            const warning = linkedCount
                ? `Delete this habit?\n\nIt feeds ${linkedCount} goal(s). Those goals will lose the progress this habit gave them.`
                : 'Delete this habit?';
            if (!confirm(warning)) return;
            if (deleteHabit(habitId)) {
                renderHabits();
                renderGoals();
                updateStats();
                onHabitsMutated?.();
            }
        }
    });

    document.getElementById('icon-picker')?.addEventListener('click', e => {
        const btn = e.target.closest('.icon-btn');
        if (btn) selectHabitIconButton(btn);
    });

    document.getElementById('progressive-toggle')?.addEventListener('change', toggleProgressiveFields);
    document.getElementById('start-value')?.addEventListener('input', updateExampleProgression);
    document.getElementById('increment')?.addEventListener('input', updateExampleProgression);
    document.getElementById('unit')?.addEventListener('change', updateExampleProgression);

    document.getElementById('habit-modal-cancel')?.addEventListener('click', closeHabitModal);
    document.getElementById('modal')?.addEventListener('click', e => {
        if (e.target.id === 'modal') closeHabitModal();
    });

    document.getElementById('add-habit-form')?.addEventListener('submit', e => {
        e.preventDefault();
        const nameInput = document.getElementById('habit-name');
        if (editingHabitId) {
            const updated = updateHabit(editingHabitId, { name: nameInput?.value, icon: selectedIcon });
            if (!updated) return;
            setHabitLinks(updated.id, readGoalPicker(document.getElementById('habit-goal-picker')));
            closeHabitModal();
            renderHabits();
            renderGoals();
            onHabitsMutated?.();
            return;
        }
        const progressive = Boolean(document.getElementById('progressive-toggle')?.checked);
        const created = addHabit({
            name: nameInput?.value,
            icon: selectedIcon,
            progressive,
            startValue: parseFloat(document.getElementById('start-value')?.value),
            increment: parseFloat(document.getElementById('increment')?.value),
            maxValue: parseFloat(document.getElementById('max-value')?.value),
            unit: document.getElementById('unit')?.value,
            goalIds: readGoalPicker(document.getElementById('habit-goal-picker'))
        });
        if (!created) return;

        closeHabitModal();
        renderHabits();
        renderGoals();
        updateStats();
        onHabitsMutated?.();
    });
}
