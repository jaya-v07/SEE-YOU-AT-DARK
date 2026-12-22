/**
 * Lightweight localStorage persistence for UI settings and run checkpoints.
 * Safe against private browsing, quota errors, or non-browser environments.
 */

const SETTINGS_KEY = 'see_u_after_dark_settings_v1';
const SAVE_KEY = 'see_u_after_dark_checkpoint_v1';

export const DEFAULT_SETTINGS = {
    muted: false,
    volume: 0.75,        // 0.0 - 1.0 multiplier on AudioSystem master gain
    screenShake: true,
    vignetteLevel: 1     // 0 = low, 1 = standard, 2 = heavy
};

function safeRead (key)
{
    try
    {
        if (typeof window === 'undefined' || !window.localStorage) return null;
        const raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    }
    catch
    {
        return null;
    }
}

function safeWrite (key, value)
{
    try
    {
        if (typeof window === 'undefined' || !window.localStorage) return false;
        window.localStorage.setItem(key, JSON.stringify(value));
        return true;
    }
    catch
    {
        return false;
    }
}

export function loadSettings ()
{
    const stored = safeRead(SETTINGS_KEY);
    if (!stored || typeof stored !== 'object')
    {
        return { ...DEFAULT_SETTINGS };
    }
    return {
        muted: Boolean(stored.muted),
        volume: typeof stored.volume === 'number' ? Math.max(0, Math.min(1, stored.volume)) : DEFAULT_SETTINGS.volume,
        screenShake: stored.screenShake !== false,
        vignetteLevel: [ 0, 1, 2 ].includes(stored.vignetteLevel) ? stored.vignetteLevel : DEFAULT_SETTINGS.vignetteLevel
    };
}

export function saveSettings (partial)
{
    const next = { ...loadSettings(), ...partial };
    safeWrite(SETTINGS_KEY, next);
    return next;
}

export function loadCheckpoint ()
{
    const data = safeRead(SAVE_KEY);
    if (!data || typeof data !== 'object') return null;
    if (typeof data.x !== 'number' || typeof data.y !== 'number') return null;
    return data;
}

export function hasCheckpoint ()
{
    return loadCheckpoint() !== null;
}

export function saveCheckpoint (data)
{
    const payload = {
        ...data,
        savedAt: Date.now()
    };
    return safeWrite(SAVE_KEY, payload);
}

export function clearCheckpoint ()
{
    try
    {
        if (typeof window !== 'undefined' && window.localStorage)
        {
            window.localStorage.removeItem(SAVE_KEY);
        }
    }
    catch
    {
        // ignore storage removal errors
    }
}
