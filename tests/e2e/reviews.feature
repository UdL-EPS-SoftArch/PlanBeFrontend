Feature: Valoraciones de quedadas
  In order to share feedback after attending
  As a confirmed participant
  I want to rate a finished meetup

  Scenario: Un participante confirmado puede valorar una quedada finalizada
    Given a finished public meetup created by a test user
    And a second test user
    And the visitor has a confirmed participation in the meetup
    When I open the meetup detail page as the visitor
    Then I should see the review form
    When I rate the meetup with 4 stars and text "Muy bien"
    Then I should see my review with 4 stars

  Scenario: Puedo editar mi valoración
    Given a finished public meetup created by a test user
    And a second test user
    And the visitor has a confirmed participation in the meetup
    And the visitor has already rated the meetup with 3 stars
    When I open the meetup detail page as the visitor
    Then I should see my review with 3 stars
    When I edit my review to 5 stars and text "Genial"
    Then I should see my review with 5 stars

  Scenario: Un usuario no participante no ve el formulario
    Given a finished public meetup created by a test user
    And a second test user
    When I open the meetup detail page as the visitor
    Then I should not see the review form
    And I should see the review restriction message

  Scenario: Una quedada no finalizada no permite valorar
    Given a public meetup created by a test user
    And a second test user
    And the visitor joins the meetup
    When I open the meetup detail page as the visitor
    Then I should not see the review form
    And I should see the review not finished message
