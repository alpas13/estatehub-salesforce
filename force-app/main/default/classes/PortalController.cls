/**
 * @description Thin @AuraEnabled entry point for the portal. Runs with sharing so that
 * every count is scoped to the current user's own records.
 */
public with sharing class PortalController {
  // Single cacheable method: one round-trip, one cache key.
  @AuraEnabled(cacheable=true)
  public static DashboardSummaryDTO getDashboardSummary() {
    DashboardSummaryDTO dto = new DashboardSummaryDTO();
    dto.favorites = [SELECT COUNT() FROM Favorite__c WITH USER_MODE];
    dto.activeRequests = [
      SELECT COUNT()
      FROM Viewing_Request__c
      WHERE Status__c IN ('New', 'Contacted', 'Scheduled')
      WITH USER_MODE
    ];
    dto.offers = [SELECT COUNT() FROM Offer__c WITH USER_MODE];
    return dto;
  }

  @AuraEnabled(cacheable=true)
  public static List<RequestRowDTO> getMyRequests() {
    List<RequestRowDTO> rows = new List<RequestRowDTO>();
    for (Viewing_Request__c v : [
      SELECT
        Name,
        Property__r.Title__c,
        Property__r.Slug__c,
        Preferred_Date__c,
        Status__c,
        CreatedDate
      FROM Viewing_Request__c
      WITH USER_MODE
      ORDER BY CreatedDate DESC
    ]) {
      RequestRowDTO r = new RequestRowDTO();
      r.name = v.Name;
      r.propertyTitle = v.Property__r.Title__c;
      r.propertySlug = v.Property__r.Slug__c;
      r.preferredDate = v.Preferred_Date__c;
      r.status = v.Status__c;
      r.createdDate = v.CreatedDate;
      rows.add(r);
    }
    return rows;
  }

  @AuraEnabled(cacheable=true)
  public static List<OfferRowDTO> getMyOffers() {
    List<OfferRowDTO> rows = new List<OfferRowDTO>();
    for (Offer__c o : [
      SELECT
        Name,
        Property__r.Title__c,
        Property__r.Slug__c,
        Amount__c,
        Status__c,
        Submitted_Date__c
      FROM Offer__c
      WITH USER_MODE
      ORDER BY Submitted_Date__c DESC NULLS LAST
    ]) {
      OfferRowDTO r = new OfferRowDTO();
      r.name = o.Name;
      r.propertyTitle = o.Property__r.Title__c;
      r.propertySlug = o.Property__r.Slug__c;
      r.amount = o.Amount__c;
      r.currencyIso = UserInfo.getDefaultCurrency();
      r.status = o.Status__c;
      r.submittedDate = o.Submitted_Date__c;
      rows.add(r);
    }
    return rows;
  }

  /**
   * @description Contact of the running user, or null when there is none. Lets a public page
   * decide whether to offer an authenticated-only action before the visitor attempts it.
   */
  @AuraEnabled(cacheable=true)
  public static Id getMyContactId() {
    return CurrentUser.contactId();
  }
}
