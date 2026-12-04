import { LightningElement, api } from "lwc";
import createRequest from "@salesforce/apex/ViewingRequestController.createRequest";

const COOLDOWN_MS = 30000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ERROR_MESSAGES = {
  INVALID_REQUEST:
    "Something went wrong. Please reload the page and try again.",
  MISSING_NAME: "Please enter your first and last name.",
  INVALID_EMAIL: "Enter a valid email",
  DUPLICATE: "You have already sent this request.",
  RATE_LIMITED: "Too many requests. Please try again later.",
  SERVER_ERROR: "Something went wrong. Please try again."
};

export default class EstateViewingRequestForm extends LightningElement {
  @api propertyId;
  @api contactId; // authenticated visitors: prefill own contact data only
  @api propertySummary; // e.g. "Modern loft downtown · Berlin", supplied by the host

  firstName = "";
  lastName = "";
  email = "";
  phone = "";
  preferredDate = "";
  message = "";
  honeypot = ""; // must stay empty for humans

  errors = {};
  summaryError = "";
  isSubmitting = false;
  cooldownActive = false;

  /**
   * Moves focus to the first field. The host calls this after revealing the
   * form, so that opening it is perceivable to everyone and not only to a
   * visitor who happens to scroll down.
   */
  @api
  focusFirstField() {
    const root = this.template.querySelector('[data-testid="viewing-form"]');
    if (root) {
      root.scrollIntoView({ block: "start", behavior: this.scrollBehavior });
    }
    const field = this.template.querySelector('[data-testid="vf-firstname"]');
    if (field) {
      // The form is already positioned; let it stay where it was scrolled to.
      field.focus({ preventScroll: true });
    }
  }

  get scrollBehavior() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
  }

  get submitLabel() {
    if (this.isSubmitting) {
      return "Sending…";
    }
    return this.cooldownActive ? "Please wait…" : "Send request";
  }

  // Disabled while a request is in flight and for a short while after one
  // went out. Both are statements about the current moment, not a policy:
  // repeat protection that has to hold belongs on the server.
  get submitDisabled() {
    return this.isSubmitting || this.cooldownActive;
  }

  handleChange(event) {
    this[event.target.dataset.field] = event.target.value;
  }

  handleCancel() {
    // Carries no data. The host closes the form and moves focus back to the
    // control that opened it, which only the parent can do.
    this.dispatchEvent(
      new CustomEvent("cancel", { bubbles: true, composed: true })
    );
  }

  // Immediate feedback only. Every rule here is enforced again on the server,
  // because a visitor can skip this code entirely.
  validate() {
    const errors = {};
    if (!this.firstName?.trim()) {
      errors.firstName = "First name is required";
    }
    if (!this.lastName?.trim()) {
      errors.lastName = "Last name is required";
    }
    if (!this.email?.trim()) {
      errors.email = "Email is required";
    } else if (!EMAIL_PATTERN.test(this.email.trim())) {
      errors.email = "Enter a valid email";
    }
    this.errors = errors;
    const hasErrors = Object.keys(errors).length > 0;
    this.summaryError = hasErrors ? "Please fix the highlighted fields." : "";
    return !hasErrors;
  }

  async handleSubmit() {
    if (this.submitDisabled) {
      return;
    }
    if (!this.validate()) {
      return;
    }
    this.isSubmitting = true;
    this.summaryError = "";
    try {
      const result = await createRequest({
        payloadJson: JSON.stringify({
          propertyId: this.propertyId,
          firstName: this.firstName,
          lastName: this.lastName,
          email: this.email,
          phone: this.phone,
          preferredDate: this.preferredDate,
          message: this.message,
          honeypot: this.honeypot
        })
      });
      if (result?.errorCode) {
        this.applyServerError(result);
      } else {
        this.cooldownActive = true;
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => {
          this.cooldownActive = false;
        }, COOLDOWN_MS);
        this.dispatchEvent(
          new CustomEvent("submitted", {
            detail: { requestName: result.requestName },
            bubbles: true,
            composed: true
          })
        );
      }
    } catch {
      // Never show a raw platform message to a public visitor.
      this.summaryError = ERROR_MESSAGES.SERVER_ERROR;
    } finally {
      this.isSubmitting = false;
    }
  }

  applyServerError(result) {
    const text =
      ERROR_MESSAGES[result.errorCode] ?? ERROR_MESSAGES.SERVER_ERROR;
    if (result.field) {
      this.errors = { ...this.errors, [result.field]: text };
    }
    this.summaryError = text;
  }
}
