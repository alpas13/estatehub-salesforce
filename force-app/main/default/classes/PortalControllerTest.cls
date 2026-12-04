@isTest
private class PortalControllerTest {
  @isTest
  static void getMyContactIdReturnsTheContactOfAPortalUser() {
    User portalUser = TestDataFactory.createCommunityUser('Buyer');
    Id actual;

    System.runAs(portalUser) {
      Test.startTest();
      actual = PortalController.getMyContactId();
      Test.stopTest();
    }

    System.assertEquals(
      portalUser.ContactId,
      actual,
      'The contact of the running portal user must be returned'
    );
  }

  @isTest
  static void getMyContactIdReturnsNullForAnInternalUser() {
    Test.startTest();
    // The running user is the admin: an internal user has no contact.
    Id actual = PortalController.getMyContactId();
    Test.stopTest();

    System.assertEquals(null, actual, 'An internal user must have no contact');
  }

  @isTest
  static void eachBuyerSeesOnlyOwnDashboardAndRequests() {
    Property__c p1 = TestDataFactory.buildProperty(false, 'Available');
    p1.Title__c = 'Harbour Loft';
    Property__c p2 = TestDataFactory.buildProperty(false, 'Available');
    p2.Title__c = 'Garden House';
    insert new List<Property__c>{ p1, p2 };

    User buyerA = TestDataFactory.createCommunityUser('BuyerA');
    User buyerB = TestDataFactory.createCommunityUser('BuyerB');
    // Criteria-based sharing is not recalculated inside a test: grant read explicitly.
    insert new List<Property__Share>{
      share(p1.Id, buyerA.Id),
      share(p2.Id, buyerA.Id),
      share(p1.Id, buyerB.Id),
      share(p2.Id, buyerB.Id)
    };

    System.runAs(buyerA) {
      FavoriteController.toggle(p1.Id);
      OfferController.createOffer(p1.Id, 100000, 'A offer');
      Assert.isNull(
        ViewingRequestController.createRequest(
            requestPayload(p1.Id, 'a@example.com')
          )
          .errorCode,
        'Buyer A request must be stored'
      );
    }
    System.runAs(buyerB) {
      FavoriteController.toggle(p2.Id);
      OfferController.createOffer(p2.Id, 200000, 'B offer');
      Assert.isNull(
        ViewingRequestController.createRequest(
            requestPayload(p2.Id, 'b@example.com')
          )
          .errorCode,
        'Buyer B request must be stored'
      );
    }

    DashboardSummaryDTO summary;
    List<RequestRowDTO> requests;
    Test.startTest();
    System.runAs(buyerA) {
      summary = PortalController.getDashboardSummary();
      requests = PortalController.getMyRequests();
    }
    Test.stopTest();

    Assert.areEqual(
      1,
      summary.favorites,
      'Only the buyer\'s own favorite is counted'
    );
    Assert.areEqual(
      1,
      summary.activeRequests,
      'Only the buyer\'s own request is counted'
    );
    Assert.areEqual(
      1,
      summary.offers,
      'Only the buyer\'s own offer is counted'
    );
    Assert.areEqual(
      1,
      requests.size(),
      'Only the buyer\'s own request is listed'
    );
    Assert.areEqual(
      'Harbour Loft',
      requests[0].propertyTitle,
      'The row carries the property title'
    );
    Assert.areEqual('New', requests[0].status, 'A fresh request starts as New');
  }

  private static String requestPayload(Id propertyId, String email) {
    return JSON.serialize(
      new Map<String, Object>{
        'propertyId' => propertyId,
        'firstName' => 'Test',
        'lastName' => 'Buyer',
        'email' => email,
        'preferredDate' => '2026-10-01T10:00'
      }
    );
  }

  private static Property__Share share(Id propertyId, Id userId) {
    return new Property__Share(
      ParentId = propertyId,
      UserOrGroupId = userId,
      AccessLevel = 'Read',
      RowCause = Schema.Property__Share.RowCause.Manual
    );
  }
}
