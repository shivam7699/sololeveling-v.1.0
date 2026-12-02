import { state, getProfilePhoto, setProfilePhoto, escapeHtml } from '../core/state.js';
import {
    ACHIEVEMENTS,
    LEVEL_THRESHOLDS,
    LEVEL_TITLES,
    getTierForLevel,
    getXpProgress
} from '../features/gamification.js';

const cropState = {
    originalImage: null,
    x: 50,
    y: 50,
    zoom: 1
};

export function renderPlayerCard() {
    const playerCard = document.getElementById('player-card');
    if (!playerCard) return;

    const { xp, level, totalCompletions, achievements } = state.player;
    const tier = getTierForLevel(level);
    const { percent: xpProgress, xpNeeded, isMax } = getXpProgress(xp, level);
    const profilePhoto = getProfilePhoto();
    const safePhoto = profilePhoto ? escapeHtml(profilePhoto) : '';

    playerCard.style.borderColor = 'var(--accent-line)';
    playerCard.style.boxShadow = playerCard.classList.contains('expanded')
        ? '0 20px 60px rgba(0, 0, 0, 0.55)'
        : '0 8px 24px rgba(0, 0, 0, 0.35)';

    const avatarMarkup = profilePhoto
        ? `<img src="${safePhoto}" alt="Player avatar">`
        : `<span class="profile-photo-placeholder" title="${escapeHtml(LEVEL_TITLES[level] || 'Hunter')}">${level}</span>`;

    const collapsedAvatarMarkup = profilePhoto
        ? `<img src="${safePhoto}" alt="Player avatar">`
        : `<span class="level-pill" title="${escapeHtml(LEVEL_TITLES[level] || 'Hunter')}">${level}</span>`;

    playerCard.innerHTML = `
        <span class="player-card-collapsed-icon">${collapsedAvatarMarkup}</span>

        <div class="player-card-mini">
            <div class="profile-photo" data-action="photo-menu">
                ${avatarMarkup}
                <input type="file" id="profile-photo-input" accept="image/*">
                <div class="profile-photo-menu">
                    <button type="button" data-action="upload-photo">Upload</button>
                    ${profilePhoto ? '<button type="button" class="remove-btn" data-action="remove-photo">✕</button>' : ''}
                </div>
            </div>
            <div class="player-info">
                <p class="player-title">Level ${level}</p>
                <p class="player-name">${LEVEL_TITLES[level] || 'Hunter'}</p>
            </div>
        </div>

        <div class="player-card-content">
            <div class="player-xp-row">
                <span>${xp} XP</span>
                <span>${isMax ? 'MAX' : `${xpNeeded} to next`}</span>
            </div>
            <div class="player-xp-bar">
                <div class="player-xp-fill" style="width: ${xpProgress}%; background: linear-gradient(90deg, var(--accent), var(--accent-2));"></div>
            </div>
            <div class="player-stats">
                <div class="player-stat">⚔️ <span>${totalCompletions}</span></div>
                <div class="player-stat">🏆 <span>${achievements.length}/${Object.keys(ACHIEVEMENTS).length}</span></div>
            </div>
        </div>
    `;
}

export function renderAchievements() {
    const container = document.getElementById('achievements-container');
    const countSpan = document.getElementById('achievement-count');
    if (!container) return;

    const list = Object.values(ACHIEVEMENTS);
    container.innerHTML = list.map(achievement => {
        const unlocked = state.player.achievements.includes(achievement.id);
        return `
            <div class="relative group">
                <div class="ach-tile ${unlocked ? 'unlocked' : 'locked'}"
                     title="${achievement.desc}">
                    <span class="text-2xl">${achievement.emoji}</span>
                    <p class="text-xs mt-1 truncate">${achievement.name}</p>
                </div>
                ${unlocked ? '' : `
                    <div class="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                        <span class="text-xs text-white">🔒</span>
                    </div>
                `}
            </div>
        `;
    }).join('');

    if (countSpan) {
        countSpan.textContent = `${state.player.achievements.length}/${list.length} unlocked`;
    }
}

export function showFloatingXP(amount, reason) {
    const xpDiv = document.createElement('div');
    xpDiv.className = 'xp-float';
    xpDiv.style.left = `${Math.random() * 80 + 10}%`;
    xpDiv.style.bottom = '20px';
    const sign = amount >= 0 ? '+' : '';
    xpDiv.innerHTML = `
        <div class="text-center">
            <div class="text-2xl">${amount >= 0 ? '✨' : '💫'}</div>
            <div class="font-bold">${sign}${amount}</div>
            <div class="text-xs">${reason}</div>
        </div>
    `;
    document.body.appendChild(xpDiv);
    setTimeout(() => xpDiv.remove(), 1500);
}

/** Small toast for a habit check-in that moved a linked goal, e.g. "+1 walks toward Lose weight". */
export function showGoalProgress({ goalName, amount, unit }, index = 0) {
    const div = document.createElement('div');
    div.className = 'xp-float';
    div.style.left = `${20 + index * 15}%`;
    div.style.bottom = `${80 + index * 40}px`;
    const sign = amount >= 0 ? '+' : '';
    div.innerHTML = `
        <div class="text-center">
            <div class="font-bold">${sign}${amount} ${escapeHtml(unit)}</div>
            <div class="text-xs">${escapeHtml(goalName)}</div>
        </div>
    `;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 1800);
}

export function showLevelUp(oldLevel, newLevel) {
    const levelUpDiv = document.createElement('div');
    levelUpDiv.className = 'level-up-popup';
    const gain = (LEVEL_THRESHOLDS[newLevel] ?? 0) - (LEVEL_THRESHOLDS[oldLevel] ?? 0);
    levelUpDiv.innerHTML = `
        <div class="text-6xl mb-4">⬆️</div>
        <h2 class="text-4xl font-bold mb-2">LEVEL UP!</h2>
        <p class="text-2xl">${oldLevel} → ${newLevel}</p>
        <p class="text-xl mt-2">${LEVEL_TITLES[newLevel] || ''}</p>
        <p class="text-sm mt-4">+${gain} XP milestone</p>
    `;
    document.body.appendChild(levelUpDiv);
    setTimeout(() => levelUpDiv.remove(), 2000);
}

export function showAchievementPopup(achievement) {
    const achievementDiv = document.createElement('div');
    achievementDiv.className = 'achievement-popup';
    achievementDiv.innerHTML = `
        <div class="flex items-center gap-3">
            <span class="text-4xl">${achievement.emoji}</span>
            <div>
                <p class="text-xs text-accent mb-1">Achievement Unlocked!</p>
                <p class="font-bold">${achievement.name}</p>
                <p class="text-xs text-muted">${achievement.desc}</p>
                <p class="text-xs text-accent mt-1">+${achievement.xpReward} XP</p>
            </div>
        </div>
    `;
    document.body.appendChild(achievementDiv);
    setTimeout(() => achievementDiv.remove(), 4000);
}

export function createConfetti(count) {
    for (let i = 0; i < count; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = `${Math.random() * 100}%`;
        confetti.style.top = '-10px';
        // Teal tones only, to match the single-accent theme.
        confetti.style.background = `hsl(${160 + Math.random() * 20}, 100%, ${45 + Math.random() * 20}%)`;
        const size = `${Math.random() * 10 + 5}px`;
        confetti.style.width = size;
        confetti.style.height = size;
        confetti.style.animationDuration = `${Math.random() * 2 + 2}s`;
        confetti.style.animationDelay = `${Math.random() * 0.5}s`;
        document.body.appendChild(confetti);
        setTimeout(() => confetti.remove(), 5000);
    }
}

export function processGamificationEvents(events) {
    if (!events) return;
    events.xpEvents.forEach(({ amount, reason }) => showFloatingXP(amount, reason));
    events.levelUps.forEach(({ oldLevel, newLevel }) => showLevelUp(oldLevel, newLevel));
    events.unlockedAchievements.forEach(ach => showAchievementPopup(ach));
    if (events.confetti > 0) createConfetti(events.confetti);

    renderPlayerCard();
    renderAchievements();
}

function updateCropPreview() {
    const img = document.getElementById('crop-image');
    const xInput = document.getElementById('crop-x');
    const yInput = document.getElementById('crop-y');
    const zoomInput = document.getElementById('crop-zoom');
    if (!img || !xInput || !yInput || !zoomInput) return;

    cropState.x = parseFloat(xInput.value);
    cropState.y = parseFloat(yInput.value);
    cropState.zoom = parseFloat(zoomInput.value);

    const translateX = (cropState.x - 50) * 0.5;
    const translateY = (cropState.y - 50) * 0.5;
    img.style.transform = `translate(${translateX}%, ${translateY}%) scale(${cropState.zoom})`;
    img.style.transformOrigin = 'center';
}

export function closeCropModal() {
    const modal = document.getElementById('crop-modal');
    if (modal) modal.classList.remove('active');
    const input = document.getElementById('profile-photo-input');
    if (input) input.value = '';
}

function saveCroppedPhoto() {
    if (!cropState.originalImage) return;

    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');

    const img = new Image();
    img.onload = () => {
        ctx.beginPath();
        ctx.arc(100, 100, 100, 0, Math.PI * 2);
        ctx.clip();

        // Cover-fit source image inside 200x200 before applying zoom & pan
        const coverScale = Math.max(200 / img.width, 200 / img.height);
        const drawW = img.width * coverScale * cropState.zoom;
        const drawH = img.height * coverScale * cropState.zoom;
        const offsetX = ((cropState.x - 50) / 100) * 200;
        const offsetY = ((cropState.y - 50) / 100) * 200;

        ctx.drawImage(
            img,
            100 - drawW / 2 + offsetX,
            100 - drawH / 2 + offsetY,
            drawW,
            drawH
        );

        setProfilePhoto(canvas.toDataURL('image/png'));
        renderPlayerCard();
        closeCropModal();
    };
    img.src = cropState.originalImage;
}

function handleProfilePhotoSelected(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
        alert('Photo must be under 2MB');
        return;
    }
    if (!file.type.startsWith('image/')) {
        alert('Please select a valid image file');
        return;
    }

    const reader = new FileReader();
    reader.onload = e => {
        cropState.originalImage = e.target.result;
        const img = document.getElementById('crop-image');
        const xInput = document.getElementById('crop-x');
        const yInput = document.getElementById('crop-y');
        const zoomInput = document.getElementById('crop-zoom');
        if (img) img.src = e.target.result;
        if (xInput) xInput.value = '50';
        if (yInput) yInput.value = '50';
        if (zoomInput) zoomInput.value = '1';
        updateCropPreview();
        document.getElementById('crop-modal')?.classList.add('active');
    };
    reader.readAsDataURL(file);
}

export function collapsePlayerCard() {
    document.getElementById('player-card')?.classList.remove('expanded');
}

export function initPlayerUI() {
    const playerCard = document.getElementById('player-card');
    if (playerCard) {
        playerCard.addEventListener('click', e => {
            const actionEl = e.target.closest('[data-action]');
            if (actionEl) {
                const action = actionEl.dataset.action;
                if (action === 'upload-photo') {
                    e.stopPropagation();
                    document.getElementById('profile-photo-input')?.click();
                    return;
                }
                if (action === 'remove-photo') {
                    e.stopPropagation();
                    if (confirm('Remove profile photo?')) {
                        setProfilePhoto(null);
                        renderPlayerCard();
                    }
                    return;
                }
                if (action === 'photo-menu') {
                    e.stopPropagation();
                    return;
                }
            }
            e.stopPropagation();
            playerCard.classList.toggle('expanded');
        });

        playerCard.addEventListener('change', e => {
            if (e.target.id === 'profile-photo-input' && e.target.files?.[0]) {
                handleProfilePhotoSelected(e.target.files[0]);
            }
        });
    }

    // Single global outside-click listener (replaces per-render leak)
    document.addEventListener('click', collapsePlayerCard);

    document.getElementById('crop-x')?.addEventListener('input', updateCropPreview);
    document.getElementById('crop-y')?.addEventListener('input', updateCropPreview);
    document.getElementById('crop-zoom')?.addEventListener('input', updateCropPreview);
    document.getElementById('crop-cancel-btn')?.addEventListener('click', closeCropModal);
    document.getElementById('crop-save-btn')?.addEventListener('click', saveCroppedPhoto);
}
