@isTest
private class PortalIsolationTest {
  @isTest
  static void buyerSeesOnlyOwnRecords() {
    Property__c p1 = TestDataFactory.buildProperty(true, 'Available');
    Property__c p2 = TestDataFactory.buildProperty(true, 'Available');
    insert new List<Property__c>{ p1, p2 };

    User userA = TestDataFactory.createCommunityUser('BuyerA');
    User userB = TestDataFactory.createCommunityUser('BuyerB');

    // Criteria-based sharing is not recalculated inside a test: grant both buyers
    // read access to both properties explicitly, so the isolation under test is the
    // per-contact sharing of Favorite/Offer, not the property visibility.
    insert new List<Property__Share>{
      share(p1.Id, userA.Id),
      share(p2.Id, userA.Id),
      share(p1.Id, userB.Id),
      share(p2.Id, userB.Id)
    };

    System.runAs(userA) {
      FavoriteController.toggle(p1.Id);
      OfferController.createOffer(p1.Id, 100000, 'A offer');
    }
    System.runAs(userB) {
      FavoriteController.toggle(p2.Id);
      OfferController.createOffer(p2.Id, 200000, 'B offer');
    }

    Test.startTest();
    System.runAs(userA) {
      List<PropertyCardDTO> favs = FavoriteController.getMyFavorites();
      List<OfferRowDTO> offers = PortalController.getMyOffers();

      System.assertEquals(
        1,
        favs.size(),
        'A must see exactly one favorite (own)'
      );
      System.assertEquals(p1.Id, favs[0].id, 'A must see only property p1');
      System.assertEquals(
        1,
        offers.size(),
        'A must see exactly one offer (own)'
      );
      // A leak would surface as a second row or as B's amount here.
      System.assertEquals(
        100000,
        offers[0].amount,
        'A must see only own offer, not B offer'
      );
    }
    Test.stopTest();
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
