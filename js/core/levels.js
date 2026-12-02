export const LEVEL_THRESHOLDS = {
    1: 0, 2: 100, 3: 300, 4: 600, 5: 1000,
    6: 1500, 7: 2200, 8: 3000, 9: 4000, 10: 5000,
    11: 6200, 12: 7600, 13: 9200, 14: 11000, 15: 13000
};

export const MAX_LEVEL = Math.max(...Object.keys(LEVEL_THRESHOLDS).map(Number));

export function calculateLevel(xp) {
    let level = 1;
    for (let i = 2; i <= MAX_LEVEL; i++) {
        if (xp >= LEVEL_THRESHOLDS[i]) level = i;
    }
    return level;
}
