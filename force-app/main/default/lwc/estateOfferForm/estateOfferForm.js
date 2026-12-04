import { LightningElement, api } from "lwc";
import createOffer from "@salesforce/apex/OfferController.createOffer";

const ERROR_MESSAGES = {
  AMOUNT_REQUIRED: "Enter your offer amount.",
  AMOUNT_INVALID: "Enter a positive amount in euro.",
  SERVER_ERROR: "Could not submit the offer. Please try again."
};

export default class EstateOfferForm extends LightningElement {
  @api propertyId;
  @api contactId;
  @api propertySummary;

  amount = "";
  message = "";
  amountError = "";
  summaryError = "";
  isSubmitting = false;
  submitted = false;
  pendingConfirmationFocus = false;
  offerName;

  /**
   * Moves focus to the amount field. The host calls this after revealing the
   * form, so that opening it is perceivable to everyone and not only to a
   * visitor who happens to scroll down.
   */
  @api
  focusFirstField() {
    const root = this.template.querySelector('[data-testid="offer-form"]');
    if (root) {
      root.scrollIntoView({ block: "start", behavior: this.scrollBehavior });
    }
    // A visitor without a contact sees the sign-in prompt instead of the fields,
    // so focus lands on whichever of the two is on screen.
    const target =
      this.template.querySelector('[data-testid="offer-amount"]') ||
      this.template.querySelector('[data-testid="offer-gate"]');
    if (target) {
      // The form is already positioned; let it stay where it was scrolled to.
      target.focus({ preventScroll: true });
    }
  }

  get scrollBehavior() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
  }

  // Only a signed-in visitor with a contact can submit an offer.
  get canSubmitOffers() {
    return Boolean(this.contactId);
  }

  get formVisible() {
    return this.canSubmitOffers && !this.submitted;
  }

  get submitLabel() {
    return this.isSubmitting ? "Submitting…" : "Submit offer";
  }

  get confirmation() {
    return `Offer ${this.offerName} submitted — we'll notify you when it's reviewed.`;
  }

  handleChange(event) {
    const field = event.target.dataset.field;
    if (field === "amount") {
      this.amount = event.target.value;
      this.amountError = "";
    } else if (field === "message") {
      this.message = event.target.value;
    }
  }

  validate() {
    const raw = String(this.amount).trim();
    if (!raw) {
      this.amountError = ERROR_MESSAGES.AMOUNT_REQUIRED;
      return false;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) {
      this.amountError = ERROR_MESSAGES.AMOUNT_INVALID;
      return false;
    }
    return true;
  }

  async handleSubmit() {
    this.summaryError = "";
    if (!this.validate()) {
      return;
    }
    this.isSubmitting = true;
    this.pendingConfirmationFocus = true;
    try {
      const result = await createOffer({
        propertyId: this.propertyId,
        amount: Number(this.amount),
        message: this.message
      });
      this.offerName = result.offerName;
      this.submitted = true;
      this.dispatchEvent(
        new CustomEvent("submitted", {
          detail: { offerName: result.offerName },
          bubbles: true,
          composed: true
        })
      );
    } catch {
      this.summaryError = ERROR_MESSAGES.SERVER_ERROR;
    } finally {
      this.isSubmitting = false;
    }
  }

  handleCancel() {
    this.dispatchEvent(new CustomEvent("cancel"));
  }

  renderedCallback() {
    if (!this.pendingConfirmationFocus) {
      return;
    }
    // querySelector never crosses into another component's shadow tree,
    // so the panel is focused by the component that owns it.
    const panel = this.template.querySelector(
      '[data-testid="offer-confirmation"]'
    );
    if (panel) {
      this.pendingConfirmationFocus = false;
      panel.focus();
    }
  }
}
