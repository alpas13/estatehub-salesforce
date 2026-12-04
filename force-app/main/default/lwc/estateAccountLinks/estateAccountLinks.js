import basePath from "@salesforce/community/basePath";

const SITE_ROOT = basePath.replace(/\/+$/, "");

const ACCOUNT_PAGES = [
  { label: "My portal", path: "/portal" },
  { label: "My favorites", path: "/portal/favorites" },
  { label: "My requests", path: "/portal/requests" },
  { label: "My offers", path: "/portal/offers" },
  { label: "Profile", path: "/portal/profile" }
];

// Portal pages of a signed-in user, shared by the desktop user menu and the mobile drawer
export function accountLinks() {
  return ACCOUNT_PAGES.map((page) => ({
    ...page,
    url: `${SITE_ROOT}${page.path}`
  }));
}

// Ends the Experience Cloud session and returns to the site as a guest
export const LOGOUT_URL = `${SITE_ROOT}/secur/logout.jsp`;
// Site root and the login page, for links outside the account area
export const HOME_URL = SITE_ROOT || "/";
export const LOGIN_URL = `${SITE_ROOT}/login`;
