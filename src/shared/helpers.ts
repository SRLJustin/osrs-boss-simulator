// Helper overlays (the setup screen's Helpers section, Auto pray, the Prayer Overlay plugin) are built in only
// when the build or dev server runs with VITE_SIM_HELPERS=1. Read it at the page boundaries only.

export const HELPERS: boolean = import.meta.env?.VITE_SIM_HELPERS === '1';
