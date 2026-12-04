import { LightningElement, wire } from "lwc";
import { getRecord, updateRecord } from "lightning/uiRecordApi";
import getMyContactId from "@salesforce/apex/PortalController.getMyContactId";
import FIRST_NAME from "@salesforce/schema/Contact.FirstName";
import LAST_NAME from "@salesforce/schema/Contact.LastName";
import EMAIL from "@salesforce/schema/Contact.Email";
import PHONE from "@salesforce/schema/Contact.Phone";

const FIELDS = [FIRST_NAME, LAST_NAME, EMAIL, PHONE];

const MESSAGES = {
  LAST_NAME_REQUIRED: "Enter your last name.",
  SAVE_FAILED: "Could not save your profile. Please try again."
};

// Editable: FirstName, LastName, Phone.
// Email is the login identifier: shown as text and kept read-only through field-level security.
export default class EstateProfileForm extends LightningElement {
  contactId;
  firstName = "";
  lastName = "";
  email = "";
  phone = "";
  lastNameError = "";
  saveError = "";
  hasError = false;
  isSaving = false;
  isSaved = false;

  @wire(getMyContactId)
  wiredContact({ data }) {
    if (data) {
      this.contactId = data;
    }
  }

  @wire(getRecord, { recordId: "$contactId", fields: FIELDS })
  wiredRecord({ data, error }) {
    if (data) {
      const value = (name) => data.fields[name]?.value ?? "";
      this.firstName = value("FirstName");
      this.lastName = value("LastName");
      this.email = value("Email");
      this.phone = value("Phone");
      this.hasError = false;
    } else if (error) {
      this.hasError = true;
    }
  }

  get lastNameInvalid() {
    return this.lastNameError ? "true" : "false";
  }

  handleChange(event) {
    this[event.target.dataset.field] = event.target.value;
    this.isSaved = false;
  }

  async handleSubmit(event) {
    event.preventDefault();
    this.isSaved = false;
    this.saveError = "";

    const lastName = this.lastName.trim();
    this.lastNameError = lastName ? "" : MESSAGES.LAST_NAME_REQUIRED;
    if (this.lastNameError) {
      this.template.querySelector('[data-testid="profile-last-name"]').focus();
      return;
    }

    this.isSaving = true;
    try {
      await updateRecord({
        fields: {
          Id: this.contactId,
          FirstName: this.firstName.trim(),
          LastName: lastName,
          Phone: this.phone.trim()
        }
      });
      this.isSaved = true;
    } catch {
      // External users never see platform error text; the fixed message is the feedback
      this.saveError = MESSAGES.SAVE_FAILED;
    } finally {
      this.isSaving = false;
    }
  }
}
