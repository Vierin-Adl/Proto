/** Profile ids end up in cookie names, so only a safe alphabet is accepted. */
export const PROFILE_ID = /^[A-Za-z0-9_-]{1,64}$/;
