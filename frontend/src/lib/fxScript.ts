// Server-safe half of the FX switch (see lib/fx.ts for the client half): the
// storage keys and the inline script app/layout.tsx runs before first paint.

export const FX_STORAGE_KEY = 'fx'
export const BOOT_STORAGE_KEY = 'booted'
/** How long the boot screen covers the page; keep in step with globals.css. */
export const BOOT_DURATION_MS = 2050

export const FX_INIT_SCRIPT =
  `(function(){try{var d=document.documentElement;` +
  `if(localStorage.getItem('${FX_STORAGE_KEY}')==='off')d.dataset.fx='off';` +
  `if(sessionStorage.getItem('${BOOT_STORAGE_KEY}'))d.dataset.booted='1';` +
  `else sessionStorage.setItem('${BOOT_STORAGE_KEY}','1')}catch(e){}})()`
