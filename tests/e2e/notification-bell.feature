Feature: Campana de notificaciones
  In order to find out what happened with my plans
  As a signed-in user
  I want a bell in the navigation bar with my unread notifications

  Scenario: Sin sesión no se muestra la campana
    Given I open the main page
    Then I should not see the notification bell

  Scenario: Un usuario sin notificaciones ve la campana sin contador
    Given a test user without notifications
    When I open the main page as that user
    Then I should see the notification bell without a counter
    When I open the notification bell
    Then I should see that there are no unread notifications in the bell

  Scenario: Una invitación aparece en la campana con su contador
    Given a public meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open the main page as the visitor
    Then the notification bell should show 1 unread
    When I open the notification bell
    Then I should see the invitation to the meetup in the bell

  Scenario: Una invitación nueva actualiza la campana sin recargar
    Given a public meetup created by a test user
    And a second test user
    When I open the main page as the visitor
    Then I should see the notification bell without a counter
    When the meetup owner invites the visitor to the meetup
    Then the notification bell should show 1 unread within 30 seconds without reloading

  Scenario: Con WebSocket bloqueado la invitación llega por polling
    Given a public meetup created by a test user
    And a second test user
    When the real-time endpoint is blocked
    And I open the main page as the visitor
    Then I should see the notification bell without a counter
    When the meetup owner invites the visitor to the meetup
    Then the notification bell should show 1 unread within 30 seconds without reloading

  Scenario: Marcar como leída desde la campana baja el contador
    Given a public meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open the main page as the visitor
    And I open the notification bell
    And I mark the first notification of the bell as read
    Then I should see the notification bell without a counter
    When I reload the page
    Then I should see the notification bell without a counter

  Scenario: La campana se abre con el teclado y enlaza a la quedada
    Given a public meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open the main page as the visitor
    And I open the notification bell with the keyboard
    And I click the invitation to the meetup in the bell
    Then I should be on the meetup detail page
    And I should see the notification bell without a counter
