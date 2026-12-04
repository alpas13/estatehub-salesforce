import { LightningElement, api, wire } from "lwc";
import { CurrentPageReference } from "lightning/navigation";
import basePath from "@salesforce/community/basePath";
import getNavigationItems from "@salesforce/apex/NavigationMenuItemsController.getNavigationItems";
import isGuest from "@salesforce/user/isGuest";

// Removes the site prefix and trailing slash.
function normalizePath(path) {
  if (!path) {
    return "";
  }

  let normalizedPath = path;
  const normalizedBasePath = `/${basePath.replace(/^\/+|\/+$/g, "")}`;

  if (normalizedPath === normalizedBasePath) {
    normalizedPath = "/";
  } else if (normalizedPath.startsWith(`${normalizedBasePath}/`)) {
    normalizedPath = normalizedPath.slice(normalizedBasePath.length);
  }

  if (normalizedPath.length > 1 && normalizedPath.endsWith("/")) {
    normalizedPath = normalizedPath.slice(0, -1);
  }

  return normalizedPath;
}

// Checks whether the menu item matches the current path.
function isCurrentRoute(currentPath, target) {
  if (!currentPath || !target) {
    return false;
  }

  return normalizePath(currentPath) === normalizePath(target);
}

export default class EstateNavigationMenu extends LightningElement {
  @api menuName;
  @api orientation = "horizontal";

  items = [];

  // Current normalized URL path.
  currentPath = "";

  @wire(getNavigationItems, { menuName: "$menuName" })
  wiredItems({ data }) {
    if (data) {
      // Hide items that require login.
      this.items = data.filter(
        (i) => !isGuest || i.accessRestriction !== "LoginRequired"
      );
    }
  }

  // Re-read the URL after client-side navigation.
  @wire(CurrentPageReference)
  wiredPageReference() {
    this.currentPath = normalizePath(window.location.pathname);
  }

  // Add active-state properties used by the template.
  get decoratedItems() {
    const currentPath = this.currentPath;
    const result = this.items.map((item) => {
      const isActive = isCurrentRoute(currentPath, item.target);
      return {
        ...item,
        cssClass: isActive
          ? "estate-nav__link estate-nav__link_active"
          : "estate-nav__link",
        // Omit aria-current for inactive items.
        ariaCurrent: isActive ? "page" : undefined
      };
    });

    return result;
  }

  get listClass() {
    return this.orientation === "vertical"
      ? "estate-nav estate-nav--vertical"
      : "estate-nav";
  }
}
