/**
 * @description Context of the running user shared by portal controllers.
 */
public with sharing class CurrentUser {
  /**
   * @description Contact linked to the running user.
   * @return the Contact Id for portal users, null for internal and guest users
   */
  public static Id contactId() {
    // Guests have no Contact, and may not be able to read their own User row.
    if (UserInfo.getUserType() == 'Guest') {
      return null;
    }
    List<User> users = [
      SELECT ContactId
      FROM User
      WHERE Id = :UserInfo.getUserId()
      WITH USER_MODE
      LIMIT 1
    ];
    return users.isEmpty() ? null : users[0].ContactId;
  }
}
