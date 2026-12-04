@isTest
private class PropertyTriggerTest {
  @isTest
  static void bulkInsert_assignsUniqueSlugs() {
    List<Property__c> initialProperties = TestDataFactory.buildProperties(
      10,
      false,
      'Available'
    );
    insert initialProperties; // trigger assigns slugs for first 10 records and covers the case of existing slugs

    List<Property__c> batch = TestDataFactory.buildProperties(
      200,
      false,
      'Available'
    );

    Test.startTest();
    insert batch; // single DML -> trigger runs once on 200 records
    Test.stopTest();

    Set<String> slugs = new Set<String>();
    for (Property__c p : [SELECT Slug__c FROM Property__c WHERE Id IN :batch]) {
      System.assertNotEquals(null, p.Slug__c, 'Every record must get a slug');
      slugs.add(p.Slug__c);
    }
    System.assertEquals(200, slugs.size(), 'All 200 slugs must be unique');
  }

  @isTest
  static void collidingTitles_getSuffixedSlugs() {
    List<Property__c> two = new List<Property__c>{
      TestDataFactory.buildProperty(false, 'Available'),
      TestDataFactory.buildProperty(false, 'Available')
    };
    two[0].Title__c = 'Same Title';
    two[1].Title__c = 'Same Title';

    Test.startTest();
    insert two;
    Test.stopTest();

    List<Property__c> rows = [
      SELECT Slug__c
      FROM Property__c
      WHERE Id IN :two
      ORDER BY Slug__c
    ];
    System.assertEquals('same-title', rows[0].Slug__c, 'First keeps base slug');
    System.assertEquals('same-title-1', rows[1].Slug__c, 'Second gets suffix');
  }

  @isTest
  static void updateTitle_keepsOriginalSlug() {
    final String initialTitle = 'Original Property Title';
    final String updatedTitle = 'Changed Property Title';
    Property__c p = TestDataFactory.buildProperty(false, 'Available');
    p.Title__c = initialTitle;
    insert p;
    Property__c propertyAfterInsert = [
      SELECT Title__c, Slug__c
      FROM Property__c
      WHERE Id = :p.Id
    ];
    final String originalSlug = propertyAfterInsert.Slug__c;
    propertyAfterInsert.Title__c = updatedTitle;

    Test.startTest();
    update propertyAfterInsert;
    Test.stopTest();

    Property__c propertyAfterUpdate = [
      SELECT Title__c, Slug__c
      FROM Property__c
      WHERE Id = :propertyAfterInsert.Id
    ];

    System.assertEquals(
      updatedTitle,
      propertyAfterUpdate.Title__c,
      'Title should be updated to the new value'
    );
    System.assertEquals(
      originalSlug,
      propertyAfterUpdate.Slug__c,
      'Slug must be immutable and remain the same after update'
    );
  }

  @isTest
  static void insert_createsUrlForRecord() {
    if (!PropertyTriggerHandler.isSiteReady()) {
      System.assert(true, 'Site not published; URL routing not exercised');
      return;
    }

    Property__c p = TestDataFactory.buildProperty(false, 'Available');
    Test.startTest();
    insert p;
    Test.stopTest();
    List<Property__c> rows = [
      SELECT Slug__c
      FROM Property__c
      WHERE Id = :p.Id
    ];
    List<ObjectRelatedUrl> urls = [
      SELECT ParentId, UrlName, Scope
      FROM ObjectRelatedUrl
      WHERE ParentId = :p.Id
    ];
    System.assertEquals(
      1,
      urls.size(),
      'Exactly 1 ObjectRelatedUrl should be created for the inserted record'
    );
    System.assertEquals(
      rows[0].Slug__c,
      urls[0].UrlName,
      'UrlName of the ObjectRelatedUrl should match the Slug__c of the Property__c record'
    );
    System.assertEquals(
      Property__c.SObjectType.getDescribe().getKeyPrefix(),
      urls[0].Scope,
      'Scope of the ObjectRelatedUrl should match the key prefix of Property__c'
    );
  }

  @isTest
  static void bulkInsert_createsUrlPerRecord() {
    if (!PropertyTriggerHandler.isSiteReady()) {
      System.assert(true, 'Site not published; URL routing not exercised');
      return;
    }
    List<Property__c> batch = TestDataFactory.buildProperties(
      200,
      false,
      'Available'
    );
    Test.startTest();
    insert batch;
    Test.stopTest();
    List<ObjectRelatedUrl> urls = [
      SELECT ParentId, UrlName, Scope
      FROM ObjectRelatedUrl
      WHERE ParentId IN :batch
    ];
    System.assertEquals(
      200,
      urls.size(),
      'Exactly 200 ObjectRelatedUrl records should be created for the inserted records'
    );
    Set<Id> parentIds = new Set<Id>();
    for (ObjectRelatedUrl url : urls) {
      parentIds.add(url.ParentId);
    }
    System.assertEquals(
      200,
      parentIds.size(),
      'All 200 Property__c records should have a corresponding ObjectRelatedUrl'
    );
  }

  @isTest
  static void update_doesNotDuplicateUrl() {
    if (!PropertyTriggerHandler.isSiteReady()) {
      System.assert(true, 'Site not published; URL routing not exercised');
      return;
    }
    Property__c p = TestDataFactory.buildProperty(false, 'Available');
    Test.startTest();
    insert p;
    p.Title__c = 'Updated Title';
    update p;
    Test.stopTest();
    List<ObjectRelatedUrl> urls = [
      SELECT ParentId, UrlName, Scope
      FROM ObjectRelatedUrl
      WHERE ParentId = :p.Id
    ];
    System.assertEquals(
      1,
      urls.size(),
      'Updating the Property__c record should not create a duplicate ObjectRelatedUrl'
    );
  }

  @isTest
  static void nonAlphanumericTitle_getsFallbackSlug() {
    Property__c p = TestDataFactory.buildProperty(false, 'Available');
    p.Title__c = '@#$%'; // slugify strips everything -> empty -> fallback
    Test.startTest();
    insert p;
    Test.stopTest();
    Property__c saved = [SELECT Slug__c FROM Property__c WHERE Id = :p.Id];
    System.assertEquals(
      'property',
      saved.Slug__c,
      'Empty slugify result must fall back to "property"'
    );
  }

  @isTest
  static void sameTitleFromTwoAgentsGetsDistinctSlugs() {
    User agentA = createAgent('AgentA');
    User agentB = createAgent('AgentB');

    Property__c first = TestDataFactory.buildProperty(false, 'Draft');
    first.Title__c = 'Sunny Flat';
    System.runAs(agentA) {
      insert first;
    }

    Property__c second = TestDataFactory.buildProperty(false, 'Draft');
    second.Title__c = 'Sunny Flat';
    Test.startTest();
    System.runAs(agentB) {
      insert second;
    }
    Test.stopTest();

    Map<Id, Property__c> saved = new Map<Id, Property__c>(
      [
        SELECT Slug__c
        FROM Property__c
        WHERE Id IN :new List<Id>{ first.Id, second.Id }
      ]
    );
    System.assertNotEquals(
      saved.get(first.Id).Slug__c,
      saved.get(second.Id).Slug__c,
      'A title taken by a record the user cannot see must still get a new slug'
    );
  }

  // Internal user without View All Data, so record sharing applies to them.
  private static User createAgent(String lastName) {
    Profile p = [
      SELECT Id
      FROM Profile
      WHERE
        UserLicense.Name = 'Salesforce'
        AND PermissionsViewAllData = FALSE
        AND PermissionsModifyAllData = FALSE
      LIMIT 1
    ];
    User u = TestDataFactory.createInternalUser(lastName);
    PermissionSet ps = [
      SELECT Id
      FROM PermissionSet
      WHERE Name = 'EstateHub_User'
    ];
    System.runAs(new User(Id = UserInfo.getUserId())) {
      u.ProfileId = p.Id;
      update u;
      insert new PermissionSetAssignment(
        AssigneeId = u.Id,
        PermissionSetId = ps.Id
      );
    }
    return u;
  }
}
