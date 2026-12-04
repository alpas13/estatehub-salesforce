@isTest
private class FavoriteControllerTest {
  @isTest
  static void toggleAddsThenRemovesTheSameFavorite() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;
    User portalUser = portalUserWithAccessTo(p);

    System.runAs(portalUser) {
      Test.startTest();
      FavoriteController.ToggleResult first = FavoriteController.toggle(p.Id);
      FavoriteController.ToggleResult second = FavoriteController.toggle(p.Id);
      Test.stopTest();

      System.assertEquals(true, first.isFavorite, 'First toggle must add');
      System.assertEquals(1, first.favoritesCount, 'Count is 1 after adding');
      System.assertEquals(
        false,
        second.isFavorite,
        'Second toggle must remove'
      );
      System.assertEquals(
        0,
        second.favoritesCount,
        'Count is back to 0 after removing'
      );
    }
  }

  @isTest
  static void duplicateExternalKeyIsRejectedByTheDatabase() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;
    Contact c = new Contact(LastName = 'Buyer');
    insert c;
    String key = c.Id + ':' + p.Id;

    insert new Favorite__c(
      Property__c = p.Id,
      Contact__c = c.Id,
      External_Key__c = key
    );

    Test.startTest();
    StatusCode actual = null;
    try {
      // Stands in for a racing second request carrying the same deterministic key.
      insert new Favorite__c(
        Property__c = p.Id,
        Contact__c = c.Id,
        External_Key__c = key
      );
    } catch (DmlException e) {
      actual = e.getDmlType(0);
    }
    Test.stopTest();

    System.assertEquals(
      StatusCode.DUPLICATE_VALUE,
      actual,
      'The unique external id must reject a second row with the same key'
    );
  }

  @isTest
  static void favoritesAreListedAndCountedForTheirOwner() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;
    User portalUser = portalUserWithAccessTo(p);

    System.runAs(portalUser) {
      FavoriteController.toggle(p.Id);

      Test.startTest();
      Integer count = FavoriteController.getCount();
      List<PropertyCardDTO> cards = FavoriteController.getMyFavorites();
      Test.stopTest();

      System.assertEquals(1, count, 'getCount must report the single favorite');
      System.assertEquals(
        1,
        cards.size(),
        'getMyFavorites must return exactly one card'
      );
      System.assertEquals(
        p.Id,
        cards[0].id,
        'The card must be the property that was favorited'
      );
      System.assertEquals(
        'Test Home',
        cards[0].title,
        'The card must carry catalog fields'
      );
    }
  }

  @isTest
  static void favoriteIdsContainTheFavoritedProperty() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;
    User portalUser = portalUserWithAccessTo(p);

    System.runAs(portalUser) {
      insert new Favorite__c(
        Property__c = p.Id,
        Contact__c = portalUser.ContactId,
        External_Key__c = portalUser.ContactId + ':' + p.Id
      );

      Test.startTest();
      List<Id> propertyIds = FavoriteController.getMyFavoriteIds();
      Test.stopTest();

      System.assertEquals(
        1,
        propertyIds.size(),
        'Exactly one favorite property Id must be returned'
      );
      System.assertEquals(
        p.Id,
        propertyIds[0],
        'The returned Id must belong to the favorited property'
      );
    }
  }

  @isTest
  static void aUserWithoutAContactCannotToggle() {
    Property__c p = TestDataFactory.buildProperty(true, 'Available');
    insert p;

    Test.startTest();
    Boolean refused = false;
    try {
      // The running user is the admin: an internal user has no Contact.
      FavoriteController.toggle(p.Id);
    } catch (AuraHandledException e) {
      refused = true;
    }
    Test.stopTest();

    System.assertEquals(
      true,
      refused,
      'A user without a Contact must be refused'
    );
    System.assertEquals(
      0,
      [SELECT COUNT() FROM Favorite__c],
      'Nothing must be stored when the caller has no Contact'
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
