import { LightningElement } from "lwc";
import isGuest from "@salesforce/user/isGuest";
import basePath from "@salesforce/community/basePath";
import { accountLinks, LOGOUT_URL } from "c/estateAccountLinks";

const SITE_ROOT = basePath.replace(/\/+$/, "");

export default class EstateHeader extends LightningElement {
  isGuest = isGuest;
  menuOpen = false;

  get loginUrl() {
    return `${SITE_ROOT}/login`;
  }

  get registerUrl() {
    return `${SITE_ROOT}/SelfRegister`;
  }

  get menuExpanded() {
    return this.menuOpen ? "true" : "false";
  }

  get drawer() {
    return this.template.querySelector(".estate-header__drawer");
  }

  get accountLinks() {
    return accountLinks();
  }

  get logoutUrl() {
    return LOGOUT_URL;
  }

  openMenu() {
    this.drawer.showModal();
    this.menuOpen = true;
  }

  closeMenu() {
    this.drawer.close();
  }

  handleDrawerClick(event) {
    // A click on the backdrop targets the dialog element itself
    if (event.target === this.drawer) {
      this.closeMenu();
    }
  }

  handleDrawerClose() {
    // Fires for Escape, the close button and the backdrop alike
    this.menuOpen = false;
    this.template.querySelector('[data-testid="header-hamburger"]').focus();
  }
}
