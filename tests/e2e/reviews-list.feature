Feature: Listado de valoraciones y media del organizador
  In order to trust organizers and see feedback
  As a user
  I want to see reviews on a meetup and the organizer average on their profile

  Scenario: El detalle de una quedada muestra sus valoraciones
    Given a finished public meetup created by a test user
    And a second test user
    And the visitor has a confirmed participation in the meetup
    And the visitor has already rated the meetup with 4 stars
    When I open the meetup detail page as the owner
    Then I should see the review list
    And I should see a review linking to the author and the meetup

  Scenario: El perfil del organizador muestra su media de valoraciones
    Given a finished public meetup created by a test user
    And a second test user
    And the visitor has a confirmed participation in the meetup
    And the visitor has already rated the meetup with 4 stars
    When I open the organizer profile page
    Then I should see the organizer rating summary
    And I should see the organizer average rating "4.0"
