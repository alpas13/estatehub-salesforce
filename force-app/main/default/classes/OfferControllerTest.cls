@isTest
private class OfferControllerTest {
  @isTest
  static void createOfferStoresSubmittedStatusForTheRunningUserContact() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;
    User portalUser = portalUserWithAccessTo(p);
    OfferController.OfferResult res;

    System.runAs(portalUser) {
      Test.startTest();
      res = OfferController.createOffer(p.Id, 250000, 'Interested');
      Test.stopTest();
    }

    // Verified as the admin: the assertions must not depend on what the portal user can see.
    System.assertNotEquals(
      null,
      res.offerName,
      'The offer name must be returned'
    );
    Offer__c saved = [
      SELECT Status__c, Contact__c, Amount__c, OwnerId
      FROM Offer__c
      WHERE Property__c = :p.Id
    ];
    System.assertEquals(
      'Submitted',
      saved.Status__c,
      'A new offer must be Submitted'
    );
    System.assertEquals(
      portalUser.ContactId,
      saved.Contact__c,
      'The contact must be resolved from the running user'
    );
    System.assertEquals(
      250000,
      saved.Amount__c,
      'The amount must be stored as submitted'
    );
    System.assertEquals(
      portalUser.Id,
      saved.OwnerId,
      'The portal user must own the offer'
    );
  }

  @isTest
  static void nonPositiveAmountIsRejected() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;

    Test.startTest();
    Boolean refused = false;
    try {
      OfferController.createOffer(p.Id, 0, 'nope');
    } catch (AuraHandledException e) {
      refused = true;
    }
    Test.stopTest();

    System.assertEquals(true, refused, 'A zero amount must be rejected');
    System.assertEquals(
      0,
      [SELECT COUNT() FROM Offer__c],
      'Nothing must be stored when the amount is invalid'
    );
  }

  @isTest
  static void aUserWithoutAContactCannotSubmitAnOffer() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;

    Test.startTest();
    Boolean refused = false;
    try {
      // The running user is the admin: an internal user has no contact.
      OfferController.createOffer(p.Id, 250000, 'Interested');
    } catch (AuraHandledException e) {
      refused = true;
    }
    Test.stopTest();

    System.assertEquals(
      true,
      refused,
      'A user without a contact must be refused'
    );
    System.assertEquals(
      0,
      [SELECT COUNT() FROM Offer__c],
      'Nothing must be stored when the caller has no contact'
    );
  }

  /**
   * @description Portal user who can read the given property. Criteria-based sharing rules are not
   * recalculated for records created inside a test, so the read access the user has in the org is
   * granted explicitly: inserting a child record with a lookup requires read access to the parent
   * record, not just to its object.
   */
  private static User portalUserWithAccessTo(Property__c p) {
    User portalUser = TestDataFactory.createCommunityUser('Buyer');
    insert new Property__Share(
      ParentId = p.Id,
      UserOrGroupId = portalUser.Id,
      AccessLevel = 'Read',
      RowCause = Schema.Property__Share.RowCause.Manual
    );
    return portalUser;
  }
}
