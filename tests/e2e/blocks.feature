Feature: Bloqueos entre usuarios
  In order to keep away people I do not want in my plans
  As a signed-in user
  I want to block and unblock other users

  Scenario: Bloqueo a un usuario desde su perfil y el bloqueo persiste
    Given two moderation test users
    When I open the profile of the other user
    And I click the block button
    Then I should see the consequences of blocking
    When I confirm the block
    Then I should see that the user is blocked
    And I should not see the block button
    When I reload the page
    Then I should see that the user is blocked
    When I open my blocked users page
    Then I should see the other user in my blocked users

  Scenario: Desbloqueo a un usuario desde mis bloqueos
    Given two moderation test users
    And I have blocked the other user
    When I open my blocked users page
    And I unblock the other user
    Then I should see that I have not blocked anyone
    When I open the profile of the other user
    Then I should see the block button

  Scenario: No puedo bloquearme ni reportarme a mí mismo
    Given two moderation test users
    When I open my own profile
    Then I should not see the block button
    And I should not see the report button

  Scenario: Sin bloqueos se muestra el estado vacío
    Given two moderation test users
    When I open my blocked users page
    Then I should see that I have not blocked anyone
