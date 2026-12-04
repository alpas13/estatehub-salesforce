@IsTest
private class CurrentUserTest {
  @IsTest
  static void returnsNullForInternalUser() {
    Test.startTest();
    Id result = CurrentUser.contactId();
    Test.stopTest();

    Assert.isNull(result, 'Internal user has no Contact');
  }

  @IsTest
  static void returnsContactForPortalUser() {
    User portalUser = TestDataFactory.createCommunityUser('CurrentUserTest');
    Id expected = [SELECT ContactId FROM User WHERE Id = :portalUser.Id]
    .ContactId;

    Id result;
    System.runAs(portalUser) {
      Test.startTest();
      result = CurrentUser.contactId();
      Test.stopTest();
    }

    Assert.isNotNull(
      expected,
      'Precondition: factory user must be linked to a Contact'
    );
    Assert.areEqual(
      expected,
      result,
      'Portal user must resolve to its own Contact'
    );
  }

  @IsTest
  static void returnsNullForSiteGuest() {
    User guest = [
      SELECT Id
      FROM User
      WHERE
        UserType = 'Guest'
        AND Profile.Name = 'EstateHub Profile'
        AND IsActive = TRUE
      LIMIT 1
    ];
    Id result;
    System.runAs(guest) {
      result = CurrentUser.contactId();
    }
    Assert.isNull(result, 'Site guest has no Contact');
  }
}
