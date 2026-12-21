Feature: Bandeja de notificaciones
  In order to manage everything that happened with my plans
  As a signed-in user
  I want to list my notifications and mark them as read

  Scenario: La bandeja requiere iniciar sesión
    When I open the page "/me/notifications"
    Then I should be on the login page with next "/me/notifications"

  Scenario: Un usuario sin notificaciones ve el estado vacío
    Given a test user without notifications
    When I open my notifications as that user
    Then I should see that I have no notifications

  Scenario: Marcar una notificación como leída persiste
    Given a public meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open my notifications as the visitor
    Then I should see the invitation to the meetup as unread
    When I mark the invitation to the meetup as read
    Then I should see the invitation to the meetup as read
    And I should see the notification bell without a counter
    When I reload the page
    Then I should see the invitation to the meetup as read

  Scenario: Marcar todas como leídas
    Given a public meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    And an invitation for the visitor to another meetup of the owner
    When I open my notifications as the visitor
    Then I should see 2 unread notifications
    When I mark all notifications as read
    Then I should see that all notifications are read
    When I reload the page
    Then I should see that all notifications are read

  Scenario: El enlace de la notificación lleva a las invitaciones
    Given a public meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open my notifications as the visitor
    And I open the invitation to the meetup
    Then I should be on my invitations page
    When I open my notifications as the visitor
    Then I should see the invitation to the meetup as read

  Scenario: Un usuario no ve las notificaciones de otro
    Given a public meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open my notifications as the owner
    Then I should see that I have no notifications

  Scenario: Una invitación nueva aparece en la bandeja sin recargar
    Given a public meetup created by a test user
    And a second test user
    When I open my notifications as the visitor
    Then I should see that I have no notifications
    When the meetup owner invites the visitor to the meetup
    Then I should see the invitation to the meetup in the inbox within 30 seconds without reloading
