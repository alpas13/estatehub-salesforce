/**
 * @description Favorites operations for the portal. The toggle is idempotent on the deterministic
 * unique external id External_Key__c (ContactId:PropertyId): a double click cannot create a
 * duplicate, because the database constraint guarantees it — not a preceding SOQL check.
 */
public with sharing class FavoriteController {
  private static Id currentContactId() {
    Id contactId = CurrentUser.contactId();
    if (contactId == null) {
      throw new AuraHandledException('No Contact linked to the current user.');
    }
    return contactId;
  }

  public class ToggleResult {
    @AuraEnabled
    public Boolean isFavorite;
    @AuraEnabled
    public Integer favoritesCount;
  }

  @AuraEnabled
  public static ToggleResult toggle(Id propertyId) {
    Id contactId = currentContactId();
    String key = contactId + ':' + propertyId;

    List<Favorite__c> existing = [
      SELECT Id
      FROM Favorite__c
      WHERE External_Key__c = :key
      WITH USER_MODE
      LIMIT 1
    ];

    ToggleResult res = new ToggleResult();
    if (existing.isEmpty()) {
      Favorite__c fav = new Favorite__c(
        Property__c = propertyId,
        Contact__c = contactId,
        External_Key__c = key
      );
      insert as user fav;
      res.isFavorite = true;
    } else {
      delete as user existing;
      res.isFavorite = false;
    }
    res.favoritesCount = [SELECT COUNT() FROM Favorite__c WITH USER_MODE];
    return res;
  }

  @AuraEnabled(cacheable=true)
  public static Integer getCount() {
    return [SELECT COUNT() FROM Favorite__c WITH USER_MODE];
  }

  @AuraEnabled(cacheable=true)
  public static List<PropertyCardDTO> getMyFavorites() {
    List<Id> propertyIds = getMyFavoriteIds();
    return new PropertyService().getByIds(propertyIds);
  }

  @AuraEnabled(cacheable=false)
  public static List<Id> getMyFavoriteIds() {
    List<Id> propertyIds = new List<Id>();
    for (Favorite__c f : [
      SELECT Property__c
      FROM Favorite__c
      WITH USER_MODE
    ]) {
      propertyIds.add(f.Property__c);
    }
    return propertyIds;
  }
}
