// Backfills URL slugs used by the property detail route.
// Idempotent: properties that already have a slug record are skipped.
String scope = Property__c.SObjectType.getDescribe().getKeyPrefix();

List<Property__c> props = [
  SELECT Id, Slug__c
  FROM Property__c
  WHERE Slug__c != NULL
];

Set<Id> alreadyMapped = new Set<Id>();
for (ObjectRelatedUrl existing : [
  SELECT ParentId
  FROM ObjectRelatedUrl
  WHERE ParentId IN :props
]) {
  alreadyMapped.add(existing.ParentId);
}

List<ObjectRelatedUrl> toInsert = new List<ObjectRelatedUrl>();
for (Property__c p : props) {
  if (!alreadyMapped.contains(p.Id)) {
    toInsert.add(
      new ObjectRelatedUrl(
        ParentId = p.Id,
        UrlName = p.Slug__c,
        LanguageCode = 'en_US',
        Scope = scope
      )
    );
  }
}

if (!toInsert.isEmpty()) {
  insert toInsert;
}

System.debug(
  'Properties: ' + props.size() + ', slugs created: ' + toInsert.size()
);
