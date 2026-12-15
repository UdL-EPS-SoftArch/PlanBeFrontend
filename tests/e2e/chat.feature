Feature: Chat de quedada
  In order to talk with the other participants of a meetup
  As a signed-in user with a confirmed spot
  I want to read and send messages in the meetup chat

  Scenario: Un participante con plaza confirmada ve el panel de chat
    Given a public meetup created by a test user
    And a registered visitor
    When the visitor joins the meetup
    When I open the meetup detail page as the visitor
    Then I should see the chat panel

  Scenario: Un visitante sin plaza confirmada no ve el chat
    Given a public meetup created by a test user
    And a registered visitor
    When I open the meetup detail page as the visitor
    Then I should see "Chat no disponible"
    And I should not see the chat panel

  Scenario: Un participante envía un mensaje y lo ve en el chat
    Given a public meetup created by a test user
    And a registered visitor
    When the visitor joins the meetup
    When I open the meetup detail page as the visitor
    And I write the message "Hola, ¿quién viene?"
    Then I should see the chat message "Hola, ¿quién viene?"

  Scenario: Un mensaje enviado persiste tras recargar la página sin duplicarse
    Given a public meetup created by a test user
    And a registered visitor
    When the visitor joins the meetup
    When I open the meetup detail page as the visitor
    And I write the message "Mensaje persistente"
    Then I should see the chat message "Mensaje persistente"
    When I reload the page
    Then I should see the chat message "Mensaje persistente"
    And I should see only one chat message "Mensaje persistente"
