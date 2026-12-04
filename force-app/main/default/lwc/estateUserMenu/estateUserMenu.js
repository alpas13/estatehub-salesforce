import { LightningElement, wire } from "lwc";
import { getRecord } from "lightning/uiRecordApi";
import USER_ID from "@salesforce/user/Id";
import FIRST_NAME from "@salesforce/schema/User.FirstName";
import NAME from "@salesforce/schema/User.Name";
import { accountLinks, LOGOUT_URL } from "c/estateAccountLinks";

const FIELDS = [FIRST_NAME, NAME];

export default class EstateUserMenu extends LightningElement {
  @wire(getRecord, { recordId: USER_ID, fields: FIELDS })
  user;

  open = false;
  links = accountLinks();
  logoutUrl = LOGOUT_URL;

  // Clicks inside the menu also bubble up to the document listener; this flag tells them apart.
  // Comparing nodes is unreliable here: the event is retargeted through the header's shadow root
  // and Lightning Web Security wraps DOM objects.
  insideClick = false;

  handleInsideClick() {
    this.insideClick = true;
  }

  handleDocumentClick = () => {
    if (this.insideClick) {
      this.insideClick = false;
      return;
    }
    if (this.open) {
      this.open = false;
    }
  };

  connectedCallback() {
    document.addEventListener("click", this.handleDocumentClick);
  }

  disconnectedCallback() {
    document.removeEventListener("click", this.handleDocumentClick);
  }

  get displayName() {
    const d = this.user?.data;
    if (!d) return "";
    return d.fields.FirstName.value || d.fields.Name.value || "";
  }

  get initial() {
    return this.displayName.charAt(0).toUpperCase();
  }

  get expanded() {
    return this.open ? "true" : "false";
  }

  get isClosed() {
    return !this.open;
  }

  toggle() {
    this.open = !this.open;
  }

  handleKeyDown(event) {
    if (event.key === "Escape" && this.open) {
      this.open = false;
      this.template.querySelector('[data-testid="user-menu"]').focus();
    }
  }

  // Tabbing past the last link closes the panel
  handleFocusOut(event) {
    if (this.open && !this.template.contains(event.relatedTarget)) {
      this.open = false;
    }
  }
}
