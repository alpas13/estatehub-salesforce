/**
 * @description Entry point for the public "Request a viewing" form.
 *
 * This class is the security boundary: the guest browser is fully under the
 * visitor's control, so nothing the client checked is trusted here. The input
 * type itself acts as a field allowlist, and every value is normalized and
 * validated again on the server.
 */
public with sharing class ViewingRequestController {
  /** Either requestName on success, or errorCode with the offending field. */
  public class ViewingRequestResult {
    @AuraEnabled
    public String requestName;
    @AuraEnabled
    public String errorCode; // INVALID_EMAIL | DUPLICATE | RATE_LIMITED | SERVER_ERROR
    @AuraEnabled
    public String field;

    public ViewingRequestResult() {
    }

    public ViewingRequestResult(String errorCode, String field) {
      this.errorCode = errorCode;
      this.field = field;
    }
  }

  private static final Pattern EMAIL_PATTERN = Pattern.compile(
    '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$'
  );

  @AuraEnabled
  public static ViewingRequestResult createRequest(String payloadJson) {
    try {
      if (String.isBlank(payloadJson)) {
        return new ViewingRequestResult('INVALID_REQUEST', 'payload');
      }

      OwnerAssigner privileged = new OwnerAssigner();
      // Deserializing here instead of taking a typed parameter: a custom Apex
      // type does not get populated on this path. Unknown keys are ignored by
      // JSON.deserialize, so the type still acts as the field allowlist.
      ViewingRequestInput input = (ViewingRequestInput) JSON.deserialize(
        payloadJson,
        ViewingRequestInput.class
      );

      if (input == null || String.isBlank(input.propertyId)) {
        // The form could not tell us which property this is about: a malformed
        // request, not a server fault.
        return new ViewingRequestResult('INVALID_REQUEST', 'propertyId');
      }

      // The trap field is invisible and unreachable by keyboard, so a
      // human cannot fill it. Report a benign success instead of an
      // error: telling the sender it was detected only helps it adapt.
      if (String.isNotBlank(input.honeypot)) {
        ViewingRequestResult decoy = new ViewingRequestResult();
        decoy.requestName = 'VR-RECEIVED';
        return decoy;
      }

      String firstName = normalize(input.firstName, 80);
      String lastName = normalize(input.lastName, 80);
      String email = normalize(input.email, 120);

      if (String.isBlank(firstName) || String.isBlank(lastName)) {
        return new ViewingRequestResult(
          'MISSING_NAME',
          String.isBlank(firstName) ? 'firstName' : 'lastName'
        );
      }
      if (String.isBlank(email) || !EMAIL_PATTERN.matcher(email).matches()) {
        return new ViewingRequestResult('INVALID_EMAIL', 'email');
      }

      // Soft rate limit: how many requests this address sent in the last
      // minutes. Read in system mode — see OwnerAssigner below.
      Datetime windowStart = Datetime.now().addMinutes(-2);
      if (privileged.countRecentByEmail(email, windowStart) >= 3) {
        return new ViewingRequestResult('RATE_LIMITED', null);
      }

      Datetime preferredDate = parseDate(input.preferredDate);

      Viewing_Request__c vr = new Viewing_Request__c();
      vr.Property__c = input.propertyId;
      vr.First_Name__c = firstName;
      vr.Last_Name__c = lastName;
      vr.Email__c = email;
      vr.Phone__c = normalize(input.phone, 40);
      vr.Message__c = normalize(input.message, 2000);
      vr.Preferred_Date__c = preferredDate;

      // Enforce the visitor's own create-level field access first: anything
      // they may not set is dropped here, before anything privileged runs.
      SObjectAccessDecision decision = Security.stripInaccessible(
        AccessType.CREATABLE,
        new List<Viewing_Request__c>{ vr }
      );
      Viewing_Request__c clean = (Viewing_Request__c) decision.getRecords()[0];

      // Set by us, not by the client — re-attached after the strip.
      clean.Dedupe_Key__c = buildDedupeKey(
        input.propertyId,
        email,
        preferredDate
      );
      // Portal users get the request linked to their own Contact, which is
      // what makes it visible to them through the portal sharing set.
      Id visitorContactId = CurrentUser.contactId();
      clean.Contact__c = visitorContactId;
      clean.Status__c = 'New';
      clean.Source__c = (visitorContactId == null) ? 'Public Site' : 'Portal';

      try {
        ViewingRequestResult ok = new ViewingRequestResult();
        ok.requestName = privileged.insertWithQueueOwner(clean);
        return ok;
      } catch (DmlException dex) {
        if (dex.getDmlType(0) == StatusCode.DUPLICATE_VALUE) {
          // Lost the race to an identical submission — benign, not an error.
          return new ViewingRequestResult('DUPLICATE', null);
        }
        return new ViewingRequestResult('SERVER_ERROR', null);
      }
    } catch (Exception e) {
      // The visitor gets a generic message; the org log keeps the cause.
      System.debug(
        LoggingLevel.ERROR,
        'createRequest failed: ' +
          e.getTypeName() +
          ' / ' +
          e.getMessage() +
          ' / line ' +
          e.getLineNumber()
      );
      return new ViewingRequestResult('SERVER_ERROR', null);
    }
  }

  private static String normalize(String raw, Integer maxLength) {
    if (String.isBlank(raw)) {
      return null;
    }
    String trimmed = raw.trim();
    return trimmed.length() > maxLength
      ? trimmed.substring(0, maxLength)
      : trimmed;
  }

  private static Datetime parseDate(String raw) {
    if (String.isBlank(raw)) {
      return null;
    }
    try {
      // A datetime-local field sends "yyyy-MM-ddTHH:mm"; seconds are
      // only present when the input declares a step.
      String iso = raw.trim();
      if (iso.length() == 16) {
        iso += ':00';
      }
      return Datetime.valueOf(iso.replace('T', ' '));
    } catch (Exception ignored) {
      // An unparseable date is dropped, not fatal: the field is optional.
      return null;
    }
  }

  private static String buildDedupeKey(
    String propertyId,
    String email,
    Datetime preferredDate
  ) {
    String day = (preferredDate == null)
      ? 'na'
      : preferredDate.formatGmt('yyyy-MM-dd');
    String window = Datetime.now().formatGmt('yyyy-MM-dd');
    String raw =
      propertyId +
      '|' +
      email.toLowerCase() +
      '|' +
      day +
      '|' +
      window;
    Blob digest = Crypto.generateDigest('SHA-256', Blob.valueOf(raw));
    return EncodingUtil.convertToHex(digest);
  }

  /**
   * @description The only two steps that run outside the visitor's own
   * permissions, kept together and kept small: the rate-limit count and the
   * insert that assigns the queue as owner. Guest sharing does not expose
   * these records, so a user-mode count would quietly return 0 and the limit
   * would never trip; and a visitor may not hand ownership to a queue.
   */
  private without sharing class OwnerAssigner {
    Integer countRecentByEmail(String email, Datetime windowStart) {
      return [
        SELECT COUNT()
        FROM Viewing_Request__c
        WHERE Email__c = :email AND CreatedDate >= :windowStart
        WITH SYSTEM_MODE
      ];
    }

    String insertWithQueueOwner(Viewing_Request__c vr) {
      Group queue = [
        SELECT Id
        FROM Group
        WHERE DeveloperName = 'Viewing_Request_Queue' AND Type = 'Queue'
        WITH SYSTEM_MODE
        LIMIT 1
      ];
      vr.OwnerId = queue.Id;
      insert as system vr;
      return [
        SELECT Name
        FROM Viewing_Request__c
        WHERE Id = :vr.Id
        WITH SYSTEM_MODE
      ]
      .Name;
    }
  }
}
