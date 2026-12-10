// Detekce dotykového zařízení (telefon / tablet). Na PC se nic nemění.
const mq = q => (typeof matchMedia === 'function' ? matchMedia(q).matches : false);
export const IS_TOUCH = mq('(pointer: coarse)') && (navigator.maxTouchPoints || 0) > 0;
// Odlehčené efekty pro plynulost na mobilu
export const LOW_FX = IS_TOUCH;
