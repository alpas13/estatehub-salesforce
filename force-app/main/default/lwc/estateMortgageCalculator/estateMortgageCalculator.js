import { LightningElement, api } from "lwc";
import USER_CURRENCY from "@salesforce/i18n/currency";

export default class EstateMortgageCalculator extends LightningElement {
  @api defaultPrice = 0;
  @api defaultRate = 5.0;
  @api defaultTermYears = 25;
  @api defaultDownPayment = 0;

  /** ISO code the payment is shown in. Falls back to the current user's currency. */
  @api currencyCode;

  price;
  downPayment;
  rate;
  termYears;

  connectedCallback() {
    this.price = Number(this.defaultPrice) || 0;
    this.downPayment = Number(this.defaultDownPayment) || 0;
    this.rate = Number(this.defaultRate) || 0;
    this.termYears = Number(this.defaultTermYears) || 0;
  }

  handleInput(event) {
    const field = event.target.dataset.field;
    this[field] = event.target.value === "" ? 0 : Number(event.target.value);
  }

  get resolvedCurrency() {
    return this.currencyCode || USER_CURRENCY;
  }

  get isValid() {
    return (
      this.price > 0 &&
      this.downPayment >= 0 &&
      this.downPayment < this.price &&
      this.rate >= 0 &&
      this.termYears > 0
    );
  }

  get monthlyPayment() {
    if (!this.isValid) {
      return null;
    }
    const principal = this.price - this.downPayment;
    const months = this.termYears * 12;
    const monthlyRate = this.rate / 100 / 12;
    if (monthlyRate === 0) {
      return principal / months;
    }
    const growth = Math.pow(1 + monthlyRate, months);
    return (principal * monthlyRate * growth) / (growth - 1);
  }

  get validationMessage() {
    return this.isValid
      ? ""
      : "Enter a valid price, down payment below the price, rate and term.";
  }
}
