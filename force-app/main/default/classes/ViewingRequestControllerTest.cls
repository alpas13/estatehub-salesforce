@isTest
private class ViewingRequestControllerTest {
  private static final String GUEST_PROFILE = 'EstateHub Profile';

  @TestSetup
  static void setup() {
    insert TestDataFactory.buildProperty(true, 'Available');
  }

  private static User siteGuest() {
    return [
      SELECT Id
      FROM User
      WHERE
        UserType = 'Guest'
        AND Profile.Name = :GUEST_PROFILE
        AND IsActive = TRUE
      LIMIT 1
    ];
  }

  private static Map<String, Object> basePayload(Id propertyId) {
    return new Map<String, Object>{
      'propertyId' => propertyId,
      'firstName' => 'Ada',
      'lastName' => 'Lovelace',
      'email' => 'ada@example.com',
      'phone' => '+49 30 1234567',
      'preferredDate' => '2026-10-01T10:00',
      'message' => 'Interested in a viewing.'
    };
  }

  // Every scenario goes through the visitor, not the running admin: field
  // access is decided by who submits, and that is the whole point here.
  private static ViewingRequestController.ViewingRequestResult submit(
    Map<String, Object> payload
  ) {
    ViewingRequestController.ViewingRequestResult res;
    System.runAs(siteGuest()) {
      res = ViewingRequestController.createRequest(JSON.serialize(payload));
    }
    return res;
  }

  private static Id propertyId() {
    return [SELECT Id FROM Property__c LIMIT 1].Id;
  }

  private static Id queueId() {
    return [
      SELECT Id
      FROM Group
      WHERE DeveloperName = 'Viewing_Request_Queue' AND Type = 'Queue'
      LIMIT 1
    ]
    .Id;
  }

  @isTest
  static void positiveSubmitCreatesOneRequestOwnedByTheQueue() {
    Map<String, Object> payload = basePayload(propertyId());

    Test.startTest();
    ViewingRequestController.ViewingRequestResult res = submit(payload);
    Test.stopTest();

    System.assertNotEquals(
      null,
      res.requestName,
      'A successful submit returns the record name'
    );
    System.assertEquals(
      null,
      res.errorCode,
      'A successful submit carries no error code'
    );

    List<Viewing_Request__c> rows = [
      SELECT Owner.Type, Status__c, Source__c, Email__c, First_Name__c
      FROM Viewing_Request__c
    ];
    System.assertEquals(1, rows.size(), 'Exactly one request is created');
    System.assertEquals(
      queueId(),
      rows[0].OwnerId,
      'The queue owns the record, not the visitor'
    );
    System.assertEquals(
      'New',
      rows[0].Status__c,
      'The server decides the status'
    );
    System.assertEquals(
      'Public Site',
      rows[0].Source__c,
      'The server decides the source'
    );
    System.assertEquals(
      'ada@example.com',
      rows[0].Email__c,
      'The address survives the field-access filter'
    );
    System.assertEquals(
      'Ada',
      rows[0].First_Name__c,
      'The name survives the field-access filter'
    );
  }

  @isTest
  static void secondIdenticalSubmitIsRejectedAndLeavesOneRow() {
    Map<String, Object> payload = basePayload(propertyId());

    Test.startTest();
    submit(payload);
    ViewingRequestController.ViewingRequestResult second = submit(payload);
    Test.stopTest();

    System.assertEquals(
      'DUPLICATE',
      second.errorCode,
      'An identical repeat is rejected'
    );
    System.assertEquals(
      1,
      [SELECT COUNT() FROM Viewing_Request__c],
      'The repeat leaves no second row'
    );
  }

  @isTest
  static void aFilledTrapIsAnsweredPolitelyAndStoresNothing() {
    Map<String, Object> payload = basePayload(propertyId());
    payload.put('honeypot', 'ACME Corp');

    Test.startTest();
    ViewingRequestController.ViewingRequestResult res = submit(payload);
    Test.stopTest();

    System.assertEquals(
      null,
      res.errorCode,
      'The sender is not told it was detected'
    );
    System.assertEquals(
      0,
      [SELECT COUNT() FROM Viewing_Request__c],
      'Nothing is stored'
    );
  }

  @isTest
  static void keysOutsideTheAllowlistReachNothing() {
    Map<String, Object> payload = basePayload(propertyId());
    // A crafted payload: none of these exist on the input type.
    payload.put('ownerId', UserInfo.getUserId());
    payload.put('status', 'Completed');
    payload.put('Status__c', 'Completed');
    payload.put('contactId', null);

    Test.startTest();
    ViewingRequestController.ViewingRequestResult res = submit(payload);
    Test.stopTest();

    System.assertNotEquals(
      null,
      res.requestName,
      'The extra keys do not break the request'
    );
    Viewing_Request__c row = [
      SELECT OwnerId, Status__c, Contact__c
      FROM Viewing_Request__c
      LIMIT 1
    ];
    System.assertEquals(
      queueId(),
      row.OwnerId,
      'Ownership is not up to the sender'
    );
    System.assertEquals('New', row.Status__c, 'Status is not up to the sender');
    System.assertEquals(
      null,
      row.Contact__c,
      'No contact can be attached from outside'
    );
  }

  @isTest
  static void anInvalidAddressIsRejectedBeforeAnythingIsStored() {
    Map<String, Object> payload = basePayload(propertyId());
    payload.put('email', 'not-an-email');

    Test.startTest();
    ViewingRequestController.ViewingRequestResult res = submit(payload);
    Test.stopTest();

    System.assertEquals(
      'INVALID_EMAIL',
      res.errorCode,
      'The server checks the address itself'
    );
    System.assertEquals(
      'email',
      res.field,
      'The offending field is named for the form'
    );
    System.assertEquals(
      0,
      [SELECT COUNT() FROM Viewing_Request__c],
      'Nothing is stored'
    );
  }

  @isTest
  static void theFourthSubmitFromOneAddressIsHeldBack() {
    Id propId = propertyId();

    Test.startTest();
    for (Integer n = 1; n <= 3; n++) {
      Map<String, Object> payload = basePayload(propId);
      // A different day each time, so the duplicate guard stays out of the way.
      payload.put('preferredDate', '2026-10-0' + n + 'T10:00');
      submit(payload);
    }
    Map<String, Object> extra = basePayload(propId);
    extra.put('preferredDate', '2026-10-05T10:00');
    ViewingRequestController.ViewingRequestResult res = submit(extra);
    Test.stopTest();

    System.assertEquals(
      'RATE_LIMITED',
      res.errorCode,
      'The fourth one in the window is held back'
    );
    System.assertEquals(
      3,
      [SELECT COUNT() FROM Viewing_Request__c],
      'The held-back one is not stored'
    );
  }

  @isTest
  static void portalSubmitIsLinkedToTheVisitorContact() {
    User buyer = TestDataFactory.createCommunityUser('PortalVisitor');
    Id expectedContact = [SELECT ContactId FROM User WHERE Id = :buyer.Id]
    .ContactId;
    Map<String, Object> payload = basePayload(propertyId());

    ViewingRequestController.ViewingRequestResult res;
    Test.startTest();
    System.runAs(buyer) {
      res = ViewingRequestController.createRequest(JSON.serialize(payload));
    }
    Test.stopTest();

    Assert.isNull(
      res.errorCode,
      'A portal submit carries no error code, got: ' + res.errorCode
    );
    Viewing_Request__c row = [
      SELECT Contact__c, Source__c, Email__c, First_Name__c
      FROM Viewing_Request__c
    ];
    Assert.areEqual(
      expectedContact,
      row.Contact__c,
      'The request belongs to the visitor contact'
    );
    Assert.areEqual(
      'Portal',
      row.Source__c,
      'The server marks portal submissions'
    );
    Assert.areEqual(
      'ada@example.com',
      row.Email__c,
      'The address survives the field-access filter'
    );
    Assert.areEqual(
      'Ada',
      row.First_Name__c,
      'The name survives the field-access filter'
    );
  }
}
