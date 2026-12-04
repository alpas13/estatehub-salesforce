/**
 * @description Creates an Offer for the authenticated buyer. The Contact is resolved server-side
 * from the running user and is never accepted from the client.
 */
public with sharing class OfferController {
  public class OfferResult {
    @AuraEnabled
    public String offerName;
  }

  @AuraEnabled
  public static OfferResult createOffer(
    Id propertyId,
    Decimal amount,
    String message
  ) {
    if (amount == null || amount <= 0) {
      throw new AuraHandledException('Amount must be a positive number.');
    }
    Id contactId = CurrentUser.contactId();
    if (contactId == null) {
      throw new AuraHandledException('Only portal users can submit offers.');
    }

    Offer__c offer = new Offer__c(
      Property__c = propertyId,
      Contact__c = contactId,
      Amount__c = amount,
      Message__c = message,
      Status__c = 'Submitted',
      Submitted_Date__c = System.now()
    );
    insert as user offer;

    OfferResult res = new OfferResult();
    res.offerName = [
      SELECT Name
      FROM Offer__c
      WHERE Id = :offer.Id
      WITH USER_MODE
    ]
    .Name;
    return res;
  }
}
