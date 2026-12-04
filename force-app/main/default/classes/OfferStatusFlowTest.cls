/**
 * @description Verifies the record-triggered flow on offer status change.
 * The flow fires through real DML; the tests assert its observable effect,
 * a follow-up Task on the offer.
 */
@isTest
private class OfferStatusFlowTest {
  private static Contact insertBuyer() {
    Account acc = new Account(Name = 'Buyer Household');
    insert acc;
    Contact con = new Contact(LastName = 'Buyer', AccountId = acc.Id);
    insert con;
    return con;
  }

  private static Offer__c newOffer(Id propId, Id contactId, String status) {
    return new Offer__c(
      Property__c = propId,
      Contact__c = contactId,
      Amount__c = 250000,
      Status__c = status
    );
  }

  @isTest
  static void statusChangeAssignsTaskToPropertyAgent() {
    User agent = TestDataFactory.createInternalUser('Agent');
    Property__c prop = TestDataFactory.buildProperty(true, 'Available');
    prop.Agent__c = agent.Id;
    insert prop;
    Offer__c offer = newOffer(prop.Id, insertBuyer().Id, 'Submitted');
    insert offer;

    Test.startTest();
    offer.Status__c = 'Accepted';
    update offer;
    Test.stopTest();

    List<Task> tasks = [SELECT OwnerId FROM Task WHERE WhatId = :offer.Id];
    System.assertEquals(
      1,
      tasks.size(),
      'Status change must create exactly one follow-up task'
    );
    System.assertEquals(
      agent.Id,
      tasks[0].OwnerId,
      'Task must go to the property agent'
    );
  }

  @isTest
  static void statusChangeWithoutAgentFallsBackToPropertyOwner() {
    User propertyOwner = TestDataFactory.createInternalUser('Owner');
    Property__c prop = TestDataFactory.buildProperty(true, 'Available');
    prop.OwnerId = propertyOwner.Id;
    insert prop;
    Offer__c offer = newOffer(prop.Id, insertBuyer().Id, 'Submitted');
    insert offer;

    Test.startTest();
    offer.Status__c = 'Under Review';
    update offer;
    Test.stopTest();

    List<Task> tasks = [SELECT OwnerId FROM Task WHERE WhatId = :offer.Id];
    System.assertEquals(
      1,
      tasks.size(),
      'Status change must create a task even without an agent'
    );
    System.assertEquals(
      propertyOwner.Id,
      tasks[0].OwnerId,
      'Without an agent the task must go to the property owner'
    );
  }

  @isTest
  static void nonStatusUpdateCreatesNoTask() {
    Property__c prop = TestDataFactory.buildProperty(true, 'Available');
    insert prop;
    Offer__c offer = newOffer(prop.Id, insertBuyer().Id, 'Submitted');
    insert offer;

    Test.startTest();
    offer.Message__c = 'note only';
    update offer;
    Test.stopTest();

    Integer taskCount = [SELECT COUNT() FROM Task WHERE WhatId = :offer.Id];
    System.assertEquals(
      0,
      taskCount,
      'An update that does not change the status must not create a task'
    );
  }

  @isTest
  static void bulkStatusChangeIsBulkSafe() {
    List<Property__c> props = TestDataFactory.buildProperties(
      200,
      false,
      'Available'
    );
    insert props;
    Id buyerId = insertBuyer().Id;
    List<Offer__c> offers = new List<Offer__c>();
    for (Property__c p : props) {
      offers.add(newOffer(p.Id, buyerId, 'Submitted'));
    }
    insert offers;
    for (Offer__c o : offers) {
      o.Status__c = 'Accepted';
    }

    Test.startTest();
    update offers;
    Test.stopTest();

    Integer taskCount = [SELECT COUNT() FROM Task WHERE WhatId IN :offers];
    System.assertEquals(
      200,
      taskCount,
      'A bulk status change must create one task per offer'
    );
  }
}
