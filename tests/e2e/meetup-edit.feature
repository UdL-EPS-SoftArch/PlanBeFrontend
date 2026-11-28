Feature: Editar y eliminar quedadas
  In order to keep my plans up to date
  As the organizer of a meetup
  I want to edit it, cancel it or delete it

  Scenario: El organizador edita su quedada
    Given a public meetup created by a test user
    When I open the meetup edit page as the owner
    Then I should see the meetup edit form
    When I change the meetup title
    And I submit the meetup form
    Then I should see the meetup updated successfully

  Scenario: Un tercero no puede abrir el formulario de edición
    Given a public meetup created by a test user
    And a second test user
    When I open the meetup edit page as the visitor
    Then I should see the friendly edit denied page
    And I should not see the meetup form

  Scenario: Cancelar conserva la participación
    Given a public meetup created by a test user
    And a second test user
    When I open the meetup detail page as the visitor
    And I click the join action
    Then I should see the leave action
    When I open the meetup detail page as the owner
    And I cancel the meetup
    Then I should see the cancelled meetup
    And the visitor participation should be kept as cancelled

  Scenario: Eliminar pide confirmación y borra la quedada
    Given a public meetup created by a test user
    When I open the meetup detail page as the owner
    And I open the delete confirmation
    Then I should see the delete confirmation dialog
    When I confirm the deletion
    Then the meetup should be deleted
