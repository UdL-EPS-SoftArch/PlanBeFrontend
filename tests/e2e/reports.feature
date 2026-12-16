Feature: Reportar contenido
  In order to warn the moderators about abusive content
  As a signed-in user
  I want to report users, meetups and reviews

  Scenario: Reporto a un usuario desde su perfil
    Given two moderation test users
    When I open the profile of the other user
    And I report it with the reason "Perfil con contenido ofensivo"
    Then I should see that the report was sent
    And an OPEN report of the other user with reason "Perfil con contenido ofensivo" should exist

  Scenario: El motivo del reporte es obligatorio
    Given two moderation test users
    When I open the profile of the other user
    And I report it with the reason ""
    Then I should see the report error "Explica el motivo del reporte."
    And I should not have created any report

  Scenario: El motivo del reporte no puede superar el máximo
    Given two moderation test users
    When I open the profile of the other user
    And I report it with a reason of 501 characters
    Then I should see the report error "El motivo no puede superar los 500 caracteres."
    And I should not have created any report

  Scenario: Reporto una quedada ajena
    Given a public meetup created by a test user
    And a second test user
    When I open the meetup detail page as the visitor
    And I report it with the reason "Parece una estafa"
    Then I should see that the report was sent
    And an OPEN report of the meetup by the visitor should exist

  Scenario: No puedo reportar mi propia quedada
    Given a public meetup created by a test user
    When I open the meetup detail page as the owner
    Then I should see the meetup details
    And I should not see the report button

  Scenario: Reporto una valoración ajena pero no la mía
    Given a finished public meetup created by a test user
    And a second test user
    And the visitor has a confirmed participation in the meetup
    And the visitor has already rated the meetup with 1 stars
    When I open the meetup detail page as the owner
    And I report the visitor's review with the reason "Insulta a la organización"
    Then I should see that the report was sent
    And an OPEN report of the visitor's review by the owner should exist
    When I open the meetup detail page as the visitor
    Then I should not be able to report the visitor's review
