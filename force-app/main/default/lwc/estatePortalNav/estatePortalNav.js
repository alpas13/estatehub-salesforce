import { LightningElement, wire } from "lwc";
import { CurrentPageReference } from "lightning/navigation";
import { getRecord } from "lightning/uiRecordApi";
import USER_ID from "@salesforce/user/Id";
import FIRST_NAME from "@salesforce/schema/User.FirstName";
import { accountLinks } from "c/estateAccountLinks";

// Site page API name → tab label and page heading, keyed by the account link path
const TABS = {
  "/portal": { page: "Portal_Home__c", label: "Dashboard" },
  "/portal/favorites": {
    page: "My_Favorites__c",
    label: "Favorites",
    heading: "My favorites"
  },
  "/portal/requests": {
    page: "My_Requests__c",
    label: "Requests",
    heading: "My viewing requests"
  },
  "/portal/offers": {
    page: "My_Offers__c",
    label: "Offers",
    heading: "My offers"
  },
  "/portal/profile": {
    page: "My_Profile__c",
    label: "Profile",
    heading: "Profile"
  }
};

export default class EstatePortalNav extends LightningElement {
  @wire(CurrentPageReference)
  pageRef;

  @wire(getRecord, { recordId: USER_ID, fields: [FIRST_NAME] })
  user;

  get currentPage() {
    return this.pageRef?.attributes?.name;
  }

  get tabs() {
    return accountLinks().map((link) => {
      const tab = TABS[link.path];
      return {
        ...tab,
        url: link.url,
        current: tab.page === this.currentPage ? "page" : null
      };
    });
  }

  get heading() {
    const active = this.tabs.find((tab) => tab.current);
    if (!active) return "";
    if (active.heading) return active.heading;
    const firstName = this.user?.data?.fields?.FirstName?.value;
    return firstName ? `Welcome back, ${firstName}` : "Welcome back";
  }
}
