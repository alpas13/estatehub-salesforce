/**
 * @description Payload accepted from the public viewing request form.
 *
 * Field allowlist by construction: only these properties can be populated
 * from a client payload — anything else has nowhere to deserialize into.
 * Lives as a top-level class because a method parameter type has to be one:
 * an inner class is instantiated but never populated, without any error.
 *
 * preferredDate stays a String on purpose — parsing it on our side keeps the
 * decision about invalid input, and its message, ours.
 */
public class ViewingRequestInput {
  @AuraEnabled
  public String propertyId;
  @AuraEnabled
  public String firstName;
  @AuraEnabled
  public String lastName;
  @AuraEnabled
  public String email;
  @AuraEnabled
  public String phone;
  @AuraEnabled
  public String preferredDate;
  @AuraEnabled
  public String message;
  @AuraEnabled
  public String honeypot;
}
