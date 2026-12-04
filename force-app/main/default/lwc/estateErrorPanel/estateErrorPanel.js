import { LightningElement, api } from "lwc";
import { HOME_URL, LOGIN_URL } from "c/estateAccountLinks";

const ICONS = {
  error: "utility:error",
  empty: "utility:search",
  permission: "utility:lock",
  notFound: "utility:info"
};

// These variants colour the icon through the base component's own API.
const ICON_VARIANTS = {
  error: "error",
  permission: "warning"
};

// Only these variants may interrupt a screen reader mid-sentence.
const INTERRUPTING_VARIANTS = ["error", "permission"];

const DEFAULT_HEADINGS = {
  error: "Something went wrong",
  empty: "Nothing found",
  permission: "Please sign in",
  notFound: "404"
};

const DEFAULT_MESSAGES = {
  error: "We couldn't load this. Please try again.",
  empty: "Try widening your filters.",
  permission: "You need an account to view this page.",
  notFound: "This page doesn't exist."
};

const DEFAULT_ACTIONS = {
  notFound: { label: "Back to home", url: HOME_URL },
  permission: { label: "Log in", url: LOGIN_URL }
};

export default class EstateErrorPanel extends LightningElement {
  // Kept for contract compatibility; platform error text is never shown to site visitors
  @api errors;
  @api heading;
  @api friendlyMessage;
  @api variant = "error";
  @api actionLabel;
  @api actionUrl;
  @api showRetry = false;
  @api compact = false;

  get knownVariant() {
    return DEFAULT_MESSAGES[this.variant] ? this.variant : "error";
  }

  get displayHeading() {
    return this.heading || DEFAULT_HEADINGS[this.knownVariant];
  }

  get displayMessage() {
    return this.friendlyMessage || DEFAULT_MESSAGES[this.knownVariant];
  }

  get showHeading() {
    return !this.compact;
  }

  // The full 404 panel leads with the large number instead of an icon
  get showIcon() {
    return Boolean(this.compact) || this.knownVariant !== "notFound";
  }

  get iconSize() {
    return this.compact ? "small" : "medium";
  }

  get panelClass() {
    return this.compact ? "estate-error estate-error--compact" : "estate-error";
  }

  get defaultAction() {
    return this.actionLabel ? null : DEFAULT_ACTIONS[this.knownVariant];
  }

  get resolvedActionLabel() {
    return this.actionLabel || this.defaultAction?.label;
  }

  get resolvedActionUrl() {
    return this.actionLabel ? this.actionUrl : this.defaultAction?.url;
  }

  get hasActionLink() {
    return Boolean(this.resolvedActionLabel && this.resolvedActionUrl);
  }

  get hasActionButton() {
    return Boolean(this.actionLabel && !this.actionUrl);
  }

  get role() {
    return INTERRUPTING_VARIANTS.includes(this.knownVariant)
      ? "alert"
      : "status";
  }

  get iconName() {
    return ICONS[this.knownVariant];
  }

  get iconVariant() {
    return ICON_VARIANTS[this.knownVariant];
  }

  handleAction() {
    this.dispatchEvent(new CustomEvent("action"));
  }

  handleRetry() {
    this.dispatchEvent(new CustomEvent("retry", { bubbles: true }));
  }
}
