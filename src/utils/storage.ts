export const TOKEN_KEY = 'access_token';
export const TOKEN_TYPE = 'token_type';
export const THEME_MODE = 'themeMode';
export const TABLE_SIZE = 'tableSize';
const AUTH_EVENT_KEY = 'auth_event';
const LOGGED_OUT_KEY = 'auth_logged_out';
const LEGACY_CREDENTIAL_KEYS = [TOKEN_KEY, TOKEN_TYPE, 'rememberMe'];

let accessToken: string | null = null;
let authGeneration = 0;

// 升级时删除旧访问令牌和包含明文密码的旧「记住我」数据。
const purgeLegacyCredentials = () => {
  for (const key of LEGACY_CREDENTIAL_KEYS) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
};
purgeLegacyCredentials();

const setStorage = (itemName: string, itemValue: unknown) => {
  if (LEGACY_CREDENTIAL_KEYS.includes(itemName)) return;
  localStorage.setItem(
    itemName,
    typeof itemValue === 'string' ? itemValue : JSON.stringify(itemValue)
  );
};
const getStorage = (itemName: string) => localStorage.getItem(itemName);
const getToken = () => accessToken;
const getAuthGeneration = () => authGeneration;
const isAuthSuspended = () => sessionStorage.getItem(LOGGED_OUT_KEY) === '1';
const setToken = (token: string) => {
  accessToken = token;
  sessionStorage.removeItem(LOGGED_OUT_KEY);
};
const removeToken = (broadcast = true) => {
  accessToken = null;
  authGeneration++;
  sessionStorage.setItem(LOGGED_OUT_KEY, '1');
  purgeLegacyCredentials();
  window.dispatchEvent(new Event('session-ended'));
  if (broadcast) {
    // 标签页间仅同步退出事件，不传输 token 或密码。
    localStorage.setItem(
      AUTH_EVENT_KEY,
      JSON.stringify({ type: 'logout', nonce: crypto.randomUUID() })
    );
  }
};
// 退出只清除凭证，保留语言和主题等偏好。
const clearAllStorage = () => removeToken();

window.addEventListener('storage', event => {
  if (event.key === AUTH_EVENT_KEY && event.newValue) {
    removeToken(false);
    window.location.replace('/login');
  }
});

export {
  clearAllStorage,
  getStorage,
  getToken,
  removeToken,
  setStorage,
  setToken,
  getAuthGeneration,
  isAuthSuspended
};
