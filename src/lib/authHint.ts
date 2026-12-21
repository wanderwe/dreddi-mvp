// Before React knows whether someone is signed in (the session is read asynchronously), the home page
// would show the guest hero to a signed-in person for a moment. This script runs in <head> before the
// first paint: a stored Supabase session marks <html data-auth="1">, and CSS hides the other version.
// It is only a hint; the page replaces it with the real state once the session is read.
export const AUTH_HINT_ATTR = "auth";

export const authHintScript = `(function(){try{var s=false;for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&/^sb-.+-auth-token$/.test(k)){s=true;break}}document.documentElement.dataset.${AUTH_HINT_ATTR}=s?"1":"0"}catch(e){}})();`;

export function setAuthHint(signedIn: boolean) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset[AUTH_HINT_ATTR] = signedIn ? "1" : "0";
}
