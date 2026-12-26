/** Address of the share image of a page. scripts/og.mjs draws one for every page after each build. */
export const ogOf = (path) => `/og${path === '/' ? '/home' : path.replace(/(\.html|\/)$/, '')}.jpg`;
