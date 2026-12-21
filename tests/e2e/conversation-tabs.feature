Feature: Conversación de una quedada
  In order to know where to ask and where to talk
  As a user of the meetup detail page
  I want one conversation block with separated comments and chat

  Scenario: Quien no tiene plaza ve los comentarios y la acción de preguntar
    Given a public meetup created by a test user
    And a second test user
    When I open the meetup detail page as the visitor
    Then I should see the conversation section
    And I should see the conversation action "Hacer una pregunta"
    And the chat tab should be disabled

  Scenario: Un participante confirmado entra directamente al chat
    Given a public meetup created by a test user
    And a registered visitor
    When the visitor joins the meetup
    When I open the meetup detail page as the visitor
    Then I should see the chat panel
    And I should see the conversation action "Ir al chat"
    And I should not see the comments section

  Scenario: Un participante puede alternar entre comentarios públicos y chat
    Given a public meetup created by a test user
    And a registered visitor
    When the visitor joins the meetup
    When I open the meetup detail page as the visitor
    When I open the comments tab
    Then I should see the comments section
    And I should not see the chat panel
    When I open the chat tab
    Then I should see the chat panel

  Scenario: Una quedada finalizada ofrece la acción de valorar
    Given a finished public meetup created by a test user
    And a second test user
    And the visitor has a confirmed participation in the meetup
    When I open the meetup detail page as the visitor
    Then I should see the conversation action "Valorar quedada"
