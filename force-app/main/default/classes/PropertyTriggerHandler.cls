/**
 * @description Business logic for PropertyTrigger. Keeps the trigger body free of logic.
 * Two responsibilities:
 *  - before insert/update: assign a unique, immutable slug derived from Title__c;
 *  - after insert/update: create the ObjectRelatedUrl record that makes the property
 *    reachable at its /property/:slug detail route.
 * Bulk-safe: no SOQL or DML per record.
 */
public with sharing class PropertyTriggerHandler {
  public static void handleBeforeInsert(List<Property__c> newList) {
    assignSlugs(newList);
    sanitizeDescriptions(newList);
  }

  // Slug is immutable after publish: only assigned when blank, never regenerated.
  public static void handleBeforeUpdate(List<Property__c> newList) {
    assignSlugs(newList);
    sanitizeDescriptions(newList);
  }

  // Sync URL slugs after insert.
  public static void handleAfterInsert(List<Property__c> newList) {
    syncUrlSlugs(newList);
  }

  // Sync URL slugs after update.
  public static void handleAfterUpdate(List<Property__c> newList) {
    syncUrlSlugs(newList);
  }

  // A published Experience site provisions an active guest user; ObjectRelatedUrl
  // (SEO routing) can only be created once that site exists. Skip when it is absent
  // (e.g. a fresh scratch org) so property inserts never depend on it.
  @TestVisible
  private static Boolean isSiteReady() {
    return [
        SELECT COUNT()
        FROM User
        WHERE UserType = 'Guest' AND IsActive = TRUE
        WITH SYSTEM_MODE
      ] > 0;
  }

  private static void assignSlugs(List<Property__c> records) {
    List<Property__c> needSlug = new List<Property__c>();
    for (Property__c p : records) {
      if (String.isBlank(p.Slug__c) && String.isNotBlank(p.Title__c)) {
        needSlug.add(p);
      }
    }
    if (needSlug.isEmpty()) {
      return;
    }
    // Single query of all existing slugs (bulk-safe: no SOQL in loop).
    Set<String> taken = new SlugRegistry().allTaken();

    for (Property__c p : needSlug) {
      String base = slugify(p.Title__c);
      String candidate = base;
      Integer suffix = 1;
      while (taken.contains(candidate)) {
        candidate = base + '-' + suffix;
        suffix++;
      }
      p.Slug__c = candidate;
      taken.add(candidate);
    }
  }

  private static void sanitizeDescriptions(List<Property__c> records) {
    for (Property__c p : records) {
      if (p.Description__c != null) {
        p.Description__c = RichTextSanitizer.sanitize(p.Description__c);
      }
    }
  }

  // URL records are only ever created, never rewritten: the slug is immutable,
  // so an existing URL cannot drift away from it. Re-running this is a no-op.
  private static void syncUrlSlugs(List<Property__c> records) {
    if (!isSiteReady()) {
      return; // no published site -> skip SEO URL creation
    }

    Set<Id> idsWithSlug = new Set<Id>();
    for (Property__c p : records) {
      if (String.isNotBlank(p.Slug__c)) {
        idsWithSlug.add(p.Id);
      }
    }
    if (idsWithSlug.isEmpty()) {
      return;
    }
    Set<Id> existingParentIds = new Set<Id>();
    for (ObjectRelatedUrl url : [
      SELECT ParentId
      FROM ObjectRelatedUrl
      WHERE ParentId IN :idsWithSlug
      WITH SYSTEM_MODE
    ]) {
      existingParentIds.add(url.ParentId);
    }
    List<ObjectRelatedUrl> toInsert = new List<ObjectRelatedUrl>();
    String scope = Property__c.SObjectType.getDescribe().getKeyPrefix();
    for (Property__c p : records) {
      if (String.isNotBlank(p.Slug__c) && !existingParentIds.contains(p.Id)) {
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
      insert as system toInsert;
    }
  }

  private static String slugify(String input) {
    String s = input.toLowerCase();
    s = s.replaceAll('[^a-z0-9]+', '-').replaceAll('(^-+)|(-+$)', '');
    return String.isBlank(s) ? 'property' : s;
  }

  /**
   * @description Slugs are unique across every property, including records the
   * current user cannot see, so this lookup ignores sharing. It only reads slug
   * values for collision checks; nothing from it reaches the user.
   */
  private without sharing class SlugRegistry {
    Set<String> allTaken() {
      Set<String> taken = new Set<String>();
      for (Property__c ex : [
        SELECT Slug__c
        FROM Property__c
        WHERE Slug__c != NULL
        WITH SYSTEM_MODE
      ]) {
        taken.add(ex.Slug__c);
      }
      return taken;
    }
  }
}
