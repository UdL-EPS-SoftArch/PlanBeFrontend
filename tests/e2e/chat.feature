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

  Scenario: Dos participantes confirmados pueden escribirse tras recargar
    Given a public meetup created by a test user
    And a registered visitor
    When the visitor joins the meetup
    And a second confirmed participant
    When I open the meetup detail page as the visitor
    And I write the message "Mensaje de A"
    Then I should see the chat message "Mensaje de A"
    When I reload the page
    Then I can write in the chat
    When the second participant writes the message "Mensaje de B"
    Then I should see the chat message "Mensaje de B" without reloading
    And I should see only one chat message "Mensaje de B"
    When I write the message "Mensaje de A tras recargar"
    Then I should see the chat message "Mensaje de A tras recargar"

  Scenario: Con WebSocket bloqueado el chat sigue actualizándose por polling
    Given a public meetup created by a test user
    And a registered visitor
    When the visitor joins the meetup
    And a second confirmed participant
    When the real-time endpoint is blocked
    And I open the meetup detail page as the visitor
    And I write the message "Mensaje con WS bloqueado"
    Then I should see the chat message "Mensaje con WS bloqueado"
    When the second participant writes the message "Respuesta con WS bloqueado"
    Then I should see the chat message "Respuesta con WS bloqueado" without reloading
    And I should see only one chat message "Respuesta con WS bloqueado"
    Then I can write in the chat
