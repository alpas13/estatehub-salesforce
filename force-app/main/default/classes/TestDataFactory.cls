/**
 * @description Central factory for test data. Keeps tests short and consistent.
 */
@isTest
public class TestDataFactory {
  public static Property__c buildProperty(Boolean featured, String status) {
    return new Property__c(
      Title__c = 'Test Home',
      Property_Type__c = 'Apartment',
      Deal_Type__c = 'Sale',
      Status__c = status,
      Price__c = 100000,
      Bedrooms__c = 2,
      Bathrooms__c = 1,
      Area_sqm__c = 50,
      Address_City__c = 'Berlin',
      Location__Latitude__s = 52.52,
      Location__Longitude__s = 13.405,
      Featured__c = featured,
      Listing_Date__c = Date.today()
    );
  }

  /**
   * @description Property with a full address and no coordinates yet —
   * the starting point for geocoding tests.
   */
  public static Property__c buildGeocodableProperty() {
    Property__c p = buildProperty(false, 'Available');
    p.Address_Street__c = 'Main St 1';
    p.Address_City__c = 'Berlin';
    p.Address_Country__c = 'Germany';
    p.Location__Latitude__s = null;
    p.Location__Longitude__s = null;
    return p;
  }

  public static List<Property__c> buildProperties(
    Integer count,
    Boolean featured,
    String status
  ) {
    List<Property__c> props = new List<Property__c>();
    for (Integer i = 0; i < count; i++) {
      Property__c p = buildProperty(featured, status);
      p.Title__c = 'Test Home ' + i; // distinct titles -> distinct slugs
      props.add(p);
    }
    return props;
  }

  /**
   * Portal users can only be created under an account whose owner has a role.
   * Accounts below are owned by the running user, so give that user a role
   * when the org has not assigned one. Setup DML runs inside runAs to avoid
   * MIXED_DML_OPERATION with the account and contact inserts that follow.
   */
  private static void ensureRunningUserHasRole() {
    User runner = [
      SELECT Id, UserRoleId
      FROM User
      WHERE Id = :UserInfo.getUserId()
    ];
    if (runner.UserRoleId != null) {
      return;
    }
    System.runAs(new User(Id = runner.Id)) {
      UserRole ownerRole = new UserRole(Name = 'Portal Account Owner');
      insert ownerRole;
      update new User(Id = runner.Id, UserRoleId = ownerRole.Id);
    }
  }

  /**
   * @description Account + Contact + portal user for tests that run as an external user.
   * The User insert sits inside System.runAs because User is a setup object: inserting it in the
   * same transaction as Account/Contact would raise MIXED_DML_OPERATION.
   */
  public static User createCommunityUser(String lastName) {
    ensureRunningUserHasRole();
    Account acc = new Account(Name = 'Portal Test Account');
    insert acc;
    Contact c = new Contact(LastName = lastName, AccountId = acc.Id);
    insert c;

    Profile portalProfile = [
      SELECT Id
      FROM Profile
      WHERE Name = 'EstateHub Customer'
      LIMIT 1
    ];
    User u = new User(
      ProfileId = portalProfile.Id,
      ContactId = c.Id,
      LastName = lastName,
      Email = 'portal.test@example.com',
      Username = 'portal.test.' +
        lastName.toLowerCase() +
        '.' +
        DateTime.now().getTime() +
        '@estatehub.test',
      Alias = 'ptst',
      TimeZoneSidKey = 'Europe/Berlin',
      LocaleSidKey = 'de_DE',
      EmailEncodingKey = 'UTF-8',
      LanguageLocaleKey = 'en_US'
    );
    System.runAs(new User(Id = UserInfo.getUserId())) {
      insert u;
    }
    return u;
  }

  /**
   * @description Internal user with the running user's profile. Taking the
   * profile from the running user avoids depending on localized profile names.
   * The insert runs inside runAs because User is a setup object.
   */
  public static User createInternalUser(String lastName) {
    User runner = [SELECT ProfileId FROM User WHERE Id = :UserInfo.getUserId()];
    User u = new User(
      ProfileId = runner.ProfileId,
      LastName = lastName,
      Email = 'internal.test@example.com',
      Username = 'internal.test.' +
        lastName.toLowerCase() +
        '.' +
        DateTime.now().getTime() +
        '@estatehub.test',
      Alias = 'itst',
      TimeZoneSidKey = 'Europe/Berlin',
      LocaleSidKey = 'de_DE',
      EmailEncodingKey = 'UTF-8',
      LanguageLocaleKey = 'en_US'
    );
    System.runAs(new User(Id = UserInfo.getUserId())) {
      insert u;
    }
    return u;
  }
}
