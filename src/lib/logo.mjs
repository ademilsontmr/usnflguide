// The site symbol: a goalpost, a fan with raised arms and the U of "US". Drawn on a 64x64 grid.
// n: post colour, r: ball colour, k: laces (null hides them, for very small sizes).
export const symbol = (n = '#12284c', r = '#cf1f3b', k = '#fff') => `<path d="M5 4H16.5V26Q16.5 37 32 37T47.5 26V4H59V27Q59 48 36 48V60H28V48Q5 48 5 27Z" fill="${n}"/><path d="M32 3.500Q48 18.500 32 33.500Q16 18.500 32 3.500Z" fill="${r}"/>${k ? `<path d="M32 10.500V26.500M28.500 12.900H35.500M28.500 16.600H35.500M28.500 20.400H35.500M28.500 24.100H35.500" stroke="${k}" stroke-width="1.700" stroke-linecap="round"/>` : ''}`;
export const RED_ON_NAVY = '#ff4d67';
