// Seeds portal demo data for the seed portal user. Idempotent: safe to re-run.
// __PORTAL_USERNAME__ is substituted by scripts/orgInit.sh before execution.
String portalUsername = '__PORTAL_USERNAME__';

List<User> users = [
  SELECT ContactId, Contact.Email
  FROM User
  WHERE Username = :portalUsername
  LIMIT 1
];
if (users.isEmpty() || users[0].ContactId == null) {
  throw new IllegalArgumentException(
    'Seed portal user not found: ' + portalUsername
  );
}
Id contactId = users[0].ContactId;
String email = users[0].Contact.Email;

List<String> slugs = new List<String>{
  'bright-1-bed-apartment-in-berlin-00',
  'spacious-1-bed-apartment-in-munich-01',
  'renovated-4-bed-house-in-cologne-03',
  'quiet-4-bed-house-in-frankfurt-04'
};
Map<String, Id> propertyBySlug = new Map<String, Id>();
for (Property__c p : [
  SELECT Id, Slug__c
  FROM Property__c
  WHERE Slug__c IN :slugs
]) {
  propertyBySlug.put(p.Slug__c, p.Id);
}
if (propertyBySlug.size() != slugs.size()) {
  throw new IllegalArgumentException(
    'Seed properties missing, found: ' + propertyBySlug.keySet()
  );
}

// Favorites: key format matches FavoriteController (ContactId:PropertyId)
List<Favorite__c> favorites = new List<Favorite__c>();
for (String slug : new List<String>{ slugs[0], slugs[2] }) {
  Id propertyId = propertyBySlug.get(slug);
  favorites.add(
    new Favorite__c(
      Contact__c = contactId,
      Property__c = propertyId,
      External_Key__c = contactId + ':' + propertyId
    )
  );
}
upsert favorites External_Key__c;

// Viewing requests: 'seed:' prefix keeps keys apart from real form submissions
Datetime base = Datetime.now().addDays(7);
List<Viewing_Request__c> requests = new List<Viewing_Request__c>();
List<String> statuses = new List<String>{ 'New', 'Scheduled', 'Completed' };
for (Integer i = 0; i < 3; i++) {
  String slug = slugs[i];
  requests.add(
    new Viewing_Request__c(
      Contact__c = contactId,
      Property__c = propertyBySlug.get(slug),
      First_Name__c = 'Max',
      Last_Name__c = 'Mustermann',
      Email__c = email,
      Preferred_Date__c = base.addDays(i),
      Source__c = 'Portal',
      Status__c = statuses[i],
      Dedupe_Key__c = 'seed:' + contactId + ':' + slug
    )
  );
}
upsert requests Dedupe_Key__c;

// Offers: no external key, natural key is (contact, property)
Map<String, Decimal> amountBySlug = new Map<String, Decimal>{
  slugs[1] => 480000,
  slugs[3] => 910000
};
Map<String, String> statusBySlug = new Map<String, String>{
  slugs[1] => 'Submitted',
  slugs[3] => 'Under Review'
};
Set<Id> offered = new Set<Id>();
for (Offer__c o : [
  SELECT Property__c
  FROM Offer__c
  WHERE Contact__c = :contactId
]) {
  offered.add(o.Property__c);
}
List<Offer__c> offers = new List<Offer__c>();
for (String slug : amountBySlug.keySet()) {
  Id propertyId = propertyBySlug.get(slug);
  if (!offered.contains(propertyId)) {
    offers.add(
      new Offer__c(
        Contact__c = contactId,
        Property__c = propertyId,
        Amount__c = amountBySlug.get(slug),
        Status__c = statusBySlug.get(slug),
        Submitted_Date__c = Datetime.now()
      )
    );
  }
}
insert offers;

System.debug(
  'Portal seed done: favorites=' +
    favorites.size() +
    ' requests=' +
    requests.size() +
    ' newOffers=' +
    offers.size()
);
