import { state } from '../core/state.js';
import { MONTH_NAMES, WEEK_DAYS, getWeekDates, toLocalDateKey } from '../core/dates.js';

// Chart palette (kept in sync with the CSS tokens in styles/theme.css)
const CHART = {
    accent: '#00d4aa',
    accentFill: 'rgba(0, 212, 170, 0.1)',
    success: '#00d4aa',
    track: '#2a3a4a',
    text: '#6b7d8f',
    grid: 'rgba(255, 255, 255, 0.06)',
    bg: '#0a0f14'
};

const charts = {
    pie: null,
    bar: null,
    line: null,
    monthlyPie: null,
    monthlyBar: null,
    monthlyLine: null
};

function destroyChart(key) {
    if (charts[key]) {
        charts[key].destroy();
        charts[key] = null;
    }
}

export function updateWeeklyCharts() {
    if (typeof window.Chart === 'undefined') return;

    const dates = getWeekDates(state.selectedWeekOffset);
    const todayStr = toLocalDateKey();
    const totalHabits = state.habits.length;

    let completedToday = 0;
    state.habits.forEach(h => {
        if ((h.completedDates || []).includes(todayStr)) completedToday++;
    });
    const remaining = Math.max(0, totalHabits - completedToday);

    const pieCtx = document.getElementById('pieChart')?.getContext('2d');
    if (pieCtx) {
        destroyChart('pie');
        charts.pie = new window.Chart(pieCtx, {
            type: 'pie',
            data: {
                labels: ['Completed', 'Remaining'],
                datasets: [{
                    data: totalHabits ? [completedToday, remaining] : [0, 1],
                    backgroundColor: [CHART.success, CHART.track],
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: { legend: { display: false } }
            }
        });
    }

    const perDayCounts = dates.map(date => {
        let count = 0;
        state.habits.forEach(h => {
            if ((h.completedDates || []).includes(date)) count++;
        });
        return count;
    });

    const barCtx = document.getElementById('barChart')?.getContext('2d');
    if (barCtx) {
        destroyChart('bar');
        charts.bar = new window.Chart(barCtx, {
            type: 'bar',
            data: {
                labels: WEEK_DAYS,
                datasets: [{
                    label: 'completed',
                    data: perDayCounts,
                    backgroundColor: CHART.accent,
                    borderRadius: 6,
                    barPercentage: 0.6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        suggestedMax: Math.max(1, totalHabits),
                        grid: { color: CHART.grid },
                        ticks: { color: CHART.text, stepSize: 1, precision: 0 }
                    },
                    x: { ticks: { color: CHART.text } }
                },
                plugins: { legend: { display: false } }
            }
        });
    }

    const completionPercentages = dates.map(date => {
        if (totalHabits === 0) return 0;
        let completed = 0;
        state.habits.forEach(h => {
            if ((h.completedDates || []).includes(date)) completed++;
        });
        return Math.round((completed / totalHabits) * 100);
    });

    const lineCtx = document.getElementById('lineChart')?.getContext('2d');
    if (lineCtx) {
        destroyChart('line');
        charts.line = new window.Chart(lineCtx, {
            type: 'line',
            data: {
                labels: WEEK_DAYS,
                datasets: [{
                    label: 'completion %',
                    data: completionPercentages,
                    borderColor: CHART.accent,
                    backgroundColor: CHART.accentFill,
                    borderWidth: 2,
                    pointBackgroundColor: CHART.accent,
                    pointBorderColor: CHART.bg,
                    pointBorderWidth: 1,
                    pointRadius: 3,
                    pointHoverRadius: 5,
                    tension: 0.2,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        grid: { color: CHART.grid },
                        ticks: { color: CHART.text }
                    },
                    x: { ticks: { color: CHART.text } }
                },
                plugins: { legend: { display: false } }
            }
        });
    }
}

export function populateMonthSelector() {
    const selector = document.getElementById('monthSelector');
    if (!selector) return;

    const currentValue = selector.value;
    const months = new Set();

    state.habits.forEach(habit => {
        (habit.completedDates || []).forEach(date => {
            months.add(date.slice(0, 7));
        });
    });
    months.add(toLocalDateKey().slice(0, 7));

    const sortedMonths = Array.from(months).sort().reverse();
    selector.innerHTML = '<option value="">Select Month</option>';

    sortedMonths.forEach(month => {
        const [year, monthNum] = month.split('-');
        const option = document.createElement('option');
        option.value = month;
        option.textContent = `${MONTH_NAMES[parseInt(monthNum, 10) - 1]} ${year}`;
        selector.appendChild(option);
    });

    if (currentValue && sortedMonths.includes(currentValue)) {
        selector.value = currentValue;
    }
}

export function resetMonthlyView() {
    const statsEl = document.getElementById('monthlyStats');
    const chartsEl = document.getElementById('monthlyChartsContainer');
    const calendarEl = document.getElementById('monthCalendar');
    if (statsEl) statsEl.style.display = 'none';
    if (chartsEl) chartsEl.style.display = 'none';
    if (calendarEl) calendarEl.innerHTML = '';
    destroyChart('monthlyPie');
    destroyChart('monthlyBar');
    destroyChart('monthlyLine');
}

function updateMonthlyCharts(month, dailyCompletions, habitCompletions, daysInMonth) {
    if (typeof window.Chart === 'undefined') return;

    const totalHabits = state.habits.length;
    const daysWithData = Object.keys(dailyCompletions).length;
    const daysMissed = Math.max(0, daysInMonth - daysWithData);

    const pieCtx = document.getElementById('monthlyPieChart')?.getContext('2d');
    if (pieCtx) {
        destroyChart('monthlyPie');
        charts.monthlyPie = new window.Chart(pieCtx, {
            type: 'pie',
            data: {
                labels: ['Days with progress', 'Days missed'],
                datasets: [{
                    data: [daysWithData, daysMissed],
                    backgroundColor: [CHART.success, CHART.track],
                    borderColor: 'transparent'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: { legend: { display: false } }
            }
        });
        const label = document.getElementById('monthlyPieLabel');
        if (label) label.textContent = `${daysWithData} days active`;
    }

    const barCtx = document.getElementById('monthlyBarChart')?.getContext('2d');
    if (barCtx) {
        destroyChart('monthlyBar');
        charts.monthlyBar = new window.Chart(barCtx, {
            type: 'bar',
            data: {
                labels: Object.keys(habitCompletions).map(name => (name.length > 8 ? `${name.substring(0, 6)}..` : name)),
                datasets: [{
                    label: 'completions',
                    data: Object.values(habitCompletions),
                    backgroundColor: CHART.accent,
                    borderRadius: 6,
                    barPercentage: 0.6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        suggestedMax: 1,
                        grid: { color: CHART.grid },
                        ticks: { color: CHART.text, stepSize: 1, precision: 0 }
                    },
                    x: { ticks: { color: CHART.text, maxRotation: 45, minRotation: 45 } }
                },
                plugins: { legend: { display: false } }
            }
        });
    }

    const days = [];
    const completionCounts = [];
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${month}-${String(day).padStart(2, '0')}`;
        days.push(day);
        completionCounts.push(dailyCompletions[dateStr] || 0);
    }

    const lineCtx = document.getElementById('monthlyLineChart')?.getContext('2d');
    if (lineCtx) {
        destroyChart('monthlyLine');
        charts.monthlyLine = new window.Chart(lineCtx, {
            type: 'line',
            data: {
                labels: days,
                datasets: [{
                    label: 'completions',
                    data: completionCounts,
                    borderColor: CHART.accent,
                    backgroundColor: CHART.accentFill,
                    borderWidth: 2,
                    pointBackgroundColor: CHART.accent,
                    pointBorderColor: CHART.bg,
                    pointBorderWidth: 1,
                    pointRadius: 2,
                    pointHoverRadius: 4,
                    tension: 0.2,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: Math.max(1, totalHabits),
                        grid: { color: CHART.grid },
                        ticks: { color: CHART.text, stepSize: 1, precision: 0 }
                    },
                    x: {
                        ticks: { color: CHART.text, maxRotation: 0 },
                        title: { display: true, text: 'Day of month', color: CHART.text }
                    }
                },
                plugins: { legend: { display: false } }
            }
        });
    }
}

function generateMonthCalendar(month, daysInMonth, firstDay, dailyCompletions) {
    const calendar = document.getElementById('monthCalendar');
    if (!calendar) return;

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const totalHabits = state.habits.length;
    let html = weekDays
        .map(day => `<div class="text-center text-xs mb-2" style="color: var(--muted);">${day}</div>`)
        .join('');

    for (let i = 0; i < firstDay; i++) {
        html += '<div class="text-center p-2"></div>';
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${month}-${String(day).padStart(2, '0')}`;
        const completed = dailyCompletions[dateStr] || 0;
        const intensity = totalHabits > 0 ? (completed / totalHabits) * 100 : 0;

        let bgColor = 'var(--bg-secondary)';
        let textColor = 'var(--muted)';
        if (completed > 0) {
            textColor = 'var(--fg)';
            if (intensity >= 75) { bgColor = '#00d4aa'; textColor = '#0a0f14'; }
            else if (intensity >= 50) bgColor = 'rgba(0, 212, 170, 0.55)';
            else if (intensity >= 25) bgColor = 'rgba(0, 212, 170, 0.32)';
            else bgColor = 'rgba(0, 212, 170, 0.18)';
        }

        html += `
            <div class="text-center p-2 rounded-lg text-sm transition-all"
                 style="background: ${bgColor}; color: ${textColor}; border: 1px solid var(--border);">
                <div class="font-bold">${day}</div>
                ${completed > 0 ? `<div class="text-xs mt-1">${completed}/${totalHabits}</div>` : ''}
            </div>
        `;
    }

    calendar.innerHTML = html;
}

/** Pure aggregation of one month (YYYY-MM) of habit data. */
export function aggregateMonth(month, habits) {
    const [year, monthNum] = month.split('-').map(Number);
    const daysInMonth = new Date(year, monthNum, 0).getDate();
    const firstDay = new Date(year, monthNum - 1, 1).getDay();

    let totalCheckins = 0;
    const dailyCompletions = {};
    const habitCompletions = new Map();

    habits.forEach(habit => {
        // Habits may share a name: accumulate instead of overwriting.
        if (!habitCompletions.has(habit.name)) habitCompletions.set(habit.name, 0);
        (habit.completedDates || []).forEach(date => {
            if (date.startsWith(month)) {
                totalCheckins++;
                dailyCompletions[date] = (dailyCompletions[date] || 0) + 1;
                habitCompletions.set(habit.name, habitCompletions.get(habit.name) + 1);
            }
        });
    });

    let bestDay = { date: '', count: 0 };
    Object.entries(dailyCompletions).forEach(([date, count]) => {
        if (count > bestDay.count) bestDay = { date, count };
    });

    return {
        daysInMonth,
        firstDay,
        totalCheckins,
        dailyCompletions,
        habitCompletions: Object.fromEntries(habitCompletions),
        bestDay,
        daysWithData: Object.keys(dailyCompletions).length
    };
}

export function loadMonthData() {
    const month = document.getElementById('monthSelector')?.value;
    if (!month) {
        resetMonthlyView();
        return;
    }

    const {
        daysInMonth, firstDay, totalCheckins, dailyCompletions,
        habitCompletions, bestDay, daysWithData
    } = aggregateMonth(month, state.habits);

    const completionRate = Math.round((daysWithData / daysInMonth) * 100);

    document.getElementById('monthDaysCompleted').textContent = String(daysWithData);
    document.getElementById('monthCompletionRate').textContent = `${completionRate}%`;
    document.getElementById('monthBestDay').textContent = bestDay.date
        ? `${bestDay.date.slice(-2)} (${bestDay.count})`
        : '-';
    document.getElementById('monthTotalCheckins').textContent = String(totalCheckins);

    document.getElementById('monthlyStats').style.display = 'grid';
    document.getElementById('monthlyChartsContainer').style.display = 'grid';

    updateMonthlyCharts(month, dailyCompletions, habitCompletions, daysInMonth);
    generateMonthCalendar(month, daysInMonth, firstDay, dailyCompletions);
}
